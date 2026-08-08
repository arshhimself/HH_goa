/** Optional subject cutout, used to let the person overlap the frame.
 *
 *  Everything here is best-effort: it loads after the first render, and every
 *  failure path returns null so the card simply stays as-is. Nothing in the
 *  critical path awaits this. */

const WASM_BASE = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.0.1/wasm";
const SEG_MODEL =
  "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite";

/** The model is 256×256 regardless; capping the composite keeps memory sane
 *  on phones without costing visible edge quality, since the mask is the
 *  limiting factor either way. */
const MAX_COMPOSITE = 1400;

type MpMask = { getAsUint8Array: () => Uint8Array; width: number; height: number; close?: () => void };
type MpSegmenter = {
  segment: (i: ImageBitmap) => { categoryMask?: MpMask; close?: () => void };
};

let segPromise: Promise<MpSegmenter | null> | null = null;

function loadSegmenter(): Promise<MpSegmenter | null> {
  segPromise ??= (async () => {
    try {
      const vision = await import("@mediapipe/tasks-vision");
      const fileset = await vision.FilesetResolver.forVisionTasks(WASM_BASE);
      return (await vision.ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: SEG_MODEL, delegate: "GPU" },
        runningMode: "IMAGE",
        outputCategoryMask: true,
        outputConfidenceMasks: false,
      })) as unknown as MpSegmenter;
    } catch {
      return null;
    }
  })();
  return segPromise;
}

/** Box-blur the alpha channel so the upscaled 256px mask does not produce a
 *  stair-stepped silhouette against the frame. */
function featherAlpha(a: Uint8ClampedArray, w: number, h: number, r = 2) {
  const tmp = new Uint8ClampedArray(a.length);
  const d = r * 2 + 1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let i = -r; i <= r; i++) {
        s += a[y * w + Math.min(w - 1, Math.max(0, x + i))];
      }
      tmp[y * w + x] = s / d;
    }
  }
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      let s = 0;
      for (let i = -r; i <= r; i++) {
        s += tmp[Math.min(h - 1, Math.max(0, y + i)) * w + x];
      }
      a[y * w + x] = s / d;
    }
  }
}

export async function cutoutSubject(bmp: ImageBitmap): Promise<HTMLCanvasElement | null> {
  const seg = await loadSegmenter();
  if (!seg) return null;

  let result: { categoryMask?: MpMask; close?: () => void };
  try {
    result = seg.segment(bmp);
  } catch {
    return null;
  }

  const mask = result.categoryMask;
  if (!mask) {
    result.close?.();
    return null;
  }

  try {
    const raw = mask.getAsUint8Array();
    const mw = mask.width;
    const mh = mask.height;

    // selfie_segmenter emits 0 = background, non-zero = person.
    const alpha = new Uint8ClampedArray(mw * mh);
    let covered = 0;
    for (let i = 0; i < alpha.length; i++) {
      const on = raw[i] !== 0;
      if (on) covered++;
      alpha[i] = on ? 255 : 0;
    }

    // A mask covering almost nothing or almost everything means the model did
    // not really find a person; overlaying it would look broken.
    const ratio = covered / alpha.length;
    if (ratio < 0.04 || ratio > 0.97) return null;

    featherAlpha(alpha, mw, mh, 2);

    const maskCanvas = document.createElement("canvas");
    maskCanvas.width = mw;
    maskCanvas.height = mh;
    const mctx = maskCanvas.getContext("2d");
    if (!mctx) return null;
    const img = mctx.createImageData(mw, mh);
    for (let i = 0; i < alpha.length; i++) {
      img.data[i * 4] = 255;
      img.data[i * 4 + 1] = 255;
      img.data[i * 4 + 2] = 255;
      img.data[i * 4 + 3] = alpha[i];
    }
    mctx.putImageData(img, 0, 0);

    const scale = Math.min(1, MAX_COMPOSITE / Math.max(bmp.width, bmp.height));
    const cw = Math.round(bmp.width * scale);
    const ch = Math.round(bmp.height * scale);

    const out = document.createElement("canvas");
    out.width = cw;
    out.height = ch;
    const octx = out.getContext("2d");
    if (!octx) return null;
    octx.imageSmoothingQuality = "high";
    octx.drawImage(bmp, 0, 0, cw, ch);
    octx.globalCompositeOperation = "destination-in";
    octx.drawImage(maskCanvas, 0, 0, cw, ch);
    octx.globalCompositeOperation = "source-over";

    return out;
  } catch {
    return null;
  } finally {
    mask.close?.();
    result.close?.();
  }
}
