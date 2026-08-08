/** Turns whatever the user picked into a bitmap we can draw, plus a cheap
 *  quality read used for the non-blocking warning. Never throws for a photo
 *  we can partially handle — the card always renders. */

export type Decoded = {
  bitmap: ImageBitmap;
  width: number;
  height: number;
  /** 0..1 mean luminance */
  luma: number;
  /** longest edge of the ORIGINAL file, before our downscale */
  sourceLongEdge: number;
};

/** Renderers top out at 1600px; 2400 leaves headroom for zoom-in without
 *  paying for a 48MP phone photo on every draw. */
const MAX_EDGE = 2400;

const HEIC_RE = /\.(heic|heif)$/i;

function isHeic(file: File) {
  return (
    file.type === "image/heic" ||
    file.type === "image/heif" ||
    // iOS Safari often reports an empty type for HEIC
    ((file.type === "" || file.type === "application/octet-stream") &&
      HEIC_RE.test(file.name))
  );
}

async function heicToBlob(file: File): Promise<Blob> {
  const { default: heic2any } = await import("heic2any");
  const out = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.94 });
  return Array.isArray(out) ? out[0] : (out as Blob);
}

/** createImageBitmap with EXIF orientation applied. Safari <17 ignores the
 *  option but bakes orientation in already, so both paths land upright. */
async function toBitmap(blob: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(blob, { imageOrientation: "from-image" });
  } catch {
    // Older Safari rejects unknown options rather than ignoring them.
    try {
      return await createImageBitmap(blob);
    } catch {
      return await bitmapViaImgElement(blob);
    }
  }
}

function bitmapViaImgElement(blob: Blob): Promise<ImageBitmap> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = async () => {
      try {
        resolve(await createImageBitmap(img));
      } catch (e) {
        reject(e);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("decode-failed"));
    };
    img.src = url;
  });
}

function downscale(bmp: ImageBitmap): ImageBitmap | Promise<ImageBitmap> {
  const long = Math.max(bmp.width, bmp.height);
  if (long <= MAX_EDGE) return bmp;
  const s = MAX_EDGE / long;
  return createImageBitmap(bmp, {
    resizeWidth: Math.round(bmp.width * s),
    resizeHeight: Math.round(bmp.height * s),
    resizeQuality: "high",
  });
}

/** Mean luminance off a 32px thumbnail. Cheap enough to run every upload. */
function readLuma(bmp: ImageBitmap): number {
  const n = 32;
  const c = document.createElement("canvas");
  c.width = n;
  c.height = n;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return 0.5;
  ctx.drawImage(bmp, 0, 0, n, n);
  let sum = 0;
  try {
    const { data } = ctx.getImageData(0, 0, n, n);
    for (let i = 0; i < data.length; i += 4) {
      sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    }
  } catch {
    return 0.5;
  }
  return sum / (n * n) / 255;
}

export async function decodeImage(file: File): Promise<Decoded> {
  const blob = isHeic(file) ? await heicToBlob(file) : file;
  const raw = await toBitmap(blob);
  const sourceLongEdge = Math.max(raw.width, raw.height);
  const bitmap = await downscale(raw);
  if (bitmap !== raw) raw.close?.();
  return {
    bitmap,
    width: bitmap.width,
    height: bitmap.height,
    luma: readLuma(bitmap),
    sourceLongEdge,
  };
}

export type Warning = { text: string } | null;

/** Advisory only. We render regardless — see the brief's "never block" note. */
export function qualityWarning(d: Decoded, faceFound: boolean): Warning {
  if (d.sourceLongEdge < 500) {
    return { text: "Small photo — the pass will look soft at full size." };
  }
  if (d.luma < 0.16) {
    return { text: "Dark photo — your face may get lost against the frame." };
  }
  if (d.luma > 0.94) {
    return { text: "Very bright photo — details may blow out on the pass." };
  }
  if (!faceFound) {
    return { text: "No face found, so we centred it. Drag the photo to adjust." };
  }
  return null;
}
