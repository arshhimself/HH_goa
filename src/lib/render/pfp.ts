import { EVENT, FONT_COND, FONT_DISPLAY, FONT_MONO } from "@/lib/brand";
import { drawCover, drawCoverUnclipped } from "@/lib/image/crop";
import {
  drawTracked,
  grain,
  linearScrim,
  regMark,
  setFont,
  withAlpha,
} from "./primitives";
import { renderGoaPfp } from "./goa";
import { PHOTO_ANCHOR } from "./layout";
import { formatSerial, type RenderInput } from "./types";

function photoFilter(tone: RenderInput["options"]["photoTone"]) {
  if (tone === "warm") return "saturate(1.08) contrast(1.04) sepia(0.16)";
  if (tone === "mono") return "grayscale(1) contrast(1.12)";
  if (tone === "punch") return "saturate(1.22) contrast(1.12) brightness(1.02)";
  return "none";
}

function drawPhoto(
  ctx: CanvasRenderingContext2D,
  source: RenderInput["photo"],
  frame: { x: number; y: number; w: number; h: number },
  input: RenderInput,
) {
  if (!source) return;
  ctx.save();
  ctx.filter = photoFilter(input.options.photoTone);
  drawCover(ctx, source, frame, input.framing, PHOTO_ANCHOR.pfp);
  ctx.restore();
}

function drawCutout(
  ctx: CanvasRenderingContext2D,
  source: RenderInput["cutout"],
  frame: { x: number; y: number; w: number; h: number },
  input: RenderInput,
) {
  if (!source) return;
  ctx.save();
  ctx.filter = photoFilter(input.options.photoTone);
  drawCoverUnclipped(ctx, source, frame, input.framing, PHOTO_ANCHOR.pfp);
  ctx.restore();
}

function renderPfpPoster(ctx: CanvasRenderingContext2D, S: number, input: RenderInput) {
  const { theme, data, cutout, options } = input;
  const clean = options.detailDensity === "clean";
  const rich = options.detailDensity === "max";
  const photoFrame = { x: 0, y: 0, w: S, h: S };

  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, S, S);
  drawPhoto(ctx, input.photo, photoFrame, input);

  linearScrim(ctx, 0, S * 0.48, S, S * 0.52, [
    [0, withAlpha(theme.bg, 0)],
    [0.62, withAlpha(theme.bg, 0.62)],
    [1, withAlpha(theme.bg, 0.92)],
  ]);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, S, S * 0.82);
  ctx.clip();
  drawCutout(ctx, cutout, photoFrame, input);
  ctx.restore();

  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, S * 0.77, S, S * 0.012);
  ctx.fillRect(S * 0.055, S * 0.055, S * 0.014, S * 0.62);

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = theme.fg;
  setFont(ctx, { family: FONT_COND, weight: 900, size: S * 0.104 });
  drawTracked(ctx, `${EVENT.short} ${EVENT.year}`, S * 0.075, S * 0.87, -S * 0.001, "left");

  ctx.fillStyle = theme.accent;
  setFont(ctx, { family: FONT_DISPLAY, weight: 700, size: S * 0.034 });
  drawTracked(ctx, data.title || "Builder", S * 0.079, S * 0.925, 0, "left");

  ctx.fillStyle = withAlpha(theme.fg, 0.72);
  setFont(ctx, { family: FONT_MONO, weight: 600, size: S * 0.019 });
  drawTracked(ctx, `NO. ${formatSerial(data.serial)}`, S * 0.92, S * 0.925, S * 0.004, "right");
  if (rich) drawTracked(ctx, EVENT.dates, S * 0.08, S * 0.095, S * 0.005, "left");
  if (!clean) regMark(ctx, S * 0.94, S * 0.07, S * 0.012, withAlpha(theme.fg, 0.42), S * 0.002);
  grain(ctx, S, S, clean ? 0.025 : rich ? 0.075 : 0.05);
}

function renderPfpSignal(ctx: CanvasRenderingContext2D, S: number, input: RenderInput) {
  const { theme, data, options } = input;
  const clean = options.detailDensity === "clean";
  const rich = options.detailDensity === "max";
  const cx = S * 0.62;
  const cy = S * 0.43;
  const r = S * 0.39;
  const photoFrame = { x: cx - r, y: cy - r, w: r * 2, h: r * 2 };

  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, S, S);

  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, 0, S * 0.23, S);
  ctx.fillStyle = withAlpha(theme.fg, 0.08);
  for (let y = 0; y < S; y += S * 0.055) ctx.fillRect(0, y, S, S * 0.012);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  drawPhoto(ctx, input.photo, photoFrame, input);
  ctx.restore();

  ctx.strokeStyle = theme.accent2;
  ctx.lineWidth = S * 0.018;
  ctx.beginPath();
  ctx.arc(cx, cy, r + S * 0.015, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = theme.bg;
  ctx.fillRect(S * 0.23, S * 0.72, S * 0.77, S * 0.18);
  ctx.fillStyle = theme.fg;
  setFont(ctx, { family: FONT_COND, weight: 900, size: S * 0.079 });
  drawTracked(ctx, EVENT.short, S * 0.275, S * 0.81, -S * 0.0005, "left");
  ctx.fillStyle = theme.accent;
  drawTracked(ctx, EVENT.year, S * 0.275, S * 0.875, S * 0.002, "left");

  ctx.save();
  ctx.translate(S * 0.108, S * 0.92);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = theme.onAccent;
  setFont(ctx, { family: FONT_MONO, weight: 600, size: S * 0.026 });
  drawTracked(ctx, `NO. ${formatSerial(data.serial)}  ·  ${EVENT.hashtag}`, 0, 0, S * 0.006, "left");
  ctx.restore();

  ctx.fillStyle = withAlpha(theme.fg, rich ? 0.13 : 0.08);
  setFont(ctx, { family: FONT_COND, weight: 900, size: S * 0.15 });
  drawTracked(ctx, formatSerial(data.serial), S * 0.93, S * 0.18, -S * 0.002, "right");
  if (!clean) regMark(ctx, S * 0.92, S * 0.92, S * 0.012, withAlpha(theme.fg, 0.42), S * 0.002);
  grain(ctx, S, S, clean ? 0.025 : rich ? 0.075 : 0.05);
}

/** Format A — profile picture.
 *
 *  X renders avatars as circles, so every load-bearing element sits inside the
 *  inscribed circle and the square corners carry only print furniture.
 *
 *  Branding is confined to a chord bar across the bottom of the circle rather
 *  than a full-height scrim. A scrim that covers half the frame wins contrast
 *  and loses the photo, which defeats the point of a profile picture. */
export function renderPfp(ctx: CanvasRenderingContext2D, S: number, input: RenderInput) {
  if (input.options.frameStyle === "goa") return renderGoaPfp(ctx, S, input);
  if (input.options.frameStyle === "poster") return renderPfpPoster(ctx, S, input);
  if (input.options.frameStyle === "signal") return renderPfpSignal(ctx, S, input);

  const { theme, data, photo, cutout, framing, options } = input;
  const cx = S / 2;
  const cy = S / 2;
  const clean = options.detailDensity === "clean";
  const rich = options.detailDensity === "max";

  // Tight margin: the circle should be as large as the square allows, so the
  // face gets the pixels rather than the border.
  const margin = S * 0.018;
  const ringW = S * 0.009;
  const R = cx - margin;
  const rInner = R - ringW / 2;

  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, S, S);

  const photoFrame = { x: margin, y: margin, w: S - margin * 2, h: S - margin * 2 };
  const anchor = PHOTO_ANCHOR.pfp;

  // --- photo, clipped to the avatar circle -------------------------------
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, rInner, 0, Math.PI * 2);
  ctx.clip();

  if (photo) {
    ctx.save();
    ctx.filter = photoFilter(options.photoTone);
    drawCover(ctx, photo, photoFrame, framing, anchor);
    ctx.restore();
  }

  // A short, gentle falloff only where the chord bar meets the photo.
  linearScrim(ctx, 0, cy + rInner * 0.34, S, rInner * 0.3, [
    [0, withAlpha(theme.bg, 0)],
    [1, withAlpha(theme.bg, 0.42)],
  ]);
  ctx.restore();

  // --- the person breaks the ring ---------------------------------------
  // After the photo, before the ring: hair and shoulders cross the border,
  // which is what stops this reading as a sticker laid over a photo.
  if (cutout) {
    ctx.save();
    ctx.filter = photoFilter(options.photoTone);
    ctx.beginPath();
    ctx.rect(0, 0, S, cy + rInner * (options.frameStyle === "poster" ? 0.42 : 0.3));
    ctx.clip();
    drawCoverUnclipped(ctx, cutout, photoFrame, framing, anchor);
    ctx.restore();
  }

  // --- chord bar + wordmark ----------------------------------------------
  const barTop =
    options.frameStyle === "poster"
      ? cy + rInner * 0.5
      : options.frameStyle === "signal"
        ? cy + rInner * 0.67
        : cy + rInner * 0.6;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, rInner, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, barTop, S, S - barTop);
  if (options.frameStyle === "signal") {
    ctx.fillStyle = withAlpha(theme.onAccent, 0.12);
    for (let x = -S * 0.2; x < S; x += S * 0.09) {
      ctx.fillRect(x, barTop, S * 0.025, S - barTop);
    }
  }

  const barMid = (barTop + (cy + rInner)) / 2;
  ctx.textBaseline = "middle";
  ctx.fillStyle = theme.onAccent;
  setFont(ctx, { family: FONT_COND, weight: 900, size: S * 0.062 });
  drawTracked(ctx, `${EVENT.short} ${EVENT.year}`, cx, barMid - S * 0.012, -S * 0.0006, "center");

  setFont(ctx, { family: FONT_MONO, weight: 600, size: S * 0.019 });
  drawTracked(ctx, EVENT.tagline, cx, barMid + S * 0.028, S * 0.005, "center");
  ctx.restore();

  // --- frame ring, drawn last so it sits cleanly over the bar edge --------
  ctx.save();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = options.frameStyle === "poster" ? ringW * 1.8 : ringW;
  ctx.beginPath();
  ctx.arc(cx, cy, rInner, 0, Math.PI * 2);
  ctx.stroke();
  if (options.frameStyle === "signal") {
    ctx.strokeStyle = withAlpha(theme.fg, 0.42);
    ctx.lineWidth = Math.max(2, ringW * 0.45);
    ctx.beginPath();
    ctx.arc(cx, cy, rInner - ringW * 2.4, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // --- corner furniture, outside the circular crop ------------------------
  const pad = S * 0.019;
  ctx.save();
  ctx.textBaseline = "top";
  ctx.fillStyle = withAlpha(theme.fg, 0.5);
  setFont(ctx, { family: FONT_MONO, weight: 500, size: S * 0.0145 });
  drawTracked(ctx, EVENT.dates, pad, pad, S * 0.004, "left");
  drawTracked(ctx, EVENT.place, S - pad, pad, S * 0.004, "right");

  ctx.textBaseline = "alphabetic";
  drawTracked(ctx, `#${EVENT.hashtag}`, pad, S - pad, S * 0.004, "left");
  ctx.fillStyle = withAlpha(theme.accent, 0.95);
  drawTracked(ctx, `NO. ${formatSerial(data.serial)}`, S - pad, S - pad, S * 0.004, "right");
  ctx.restore();

  if (rich) {
    ctx.fillStyle = withAlpha(theme.accent, 0.09);
    setFont(ctx, { family: FONT_COND, weight: 900, size: S * 0.15 });
    drawTracked(ctx, formatSerial(data.serial), cx, cy - R * 0.68, -S * 0.002, "center");
  }

  if (!clean) {
    regMark(ctx, cx, pad * 1.6, S * 0.009, withAlpha(theme.fg, 0.35), S * 0.002);
    regMark(ctx, cx, S - pad * 1.6, S * 0.009, withAlpha(theme.fg, 0.35), S * 0.002);
  }

  grain(ctx, S, S, clean ? 0.025 : rich ? 0.075 : 0.05);
}
