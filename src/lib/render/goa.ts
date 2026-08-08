import { EVENT, FONT_COND, FONT_MONO, type Theme } from "@/lib/brand";
import { drawCover, drawCoverUnclipped } from "@/lib/image/crop";
import { drawMark, getMark, markNow } from "./assets";
import { PHOTO_ANCHOR } from "./layout";
import {
  palm,
  pill,
  ribbon,
  sparkle,
  stampEdge,
  sunburst,
  surfboard,
  waterLines,
  waveRule,
} from "./motifs";
import {
  barcode,
  drawQR,
  drawTracked,
  ellipsize,
  fitFontSize,
  grain,
  linearScrim,
  roundRectPath,
  setFont,
  withAlpha,
} from "./primitives";
import { formatSerial, type RenderInput } from "./types";

/** Semantic roles rather than bg/fg, because the card is built dark-ground-up:
 *  `deep` is always the stock, `paper` is always the light type on it. */
function palette(t: Theme) {
  const inverted = t.id === "palm";
  const mono = t.id === "mono";
  return {
    deep: t.bg,
    paper: t.fg,
    mute: t.mute,
    pink: mono ? t.accent2 : inverted ? t.accent2 : t.accent,
    sun: mono ? t.accent : inverted ? t.accent : t.accent2,
    markFill: mono ? t.accent2 : inverted ? t.accent : t.accent2,
    markOutline: mono ? t.bg : inverted ? t.accent2 : t.accent,
  };
}

/** Warm the exact colour pairs this theme asks for, so the first frame after a
 *  theme switch already has the marks instead of the type fallback. */
export function preloadThemeMarks(theme: Theme) {
  const c = palette(theme);
  return Promise.all([
    getMark("lockup", c.paper, c.markOutline),
    getMark("goa", c.markFill, c.markOutline),
    getMark("studio", c.sun, c.pink),
    getIllustration("details"),
    getIllustration("sunrise"),
    getIllustration("hackerHouse"),
    getIllustration("hhGoa"),
    getIllustration("studio247"),
  ]);
}

function photoFilter(tone: RenderInput["options"]["photoTone"]) {
  if (tone === "warm") return "saturate(1.08) contrast(1.04) sepia(0.16)";
  if (tone === "mono") return "grayscale(1) contrast(1.12)";
  if (tone === "punch") return "saturate(1.22) contrast(1.12) brightness(1.02)";
  return "none";
}

type Box = { x: number; y: number; w: number; h: number };
type IllustrationId = "details" | "sunrise" | "hackerHouse" | "hhGoa" | "studio247";

const ILLUSTRATIONS: Record<IllustrationId, string> = {
  details: "/illustrations/goa-details.png",
  sunrise: "/illustrations/goa-sunrise.png",
  hackerHouse: "/illustrations/hacker-house-wordmark.png",
  hhGoa: "/brand/hacker-goa-house.svg",
  studio247: "/brand/studio-247-alt.svg",
};
const illustrationImages = new Map<IllustrationId, Promise<HTMLImageElement | null>>();
const illustrationReady = new Map<IllustrationId, HTMLImageElement>();

function getIllustration(id: IllustrationId): Promise<HTMLImageElement | null> {
  let p = illustrationImages.get(id);
  if (!p) {
    p = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        illustrationReady.set(id, img);
        resolve(img);
      };
      img.onerror = () => resolve(null);
      img.src = ILLUSTRATIONS[id];
    });
    illustrationImages.set(id, p);
  }
  return p;
}

function illustrationNow(id: IllustrationId): HTMLImageElement | null {
  const got = illustrationReady.get(id);
  if (got) return got;
  void getIllustration(id).then((img) => {
    if (img) illustrationReady.set(id, img);
  });
  return null;
}

function drawImageCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, box: Box) {
  const s = Math.max(box.w / img.width, box.h / img.height);
  const sw = box.w / s;
  const sh = box.h / s;
  const sx = (img.width - sw) / 2;
  const sy = (img.height - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, box.x, box.y, box.w, box.h);
}

function drawImageContain(ctx: CanvasRenderingContext2D, img: HTMLImageElement, box: Box) {
  const s = Math.min(box.w / img.width, box.h / img.height);
  const w = img.width * s;
  const h = img.height * s;
  ctx.drawImage(img, box.x + (box.w - w) / 2, box.y + (box.h - h) / 2, w, h);
  return { w, h };
}

function drawArcText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  r: number,
  start: number,
  end: number,
  outward = true,
) {
  const chars = [...text];
  const step = chars.length > 1 ? (end - start) / (chars.length - 1) : 0;
  ctx.save();
  for (let i = 0; i < chars.length; i++) {
    const a = start + step * i;
    ctx.save();
    ctx.translate(x + Math.cos(a) * r, y + Math.sin(a) * r);
    ctx.rotate(a + (outward ? Math.PI / 2 : -Math.PI / 2));
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

function dotRing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  count: number,
  colors: string[],
  dotR: number,
  start = -Math.PI / 2,
  end = Math.PI * 1.5,
) {
  const span = end - start;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const a = start + (span * i) / count;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, dotR, 0, Math.PI * 2);
    ctx.fillStyle = colors[i % colors.length];
    ctx.fill();
  }
  ctx.restore();
}

function photoInto(ctx: CanvasRenderingContext2D, frame: Box, input: RenderInput) {
  if (!input.photo) return;
  ctx.save();
  ctx.filter = photoFilter(input.options.photoTone);
  drawCover(ctx, input.photo, frame, input.framing, PHOTO_ANCHOR.pass);
  ctx.restore();
}

function cutoutInto(ctx: CanvasRenderingContext2D, frame: Box, clip: Box, input: RenderInput) {
  if (!input.cutout) return;
  ctx.save();
  ctx.filter = photoFilter(input.options.photoTone);
  ctx.beginPath();
  ctx.rect(clip.x, clip.y, clip.w, clip.h);
  ctx.clip();
  drawCoverUnclipped(ctx, input.cutout, frame, input.framing, PHOTO_ANCHOR.pass);
  ctx.restore();
}

/** Labelled field panel. The fill is deliberately strong because the Goa
 *  illustration sits underneath it; legibility has to win over decoration. */
function fieldBox(
  ctx: CanvasRenderingContext2D,
  box: Box,
  label: string,
  value: string,
  c: ReturnType<typeof palette>,
  px: (n: number) => number,
  valueColor?: string,
) {
  ctx.save();
  roundRectPath(ctx, box.x, box.y, box.w, box.h, px(14));
  ctx.fillStyle = withAlpha(c.deep, 0.66);
  ctx.fill();
  ctx.strokeStyle = withAlpha(c.paper, 0.62);
  ctx.lineWidth = px(2.5);
  ctx.stroke();

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = c.sun;
  setFont(ctx, { family: FONT_MONO, weight: 600, size: px(15) });
  drawTracked(ctx, label, box.x + px(20), box.y + px(30), px(3.5), "left");

  ctx.fillStyle = valueColor ?? c.paper;
  fitFontSize(ctx, value, box.w - px(40), { family: FONT_COND, weight: 900, size: px(38) }, px(20), 0);
  drawTracked(ctx, ellipsize(ctx, value, box.w - px(40)), box.x + px(20), box.y + px(72), 0, "left");
  ctx.restore();
}

/* ------------------------------------------------------------------ FORMAT B */

/** Builder pass, 1600×900. */
export function renderGoaPass(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  input: RenderInput,
) {
  const { theme, data, options } = input;
  const c = palette(theme);
  const k = W / 1600;
  const px = (n: number) => n * k;
  const clean = options.detailDensity === "clean";
  const rich = options.detailDensity === "max";

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = c.deep;
  ctx.fillRect(0, 0, W, H);

  const card: Box = { x: px(26), y: px(26), w: W - px(52), h: H - px(52) };
  ctx.save();
  roundRectPath(ctx, card.x, card.y, card.w, card.h, px(28));
  ctx.fillStyle = withAlpha(c.paper, 0.05);
  ctx.fill();
  ctx.strokeStyle = c.sun;
  ctx.lineWidth = px(6);
  ctx.stroke();
  ctx.clip();

  // --- illustrated backdrop, behind everything --------------------------
  const details = illustrationNow("details");
  if (!clean && details) {
    ctx.save();
    ctx.globalAlpha = theme.id === "mono" ? 0.18 : 0.36;
    drawImageCover(ctx, details, card);
    ctx.globalAlpha = 1;
    ctx.fillStyle = withAlpha(c.deep, theme.id === "mono" ? 0.62 : 0.42);
    ctx.fillRect(card.x, card.y, card.w, card.h);
    linearScrim(ctx, card.x, card.y, card.w, card.h, [
      [0, withAlpha(c.deep, 0.24)],
      [0.55, withAlpha(c.deep, 0.08)],
      [1, withAlpha(c.deep, 0.5)],
    ]);
    ctx.restore();
    waveRule(ctx, card.x, H - px(72), card.w, px(9), withAlpha(c.paper, 0.3), px(4));
  } else if (!clean) {
    sunburst(ctx, px(300), px(700), px(92), c.sun, withAlpha(c.sun, 0.85), 11);
    waterLines(ctx, px(300), px(716), px(320), 4, withAlpha(c.paper, 0.5), px(4));
    palm(ctx, px(126), px(788), px(250), withAlpha(c.paper, 0.32), withAlpha(c.paper, 0.32), -1);
    palm(ctx, px(486), px(776), px(206), withAlpha(c.paper, 0.26), withAlpha(c.paper, 0.26), 1);
    if (rich) {
      surfboard(ctx, px(86), px(500), px(210), -0.18, withAlpha(c.pink, 0.75), c.deep);
      sparkle(ctx, px(1540), px(430), px(15), c.sun);
      sparkle(ctx, px(560), px(250), px(14), c.pink);
    }
    waveRule(ctx, card.x, H - px(72), card.w, px(9), withAlpha(c.paper, 0.3), px(4));
  }

  // --- header band ------------------------------------------------------
  const bandH = px(148);
  ctx.fillStyle = withAlpha(c.deep, 0.78);
  ctx.fillRect(card.x, card.y, card.w, bandH);
  ctx.fillStyle = c.sun;
  ctx.fillRect(card.x, card.y + bandH - px(5), card.w, px(5));

  // lanyard slot, so it reads as a hanging credential
  pill(ctx, W / 2 - px(74), card.y + px(20), px(148), px(16), withAlpha(c.paper, 0.55));

  const lockup = markNow("lockup", c.paper, c.markOutline);
  if (lockup) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(card.x + px(34), card.y + px(10), px(210), bandH - px(20));
    ctx.clip();
    drawMark(ctx, lockup, card.x + px(58), card.y + px(13), px(150), "left");
    ctx.restore();
  } else {
    ctx.fillStyle = c.paper;
    setFont(ctx, { family: FONT_COND, weight: 900, size: px(34) });
    ctx.textBaseline = "alphabetic";
    drawTracked(ctx, EVENT.short, card.x + px(58), card.y + px(76), px(1), "left");
  }

  ctx.fillStyle = c.sun;
  setFont(ctx, { family: FONT_MONO, weight: 600, size: px(18) });
  ctx.textBaseline = "alphabetic";
  drawTracked(
    ctx,
    `${EVENT.place}  ·  ${EVENT.dates}`,
    W / 2,
    card.y + bandH - px(22),
    px(5),
    "center",
  );

  const studio = markNow("studio", c.sun, c.pink);
  if (studio) drawMark(ctx, studio, card.x + card.w - px(32), card.y + px(26), px(90), "right");

  // --- photo stub -------------------------------------------------------
  const pan: Box = { x: px(96), y: px(206), w: px(360), h: px(396) };
  ctx.save();
  roundRectPath(ctx, pan.x - px(10), pan.y - px(10), pan.w + px(20), pan.h + px(20), px(20));
  ctx.fillStyle = c.sun;
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, pan.x, pan.y, pan.w, pan.h, px(14));
  ctx.clip();
  ctx.fillStyle = withAlpha(c.paper, 0.12);
  ctx.fillRect(pan.x, pan.y, pan.w, pan.h);
  photoInto(ctx, pan, input);
  ctx.restore();

  cutoutInto(
    ctx,
    pan,
    { x: pan.x - px(44), y: card.y + bandH + px(4), w: pan.w + px(88), h: pan.h + px(30) },
    input,
  );

  ctx.save();
  roundRectPath(ctx, pan.x, pan.y, pan.w, pan.h, px(14));
  ctx.strokeStyle = c.deep;
  ctx.lineWidth = px(4);
  ctx.stroke();
  ctx.restore();

  if (!clean) {
    stampEdge(ctx, pan.x - px(10), pan.y - px(10), pan.w + px(20), pan.h + px(20), px(5), c.deep);
  }

  // serial under the stub
  ctx.fillStyle = c.sun;
  setFont(ctx, { family: FONT_MONO, weight: 600, size: px(20) });
  ctx.textBaseline = "alphabetic";
  drawTracked(ctx, `#HH-GOA-${formatSerial(data.serial)}`, pan.x, pan.y + pan.h + px(46), px(4), "left");

  // --- information column ----------------------------------------------
  const C = px(520);
  const colW = card.x + card.w - px(40) - C;

  fieldBox(
    ctx,
    { x: C, y: px(206), w: colW, h: px(96) },
    "NAME",
    (data.name.trim() || "YOUR NAME").toUpperCase(),
    c,
    px,
  );
  fieldBox(
    ctx,
    { x: C, y: px(318), w: colW, h: px(96) },
    "BUILDER CLASS",
    (data.title || "Builder").toUpperCase(),
    c,
    px,
    c.sun,
  );
  fieldBox(
    ctx,
    { x: C, y: px(430), w: colW * 0.56, h: px(96) },
    "STACK / ROLE",
    [data.stack, data.role].filter(Boolean).join(" · ").toUpperCase() || "—",
    c,
    px,
  );
  fieldBox(
    ctx,
    { x: C + colW * 0.6, y: px(430), w: colW * 0.4, h: px(96) },
    "HANDLE",
    data.handle ? `@${data.handle.replace(/^@/, "")}` : "—",
    c,
    px,
  );

  // motto strip
  ctx.save();
  roundRectPath(ctx, C, px(542), colW, px(60), px(12));
  ctx.fillStyle = c.pink;
  ctx.fill();
  ctx.fillStyle = c.paper;
  setFont(ctx, { family: FONT_COND, weight: 900, size: px(28) });
  ctx.textBaseline = "middle";
  drawTracked(ctx, EVENT.motto, C + colW / 2, px(573), px(4), "center");
  ctx.textBaseline = "alphabetic";
  ctx.restore();

  // --- machine strip ----------------------------------------------------
  const qrSize = px(108);
  ctx.save();
  roundRectPath(ctx, C, px(626), qrSize + px(22), qrSize + px(22), px(12));
  ctx.fillStyle = c.paper;
  ctx.fill();
  ctx.restore();
  drawQR(ctx, data.shareUrl ?? `https://${EVENT.site}`, C + px(11), px(637), qrSize, c.deep, c.paper);

  barcode(ctx, `${data.name}|${data.serial ?? 0}`, C + px(158), px(648), colW - px(178), px(50), withAlpha(c.paper, 0.9));
  ctx.fillStyle = c.mute;
  setFont(ctx, { family: FONT_MONO, weight: 500, size: px(15) });
  drawTracked(ctx, `SCAN TO VERIFY  ·  ${EVENT.site}`, C + px(158), px(726), px(3), "left");

  // --- hashtag ribbon ---------------------------------------------------
  ribbon(ctx, W / 2 + px(160), H - px(112), px(540), px(56), c.pink);
  ctx.fillStyle = c.paper;
  setFont(ctx, { family: FONT_COND, weight: 900, size: px(32) });
  ctx.textBaseline = "middle";
  drawTracked(ctx, `#${EVENT.hashtag.toUpperCase()}`, W / 2 + px(160), H - px(84), px(3), "center");
  ctx.textBaseline = "alphabetic";

  ctx.restore();
  grain(ctx, W, H, clean ? 0.03 : 0.05);
}

/* ------------------------------------------------------------------ FORMAT A */

export function renderGoaPfp(ctx: CanvasRenderingContext2D, S: number, input: RenderInput) {
  const { data } = input;
  const px = (n: number) => (n * S) / 1500;

  const cx = S / 2;
  const badgeY = px(700);
  const orbitR = px(510);
  const photoR = px(392);
  const cream = "#f4efd9";
  const green = "#0d6f42";
  const deep = "#073d2c";
  const pink = "#e91662";
  const yellow = "#f7c62f";

  ctx.clearRect(0, 0, S, S);

  const sunrise = illustrationNow("sunrise");
  if (sunrise) {
    drawImageCover(ctx, sunrise, { x: 0, y: 0, w: S, h: S });
  } else {
    ctx.fillStyle = cream;
    ctx.fillRect(0, 0, S, S);
  }
  ctx.fillStyle = withAlpha(cream, 0.08);
  ctx.fillRect(0, 0, S, S);

  // Footer band.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, px(1292));
  ctx.quadraticCurveTo(cx, px(1236), S, px(1292));
  ctx.lineTo(S, S);
  ctx.lineTo(0, S);
  ctx.closePath();
  ctx.fillStyle = green;
  ctx.fill();
  waterLines(ctx, cx, px(1330), px(1180), 3, withAlpha(cream, 0.56), px(6));
  ctx.restore();

  // Official HH Goa lockup, not typed text.
  ctx.save();
  const logo = illustrationNow("hhGoa");
  if (logo) {
    ctx.shadowColor = withAlpha(deep, 0.28);
    ctx.shadowBlur = px(18);
    ctx.shadowOffsetY = px(8);
    drawImageContain(ctx, logo, { x: cx - px(102), y: px(34), w: px(204), h: px(178) });
  } else {
    ctx.fillStyle = yellow;
    setFont(ctx, { family: FONT_COND, weight: 900, size: px(44) });
    ctx.textBaseline = "alphabetic";
    drawTracked(ctx, EVENT.short, cx, px(92), px(2), "center");
  }
  ctx.restore();

  // Main orbit. The ring is deliberately lean; the Goa art should breathe.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, badgeY, orbitR, 0, Math.PI * 2);
  ctx.arc(cx, badgeY, photoR + px(34), 0, Math.PI * 2, true);
  ctx.fillStyle = withAlpha(cream, 0.82);
  ctx.fill("evenodd");

  ctx.beginPath();
  ctx.arc(cx, badgeY, orbitR, 0, Math.PI * 2);
  ctx.lineWidth = px(10);
  ctx.strokeStyle = deep;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, badgeY, orbitR - px(28), Math.PI * 1.06, Math.PI * 1.95);
  ctx.lineWidth = px(4);
  ctx.strokeStyle = pink;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, badgeY, orbitR - px(62), Math.PI * 1.02, Math.PI * 1.98);
  ctx.lineWidth = px(6);
  ctx.strokeStyle = yellow;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, badgeY, photoR + px(25), Math.PI * 0.07, Math.PI * 0.93);
  ctx.lineWidth = px(5);
  ctx.strokeStyle = pink;
  ctx.stroke();
  ctx.restore();

  dotRing(ctx, cx, badgeY, orbitR - px(112), 34, [deep, pink], px(5.2), Math.PI * 1.08, Math.PI * 1.92);

  ctx.fillStyle = deep;
  setFont(ctx, { family: FONT_MONO, weight: 600, size: px(31) });
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  drawArcText(ctx, "HACKER HOUSE GOA 2026", cx, badgeY, orbitR - px(68), Math.PI * 1.14, Math.PI * 1.86, true);

  // Photo.
  const pan: Box = { x: cx - photoR, y: badgeY - photoR, w: photoR * 2, h: photoR * 2 };
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, badgeY, photoR + px(18), 0, Math.PI * 2);
  ctx.fillStyle = withAlpha(yellow, 0.92);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, badgeY, photoR + px(7), 0, Math.PI * 2);
  ctx.strokeStyle = withAlpha(deep, 0.64);
  ctx.lineWidth = px(3);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, badgeY, photoR, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = withAlpha(deep, 0.08);
  ctx.fillRect(pan.x, pan.y, pan.w, pan.h);
  photoInto(ctx, pan, input);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, badgeY, photoR, 0, Math.PI * 2);
  ctx.lineWidth = px(5);
  ctx.strokeStyle = cream;
  ctx.stroke();
  ctx.restore();

  const name = (data.name.trim() || "").toUpperCase();
  if (name) {
    const plateW = Math.min(px(560), px(170) + name.length * px(26));
    pill(ctx, cx - plateW / 2, px(1060), plateW, px(54), yellow, deep, px(4));
    ctx.fillStyle = deep;
    fitFontSize(ctx, name, plateW - px(48), { family: FONT_COND, weight: 900, size: px(33) }, px(20), 0);
    ctx.textBaseline = "middle";
    drawTracked(ctx, ellipsize(ctx, name, plateW - px(48)), cx, px(1088), 0, "center");
    ctx.textBaseline = "alphabetic";
  }

  ctx.fillStyle = cream;
  setFont(ctx, { family: FONT_MONO, weight: 600, size: px(17) });
  drawTracked(ctx, EVENT.motto, cx, px(1258), px(6), "center");

  ribbon(ctx, cx, px(1416), px(690), px(70), pink);
  ctx.fillStyle = cream;
  setFont(ctx, { family: FONT_COND, weight: 900, size: px(39) });
  ctx.textBaseline = "middle";
  drawTracked(ctx, `#${EVENT.hashtag.toUpperCase()}`, cx, px(1452), px(3), "center");
  ctx.textBaseline = "alphabetic";

  const studio247 = illustrationNow("studio247");
  if (studio247) drawImageContain(ctx, studio247, { x: S - px(190), y: px(1352), w: px(120), h: px(90) });

  ctx.save();
  ctx.fillStyle = withAlpha(deep, 0.8);
  setFont(ctx, { family: FONT_MONO, weight: 600, size: px(18) });
  drawTracked(ctx, `NO. ${formatSerial(data.serial)}`, px(64), px(1454), px(3), "left");
  ctx.restore();

  grain(ctx, S, S, 0.035);
}
