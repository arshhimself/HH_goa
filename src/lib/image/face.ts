/** Subject-aware framing. Three tiers, each falling through silently:
 *    1. native FaceDetector  (Chrome/Android — instant, zero download)
 *    2. MediaPipe BlazeFace  (~230KB, lazy, only if tier 1 is absent)
 *    3. centred with a slight upward bias (always works)
 *  The card renders on tier 3 immediately; tiers 1–2 refine it after. */

export type Focus = {
  /** normalised centre of the subject in image space */
  x: number;
  y: number;
  /** face box height as a fraction of image height; 0 when unknown */
  h: number;
  found: boolean;
  source: "native" | "mediapipe" | "fallback";
};

export const CENTRE_FOCUS: Focus = {
  x: 0.5,
  // Faces sit above the midline in almost every real photo.
  y: 0.42,
  h: 0,
  found: false,
  source: "fallback",
};

type Box = { x: number; y: number; w: number; h: number };

function toFocus(b: Box, iw: number, ih: number, source: Focus["source"]): Focus {
  return {
    x: (b.x + b.w / 2) / iw,
    // Aim at the eyeline rather than the box centre — framing on the eyes
    // reads as deliberate, framing on the nose reads as automatic.
    y: (b.y + b.h * 0.42) / ih,
    h: b.h / ih,
    found: true,
    source,
  };
}

/** Largest box wins: in group photos the person uploading is usually nearest. */
function largest(boxes: Box[]): Box | null {
  if (!boxes.length) return null;
  return boxes.reduce((a, b) => (a.w * a.h >= b.w * b.h ? a : b));
}

async function nativeDetect(bmp: ImageBitmap): Promise<Box[] | null> {
  const Ctor = (
    globalThis as unknown as {
      FaceDetector?: new (o: object) => {
        detect: (i: ImageBitmap) => Promise<{ boundingBox: DOMRectReadOnly }[]>;
      };
    }
  ).FaceDetector;
  if (!Ctor) return null;
  try {
    const det = new Ctor({ fastMode: true, maxDetectedFaces: 8 });
    const res = await det.detect(bmp);
    return res.map((r) => ({
      x: r.boundingBox.x,
      y: r.boundingBox.y,
      w: r.boundingBox.width,
      h: r.boundingBox.height,
    }));
  } catch {
    return null;
  }
}

const WASM_BASE = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.0.1/wasm";
const FACE_MODEL =
  "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite";

type MpDetector = { detect: (i: ImageBitmap) => { detections: MpDetection[] } };
type MpDetection = {
  boundingBox?: { originX: number; originY: number; width: number; height: number };
};

let mpPromise: Promise<MpDetector | null> | null = null;

function loadMediapipe(): Promise<MpDetector | null> {
  mpPromise ??= (async () => {
    try {
      const vision = await import("@mediapipe/tasks-vision");
      const fileset = await vision.FilesetResolver.forVisionTasks(WASM_BASE);
      return (await vision.FaceDetector.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: FACE_MODEL, delegate: "GPU" },
        runningMode: "IMAGE",
        minDetectionConfidence: 0.4,
      })) as unknown as MpDetector;
    } catch {
      return null;
    }
  })();
  return mpPromise;
}

async function mediapipeDetect(bmp: ImageBitmap): Promise<Box[] | null> {
  const det = await loadMediapipe();
  if (!det) return null;
  try {
    const out = det.detect(bmp);
    return out.detections
      .map((d) => d.boundingBox)
      .filter((b): b is NonNullable<typeof b> => !!b)
      .map((b) => ({ x: b.originX, y: b.originY, w: b.width, h: b.height }));
  } catch {
    return null;
  }
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    p,
    new Promise<null>((r) => setTimeout(() => r(null), ms)),
  ]);
}

/** Never rejects. Worst case you get CENTRE_FOCUS. */
export async function detectFocus(bmp: ImageBitmap): Promise<Focus> {
  const native = await withTimeout(nativeDetect(bmp), 1200);
  const nb = largest(native ?? []);
  if (nb) return toFocus(nb, bmp.width, bmp.height, "native");

  // Budget is generous because this runs off the critical path — the card is
  // already on screen by now.
  const mp = await withTimeout(mediapipeDetect(bmp), 6000);
  const mb = largest(mp ?? []);
  if (mb) return toFocus(mb, bmp.width, bmp.height, "mediapipe");

  return CENTRE_FOCUS;
}

/** Kick the model download off early so the first real detect is warm. */
export function warmFaceModel() {
  if (!(globalThis as { FaceDetector?: unknown }).FaceDetector) void loadMediapipe();
}
