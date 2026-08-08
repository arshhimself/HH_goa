import type { Focus } from "./face";

/** How the photo sits inside a frame. `zoom` is a multiplier on the scale that
 *  exactly covers the frame, so 1 always fills it and never letterboxes. */
export type Framing = { fx: number; fy: number; zoom: number };

export type Anchor = { ax: number; ay: number };

export const CENTRE_ANCHOR: Anchor = { ax: 0.5, ay: 0.5 };

export type Rect = { x: number; y: number; w: number; h: number };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 3;

/** Auto-framing stays well below MAX_ZOOM. Punching in hard on a small face
 *  technically hits the target size but hands back a soft, claustrophobic crop
 *  — worse than a wider shot. Users can still zoom past this by hand. */
const AUTO_MAX_ZOOM = 1.6;

/** Smallest drawn size that leaves enough slack to actually place `f` at `a`.
 *
 *  At zoom 1 a landscape photo covering a square frame has dh === frame.h
 *  exactly, so coverRect's clamp pins dy to a single value and the anchor is
 *  ignored — the face lands wherever the photo happens to put it. Solving the
 *  clamp bounds for the drawn size gives the minimum needed to honour the
 *  anchor on the axis that is starved. */
function sizeForAnchor(frameLen: number, focusN: number, anchorN: number) {
  const f = clamp(focusN, 0.001, 0.999);
  return frameLen * Math.max(anchorN / f, (1 - anchorN) / (1 - f));
}

/** Derive an opening framing from the detected face.
 *  `faceTarget` is the share of frame height the face should occupy. */
export function framingFromFocus(
  focus: Focus,
  img: { width: number; height: number },
  frame: { w: number; h: number },
  faceTarget: number,
  anchor: Anchor = CENTRE_ANCHOR,
): Framing {
  const base = Math.max(frame.w / img.width, frame.h / img.height);

  let zoom = 1;
  if (focus.found && focus.h > 0) {
    const faceH = focus.h * img.height;
    zoom = ((faceTarget * frame.h) / faceH) / base;
  }

  // Never zoom less than it takes to put the subject where the layout wants it.
  const needW = sizeForAnchor(frame.w, focus.x, anchor.ax) / (img.width * base);
  const needH = sizeForAnchor(frame.h, focus.y, anchor.ay) / (img.height * base);
  zoom = Math.max(zoom, needW, needH);

  return { fx: focus.x, fy: focus.y, zoom: clamp(zoom, MIN_ZOOM, AUTO_MAX_ZOOM) };
}

/** Places image point (fx,fy) at frame point (ax,ay), then clamps so no edge
 *  of the frame is left uncovered. Clamping is what stops an off-centre face
 *  from dragging blank space into the card. */
export function coverRect(
  img: { width: number; height: number },
  frame: Rect,
  f: Framing,
  anchor: Anchor = CENTRE_ANCHOR,
) {
  const base = Math.max(frame.w / img.width, frame.h / img.height);
  const scale = base * clamp(f.zoom, MIN_ZOOM, MAX_ZOOM);
  const dw = img.width * scale;
  const dh = img.height * scale;

  let dx = frame.x + frame.w * anchor.ax - f.fx * dw;
  let dy = frame.y + frame.h * anchor.ay - f.fy * dh;

  dx = clamp(dx, frame.x + frame.w - dw, frame.x);
  dy = clamp(dy, frame.y + frame.h - dh, frame.y);

  return { dx, dy, dw, dh };
}

export function drawCover(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource & { width: number; height: number },
  frame: Rect,
  f: Framing,
  anchor: Anchor = CENTRE_ANCHOR,
) {
  const { dx, dy, dw, dh } = coverRect(img, frame, f, anchor);
  ctx.save();
  ctx.beginPath();
  ctx.rect(frame.x, frame.y, frame.w, frame.h);
  ctx.clip();
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
}

/** Same geometry as drawCover, but the caller owns the clip.
 *
 *  This is what the cutout needs: it must line up pixel-for-pixel with the
 *  photo underneath while being allowed to spill past the frame edge. Clipping
 *  it to `frame` — as drawCover does — makes overlapping the border impossible. */
export function drawCoverUnclipped(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource & { width: number; height: number },
  frame: Rect,
  f: Framing,
  anchor: Anchor = CENTRE_ANCHOR,
) {
  const { dx, dy, dw, dh } = coverRect(img, frame, f, anchor);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, dx, dy, dw, dh);
}

/** Convert a pointer drag (in frame pixels) into a focus shift. */
export function nudge(
  f: Framing,
  dxPx: number,
  dyPx: number,
  img: { width: number; height: number },
  frame: { w: number; h: number },
): Framing {
  const base = Math.max(frame.w / img.width, frame.h / img.height);
  const scale = base * f.zoom;
  return {
    ...f,
    fx: clamp(f.fx - dxPx / (img.width * scale), 0, 1),
    fy: clamp(f.fy - dyPx / (img.height * scale), 0, 1),
  };
}
