import QRCode from "qrcode";
import { FONT_COND, FONT_DISPLAY, FONT_MONO } from "@/lib/brand";

export type Ctx = CanvasRenderingContext2D;

export type FontSpec = {
  family?: typeof FONT_DISPLAY | typeof FONT_COND | typeof FONT_MONO;
  weight?: number;
  size: number;
};

export function setFont(ctx: Ctx, { family = FONT_DISPLAY, weight = 500, size }: FontSpec) {
  ctx.font = `${weight} ${size}px "${family}"`;
}

/** Manual letter-spacing. ctx.letterSpacing exists but landed at different
 *  times per browser, and an export that shifts by browser is a bug users see. */
export function measureTracked(ctx: Ctx, text: string, tracking = 0) {
  let w = 0;
  for (const ch of text) w += ctx.measureText(ch).width + tracking;
  return text.length ? w - tracking : 0;
}

export function drawTracked(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  tracking = 0,
  align: "left" | "center" | "right" = "left",
) {
  if (!tracking) {
    const prev = ctx.textAlign;
    ctx.textAlign = align === "center" ? "center" : align === "right" ? "right" : "left";
    ctx.fillText(text, x, y);
    ctx.textAlign = prev;
    return;
  }
  const total = measureTracked(ctx, text, tracking);
  let cx = align === "center" ? x - total / 2 : align === "right" ? x - total : x;
  const prev = ctx.textAlign;
  ctx.textAlign = "left";
  for (const ch of text) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + tracking;
  }
  ctx.textAlign = prev;
}

/** Shrink until it fits. Names run from "Al" to something unpronounceable. */
export function fitFontSize(
  ctx: Ctx,
  text: string,
  maxWidth: number,
  spec: FontSpec,
  minSize: number,
  tracking = 0,
): number {
  let size = spec.size;
  while (size > minSize) {
    setFont(ctx, { ...spec, size });
    if (measureTracked(ctx, text, tracking) <= maxWidth) break;
    size -= 2;
  }
  setFont(ctx, { ...spec, size });
  return size;
}

/** Hard-truncate as a last resort, after fitFontSize has bottomed out. */
export function ellipsize(ctx: Ctx, text: string, maxWidth: number, tracking = 0) {
  if (measureTracked(ctx, text, tracking) <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && measureTracked(ctx, out + "…", tracking) > maxWidth) {
    out = out.slice(0, -1);
  }
  return out.trimEnd() + "…";
}

export function hairline(
  ctx: Ctx,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width = 1,
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

/** Print registration cross. Signals "this was laid out", not "this was generated". */
export function regMark(ctx: Ctx, x: number, y: number, r: number, color: string, w = 2) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  ctx.lineTo(x + r, y);
  ctx.moveTo(x, y - r);
  ctx.lineTo(x, y + r);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Deterministic bar pattern from a seed string. Not a real symbology — it is
 *  decorative, and pretending otherwise would be worse than owning it. */
export function barcode(
  ctx: Ctx,
  seed: string,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
) {
  let s = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    s ^= seed.charCodeAt(i);
    s = Math.imul(s, 0x01000193) >>> 0;
  }
  const next = () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 0xffffffff;
  };
  ctx.save();
  ctx.fillStyle = color;
  let cx = x;
  while (cx < x + w) {
    const bw = 1 + Math.floor(next() * 4);
    const gap = 1 + Math.floor(next() * 4);
    if (cx + bw > x + w) break;
    ctx.fillRect(cx, y, bw, h);
    cx += bw + gap;
  }
  ctx.restore();
}

export function drawQR(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  size: number,
  fg: string,
  bg?: string,
) {
  const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const data = qr.modules.data;
  const cell = size / n;
  ctx.save();
  if (bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, size, size);
  }
  ctx.fillStyle = fg;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (data[r * n + c]) {
        // +0.5 overdraw closes hairline seams between cells at export scale.
        ctx.fillRect(x + c * cell, y + r * cell, cell + 0.5, cell + 0.5);
      }
    }
  }
  ctx.restore();
}

let grainTile: HTMLCanvasElement | null = null;

function makeGrainTile() {
  const n = 128;
  const c = document.createElement("canvas");
  c.width = n;
  c.height = n;
  const g = c.getContext("2d");
  if (!g) return c;
  const img = g.createImageData(n, n);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 120 + Math.random() * 135;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** Paper texture over the whole card. Kills the flat vector look. */
export function grain(ctx: Ctx, w: number, h: number, alpha = 0.055) {
  grainTile ??= makeGrainTile();
  const pat = ctx.createPattern(grainTile, "repeat");
  if (!pat) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = "overlay";
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

export function linearScrim(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  stops: [number, string][],
  direction: "v" | "h" = "v",
) {
  const g =
    direction === "v"
      ? ctx.createLinearGradient(x, y, x, y + h)
      : ctx.createLinearGradient(x, y, x + w, y);
  for (const [o, c] of stops) g.addColorStop(o, c);
  ctx.save();
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

/** Punched perforation line, like a torn-off event stub. */
export function perforation(
  ctx: Ctx,
  x: number,
  y1: number,
  y2: number,
  r: number,
  color: string,
  gap: number,
) {
  ctx.save();
  ctx.fillStyle = color;
  for (let y = y1; y <= y2; y += gap) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function roundRectPath(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function withAlpha(hex: string, a: number) {
  const h = hex.replace("#", "");
  const v =
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h;
  const n = parseInt(v, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/** Blocks render until the self-hosted faces are live, otherwise the first
 *  export silently falls back to a system font. */
export async function ensureFonts() {
  const d = (globalThis as { document?: Document }).document;
  if (!d?.fonts) return;
  await Promise.all([
    d.fonts.load(`900 100px "${FONT_COND}"`),
    d.fonts.load(`700 100px "${FONT_DISPLAY}"`),
    d.fonts.load(`500 100px "${FONT_DISPLAY}"`),
    d.fonts.load(`500 40px "${FONT_MONO}"`),
    d.fonts.load(`600 40px "${FONT_MONO}"`),
  ]);
  await d.fonts.ready;
}
