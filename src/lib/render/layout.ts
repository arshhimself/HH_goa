import type { Anchor } from "@/lib/image/crop";

export type Format = "pfp" | "pass";

/** Single source of truth for framing geometry.
 *
 *  The UI computes the opening crop and the renderers draw it; if these two
 *  disagree by even a little, auto-framing puts the face somewhere the layout
 *  did not ask for. Both sides import from here. */

/** The photo window inside each format, in that format's authored units
 *  (which are its export pixels — both formats are laid out at export width). */
export const PHOTO_WINDOW: Record<Format, { w: number; h: number }> = {
  // The avatar photo fills the square inset by the ring margin, not the canvas.
  pfp: { w: 1446, h: 1446 },
  pass: { w: 396, h: 500 },
};

/** Where the subject sits inside the window. Above centre in both cases:
 *  faces read better high, and it leaves room for shoulders. */
export const PHOTO_ANCHOR: Record<Format, Anchor> = {
  pfp: { ax: 0.5, ay: 0.44 },
  pass: { ax: 0.5, ay: 0.44 },
};

/** Share of window height the face should fill. Loose on purpose — an avatar
 *  is already cropped to a circle, and a third of it in face leaves no photo. */
export const FACE_TARGET: Record<Format, number> = { pfp: 0.24, pass: 0.32 };
