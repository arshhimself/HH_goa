/** Illustrated tropical furniture, drawn procedurally.
 *
 *  The HH Goa cards are dense with hand-drawn beach elements — palms, sunrise,
 *  surfboards, stamps, ribbons. Shipping those as artwork would mean a dozen
 *  more assets; drawing them in canvas keeps the whole card one render pass and
 *  lets every element take the active theme's colours. */

type Ctx = CanvasRenderingContext2D;

/** Sunrise disc with rays — the single most recognisable HH Goa motif. */
export function sunburst(
  ctx: Ctx,
  cx: number,
  cy: number,
  r: number,
  disc: string,
  rays: string,
  rayCount = 12,
) {
  ctx.save();
  ctx.strokeStyle = rays;
  ctx.lineWidth = Math.max(1, r * 0.075);
  ctx.lineCap = "round";
  for (let i = 0; i < rayCount; i++) {
    // Only the upper arc gets rays: the disc reads as rising, not setting.
    const a = Math.PI + (i / (rayCount - 1)) * Math.PI;
    const inner = r * 1.32;
    const outer = r * (i % 2 === 0 ? 1.78 : 1.56);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
    ctx.stroke();
  }
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Horizontal water lines under a sun. */
export function waterLines(
  ctx: Ctx,
  cx: number,
  y: number,
  w: number,
  rows: number,
  color: string,
  weight: number,
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = weight;
  ctx.lineCap = "round";
  for (let i = 0; i < rows; i++) {
    const t = i / rows;
    const half = (w / 2) * (1 - t * 0.55);
    const yy = y + i * weight * 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - half, yy);
    ctx.lineTo(cx - half * 0.25, yy);
    ctx.moveTo(cx + half * 0.1, yy);
    ctx.lineTo(cx + half, yy);
    ctx.stroke();
  }
  ctx.restore();
}

/** Wavy rule, used as a divider and along the bottom edge. */
export function waveRule(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  amp: number,
  color: string,
  weight: number,
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = weight;
  ctx.lineCap = "round";
  ctx.beginPath();
  const step = amp * 2;
  ctx.moveTo(x, y);
  for (let i = 0; x + i * step * 2 < x + w; i++) {
    const sx = x + i * step * 2;
    ctx.quadraticCurveTo(sx + step * 0.5, y - amp, sx + step, y);
    ctx.quadraticCurveTo(sx + step * 1.5, y + amp, sx + step * 2, y);
  }
  ctx.stroke();
  ctx.restore();
}

/** Palm tree: curved trunk, fronds as tapered leaves. `dir` flips the lean. */
export function palm(
  ctx: Ctx,
  x: number,
  baseY: number,
  h: number,
  trunk: string,
  leaf: string,
  dir: 1 | -1 = 1,
) {
  const topX = x + dir * h * 0.22;
  const topY = baseY - h;

  ctx.save();
  ctx.strokeStyle = trunk;
  ctx.lineWidth = Math.max(2, h * 0.035);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.quadraticCurveTo(x + dir * h * 0.02, baseY - h * 0.55, topX, topY);
  ctx.stroke();

  ctx.fillStyle = leaf;
  const fronds = 6;
  for (let i = 0; i < fronds; i++) {
    const a = Math.PI + (i / (fronds - 1)) * Math.PI;
    const len = h * (0.34 + (i % 2) * 0.08);
    const ex = topX + Math.cos(a) * len * dir;
    const ey = topY + Math.sin(a) * len * 0.62;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(
      topX + (ex - topX) * 0.5,
      topY + (ey - topY) * 0.5 - len * 0.3,
      ex,
      ey,
    );
    ctx.quadraticCurveTo(
      topX + (ex - topX) * 0.5,
      topY + (ey - topY) * 0.5 + len * 0.08,
      topX,
      topY,
    );
    ctx.fill();
  }
  ctx.restore();
}

/** Surfboard leaning in a corner. */
export function surfboard(
  ctx: Ctx,
  cx: number,
  cy: number,
  h: number,
  tilt: number,
  body: string,
  stripe: string,
) {
  const w = h * 0.22;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -h / 2);
  ctx.quadraticCurveTo(w / 2, -h * 0.12, w / 2, h * 0.1);
  ctx.quadraticCurveTo(w / 2, h / 2, 0, h / 2);
  ctx.quadraticCurveTo(-w / 2, h / 2, -w / 2, h * 0.1);
  ctx.quadraticCurveTo(-w / 2, -h * 0.12, 0, -h / 2);
  ctx.fill();
  ctx.strokeStyle = stripe;
  ctx.lineWidth = Math.max(1, h * 0.022);
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.34);
  ctx.lineTo(0, h * 0.36);
  ctx.stroke();
  ctx.restore();
}

/** Four-point sparkle, scattered as filler the way the reference cards do. */
export function sparkle(ctx: Ctx, cx: number, cy: number, r: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx + r * 0.18, cy - r * 0.18, cx + r, cy);
  ctx.quadraticCurveTo(cx + r * 0.18, cy + r * 0.18, cx, cy + r);
  ctx.quadraticCurveTo(cx - r * 0.18, cy + r * 0.18, cx - r, cy);
  ctx.quadraticCurveTo(cx - r * 0.18, cy - r * 0.18, cx, cy - r);
  ctx.fill();
  ctx.restore();
}

/** Rounded pill/banner behind a line of type. */
export function pill(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  stroke?: string,
  weight = 2,
) {
  const r = h / 2;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = weight;
    ctx.stroke();
  }
  ctx.restore();
}

/** Ribbon banner with notched ends — the #FrameInGoa strip on the reference. */
export function ribbon(
  ctx: Ctx,
  cx: number,
  y: number,
  w: number,
  h: number,
  fill: string,
) {
  const notch = h * 0.42;
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, y);
  ctx.lineTo(cx + w / 2, y);
  ctx.lineTo(cx + w / 2 - notch, y + h / 2);
  ctx.lineTo(cx + w / 2, y + h);
  ctx.lineTo(cx - w / 2, y + h);
  ctx.lineTo(cx - w / 2 + notch, y + h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Perforated postage-stamp border around a box. */
export function stampEdge(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string,
) {
  ctx.save();
  ctx.fillStyle = color;
  const stepX = w / Math.max(1, Math.round(w / (r * 2.6)));
  const stepY = h / Math.max(1, Math.round(h / (r * 2.6)));
  for (let px = x; px <= x + w + 0.1; px += stepX) {
    ctx.beginPath();
    ctx.arc(px, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, y + h, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let py = y; py <= y + h + 0.1; py += stepY) {
    ctx.beginPath();
    ctx.arc(x, py, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + w, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Zigzag ring around the photo, as on the reference portrait. */
export function zigzagRing(
  ctx: Ctx,
  cx: number,
  cy: number,
  r: number,
  teeth: number,
  depth: number,
  color: string,
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i <= teeth * 2; i++) {
    const a = (i / (teeth * 2)) * Math.PI * 2 - Math.PI / 2;
    const rr = r + (i % 2 === 0 ? depth : -depth);
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Directional signpost — "BUILD / SHIP / REPEAT" on the reference card. */
export function signpost(
  ctx: Ctx,
  x: number,
  baseY: number,
  h: number,
  labels: { text: string; fill: string; ink: string }[],
  post: string,
  boardW: number,
  boardH: number,
  font: (size: number) => void,
) {
  ctx.save();
  ctx.strokeStyle = post;
  ctx.lineWidth = Math.max(2, h * 0.045);
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.lineTo(x, baseY - h);
  ctx.stroke();

  labels.forEach((l, i) => {
    const y = baseY - h + i * boardH * 1.35;
    const dir = i % 2 === 0 ? 1 : -1;
    const bx = dir === 1 ? x - boardW * 0.15 : x - boardW * 0.85;
    ctx.fillStyle = l.fill;
    ctx.beginPath();
    ctx.moveTo(bx, y);
    ctx.lineTo(bx + boardW - boardH * 0.5, y);
    ctx.lineTo(bx + boardW, y + boardH / 2);
    ctx.lineTo(bx + boardW - boardH * 0.5, y + boardH);
    ctx.lineTo(bx, y + boardH);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = l.ink;
    font(boardH * 0.52);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(l.text, bx + boardW * 0.46, y + boardH * 0.54);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  });
  ctx.restore();
}
