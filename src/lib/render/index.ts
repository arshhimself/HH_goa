import { EXPORT_SIZES } from "@/lib/brand";
import { renderPass } from "./pass";
import { renderPfp } from "./pfp";
import type { RenderInput } from "./types";

export type Format = "pfp" | "pass";

export const FORMAT_META: Record<Format, { label: string; note: string; w: number; h: number }> = {
  pfp: {
    label: "Profile picture",
    note: "1500 × 1500 · circle-safe for X",
    ...EXPORT_SIZES.pfp,
  },
  pass: {
    label: "Builder pass",
    note: "1600 × 900 · full-width in a tweet",
    ...EXPORT_SIZES.pass,
  },
};

/** The preview canvas is the export canvas, scaled by CSS. There is no second
 *  render path, so what is on screen is byte-identical to the download. */
export function renderTo(canvas: HTMLCanvasElement, format: Format, input: RenderInput) {
  const { w, h } = FORMAT_META[format];
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  if (format === "pfp") renderPfp(ctx, w, input);
  else renderPass(ctx, w, h, input);
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("encode-failed"))),
      "image/png",
    );
  });
}

export { type RenderInput } from "./types";
