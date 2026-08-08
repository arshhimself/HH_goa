import { EVENT, FONT_COND, FONT_DISPLAY, FONT_MONO } from "@/lib/brand";
import { drawCover, drawCoverUnclipped } from "@/lib/image/crop";
import {
  barcode,
  drawQR,
  drawTracked,
  ellipsize,
  fitFontSize,
  grain,
  hairline,
  linearScrim,
  perforation,
  regMark,
  setFont,
  withAlpha,
} from "./primitives";
import { renderGoaPass } from "./goa";
import { PHOTO_ANCHOR } from "./layout";
import { formatSerial, type RenderInput } from "./types";

function photoFilter(tone: RenderInput["options"]["photoTone"]) {
  if (tone === "warm") return "saturate(1.08) contrast(1.04) sepia(0.16)";
  if (tone === "mono") return "grayscale(1) contrast(1.12)";
  if (tone === "punch") return "saturate(1.22) contrast(1.12) brightness(1.02)";
  return "none";
}

function drawPassPhoto(
  ctx: CanvasRenderingContext2D,
  frame: { x: number; y: number; w: number; h: number },
  input: RenderInput,
) {
  if (!input.photo) return;
  ctx.save();
  ctx.filter = photoFilter(input.options.photoTone);
  drawCover(ctx, input.photo, frame, input.framing, PHOTO_ANCHOR.pass);
  ctx.restore();
}

function drawPassCutout(
  ctx: CanvasRenderingContext2D,
  frame: { x: number; y: number; w: number; h: number },
  clip: { x: number; y: number; w: number; h: number },
  input: RenderInput,
) {
  if (!input.cutout) return;
  ctx.save();
  ctx.filter = photoFilter(input.options.photoTone);
  ctx.beginPath();
  ctx.rect(clip.x, clip.y, clip.w, clip.h);
  ctx.clip();
  drawCoverUnclipped(ctx, input.cutout, frame, input.framing, PHOTO_ANCHOR.pass);
  ctx.restore();
}

function renderPassPoster(ctx: CanvasRenderingContext2D, W: number, H: number, input: RenderInput) {
  const { theme, data, options } = input;
  const k = W / 1600;
  const px = (n: number) => n * k;
  const clean = options.detailDensity === "clean";
  const rich = options.detailDensity === "max";

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, W, H);

  const photoFrame = { x: px(980), y: px(70), w: px(500), h: px(700) };
  ctx.fillStyle = theme.accent;
  ctx.fillRect(photoFrame.x - px(18), photoFrame.y + px(18), photoFrame.w, photoFrame.h);
  drawPassPhoto(ctx, photoFrame, input);
  drawPassCutout(
    ctx,
    photoFrame,
    { x: photoFrame.x - px(54), y: px(34), w: photoFrame.w + px(90), h: photoFrame.h + px(44) },
    input,
  );
  ctx.strokeStyle = theme.fg;
  ctx.lineWidth = px(2);
  ctx.strokeRect(photoFrame.x, photoFrame.y, photoFrame.w, photoFrame.h);

  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, 0, W, px(18));
  ctx.fillRect(px(70), px(690), px(790), px(12));

  ctx.fillStyle = theme.mute;
  setFont(ctx, { family: FONT_MONO, weight: 500, size: px(18) });
  drawTracked(ctx, `${EVENT.dates}  ·  ${EVENT.place}`, px(70), px(82), px(4), "left");
  drawTracked(ctx, `NO. ${formatSerial(data.serial)}`, px(70), px(126), px(5), "left");

  const displayName = (data.name.trim() || "YOUR NAME").toUpperCase();
  ctx.fillStyle = theme.fg;
  fitFontSize(ctx, displayName, px(820), { family: FONT_COND, weight: 900, size: px(150) }, px(62), px(-1));
  drawTracked(ctx, ellipsize(ctx, displayName, px(820), px(-1)), px(68), px(298), px(-1), "left");

  ctx.fillStyle = theme.accent;
  setFont(ctx, { family: FONT_DISPLAY, weight: 700, size: px(45) });
  drawTracked(ctx, ellipsize(ctx, data.title || "Builder", px(760)), px(74), px(368), 0, "left");

  const cells: [string, string][] = [
    ["STACK", data.stack || "—"],
    ["ROLE", data.role || "—"],
    ["HANDLE", data.handle ? `@${data.handle.replace(/^@/, "")}` : "—"],
  ];
  cells.forEach(([label, value], i) => {
    const y = px(462) + i * px(78);
    ctx.fillStyle = theme.mute;
    setFont(ctx, { family: FONT_MONO, weight: 500, size: px(16) });
    drawTracked(ctx, label, px(74), y, px(4), "left");
    ctx.fillStyle = theme.fg;
    setFont(ctx, { family: FONT_DISPLAY, weight: 600, size: px(30) });
    drawTracked(ctx, ellipsize(ctx, value, px(580)), px(220), y, 0, "left");
  });

  ctx.fillStyle = withAlpha(theme.accent, rich ? 0.14 : 0.08);
  setFont(ctx, { family: FONT_COND, weight: 900, size: px(250) });
  drawTracked(ctx, formatSerial(data.serial), px(858), px(640), px(-5), "right");

  const qrSize = px(116);
  ctx.fillStyle = theme.fg;
  ctx.fillRect(px(72), px(724), qrSize + px(16), qrSize + px(16));
  drawQR(ctx, data.shareUrl ?? `https://${EVENT.site}`, px(80), px(732), qrSize, theme.bg, theme.fg);
  barcode(ctx, `${data.name}|${data.serial ?? 0}`, px(250), px(748), px(520), px(42), theme.fg);
  ctx.fillStyle = theme.mute;
  setFont(ctx, { family: FONT_MONO, weight: 500, size: px(15) });
  drawTracked(ctx, `#${EVENT.hashtag}  ·  ${EVENT.site}`, px(250), px(828), px(3), "left");

  if (!clean) regMark(ctx, W - px(34), px(34), px(12), withAlpha(theme.fg, 0.35), px(2));
  grain(ctx, W, H, clean ? 0.025 : rich ? 0.075 : 0.05);
}

function renderPassSignal(ctx: CanvasRenderingContext2D, W: number, H: number, input: RenderInput) {
  const { theme, data, options } = input;
  const k = W / 1600;
  const px = (n: number) => n * k;
  const clean = options.detailDensity === "clean";
  const rich = options.detailDensity === "max";

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, 0, px(330), H);
  ctx.fillStyle = theme.onAccent;
  setFont(ctx, { family: FONT_COND, weight: 900, size: px(74) });
  drawTracked(ctx, EVENT.short, px(52), px(112), px(-1), "left");
  setFont(ctx, { family: FONT_MONO, weight: 600, size: px(20) });
  drawTracked(ctx, `${EVENT.year} / ${formatSerial(data.serial)}`, px(56), px(158), px(5), "left");

  const photoFrame = { x: px(390), y: px(76), w: px(1050), h: px(360) };
  ctx.fillStyle = withAlpha(theme.fg, 0.08);
  ctx.fillRect(photoFrame.x, photoFrame.y, photoFrame.w, photoFrame.h);
  if (input.photo) {
    ctx.save();
    ctx.filter = photoFilter(options.photoTone);
    drawCover(ctx, input.photo, photoFrame, { ...input.framing, zoom: 1 }, PHOTO_ANCHOR.pass);
    ctx.restore();
  }
  linearScrim(ctx, photoFrame.x, photoFrame.y, photoFrame.w, photoFrame.h, [
    [0, withAlpha(theme.bg, 0)],
    [1, withAlpha(theme.bg, 0.55)],
  ], "h");
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = px(3);
  ctx.strokeRect(photoFrame.x, photoFrame.y, photoFrame.w, photoFrame.h);

  const displayName = (data.name.trim() || "YOUR NAME").toUpperCase();
  ctx.fillStyle = theme.fg;
  fitFontSize(ctx, displayName, px(940), { family: FONT_COND, weight: 900, size: px(116) }, px(50), px(-1));
  drawTracked(ctx, ellipsize(ctx, displayName, px(940), px(-1)), px(390), px(590), px(-1), "left");

  ctx.fillStyle = theme.accent;
  ctx.fillRect(px(392), px(614), px(8), px(44));
  setFont(ctx, { family: FONT_DISPLAY, weight: 700, size: px(42) });
  drawTracked(ctx, ellipsize(ctx, data.title || "Builder", px(760)), px(418), px(653), 0, "left");

  const gridY = px(720);
  const grid: [string, string][] = [
    ["STACK", data.stack || "—"],
    ["ROLE", data.role || "—"],
    ["HANDLE", data.handle ? `@${data.handle.replace(/^@/, "")}` : "—"],
  ];
  grid.forEach(([label, value], i) => {
    const x = px(390) + i * px(300);
    ctx.fillStyle = theme.mute;
    setFont(ctx, { family: FONT_MONO, weight: 500, size: px(15) });
    drawTracked(ctx, label, x, gridY, px(4), "left");
    ctx.fillStyle = theme.fg;
    setFont(ctx, { family: FONT_DISPLAY, weight: 600, size: px(28) });
    drawTracked(ctx, ellipsize(ctx, value, px(240)), x, gridY + px(42), 0, "left");
  });

  const qrSize = px(132);
  ctx.fillStyle = theme.fg;
  ctx.fillRect(px(1200), px(668), qrSize + px(16), qrSize + px(16));
  drawQR(ctx, data.shareUrl ?? `https://${EVENT.site}`, px(1208), px(676), qrSize, theme.bg, theme.fg);
  ctx.fillStyle = withAlpha(theme.fg, rich ? 0.14 : 0.07);
  setFont(ctx, { family: FONT_COND, weight: 900, size: px(210) });
  drawTracked(ctx, formatSerial(data.serial), px(1480), px(626), px(-4), "right");

  barcode(ctx, `${data.name}|${data.serial ?? 0}`, px(54), px(690), px(220), px(52), theme.onAccent);
  if (!clean) regMark(ctx, W - px(34), H - px(34), px(12), withAlpha(theme.fg, 0.35), px(2));
  grain(ctx, W, H, clean ? 0.025 : rich ? 0.075 : 0.05);
}

/** Format B — builder pass.
 *
 *  Laid out as a credential: top rail, photo stub, perforation, information
 *  block, machine strip. 1600×900 so it lands inline in a tweet at full
 *  width without X re-cropping it. */
export function renderPass(ctx: CanvasRenderingContext2D, W: number, H: number, input: RenderInput) {
  if (input.options.frameStyle === "goa") return renderGoaPass(ctx, W, H, input);
  if (input.options.frameStyle === "poster") return renderPassPoster(ctx, W, H, input);
  if (input.options.frameStyle === "signal") return renderPassSignal(ctx, W, H, input);

  const { theme, data, photo, cutout, framing, options } = input;
  const k = W / 1600; // single scale factor — layout is authored at 1600×900
  const px = (n: number) => n * k;
  const rich = options.detailDensity === "max";
  const clean = options.detailDensity === "clean";

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, W, H);

  if (options.frameStyle === "poster") {
    ctx.fillStyle = theme.accent;
    ctx.fillRect(W - px(246), 0, px(246), H);
    ctx.fillStyle = withAlpha(theme.bg, 0.9);
    ctx.fillRect(W - px(232), px(14), px(218), H - px(28));
  } else if (options.frameStyle === "signal") {
    ctx.fillStyle = withAlpha(theme.accent, 0.16);
    ctx.fillRect(0, px(92), W, px(48));
    ctx.fillStyle = theme.accent;
    ctx.fillRect(0, px(92), W, px(6));
  }

  const L = px(56);
  const Rt = W - px(56);

  // ---------------------------------------------------------------- top rail
  ctx.textBaseline = "alphabetic";
  const railY = px(66);
  setFont(ctx, { family: FONT_COND, weight: 900, size: px(40) });
  ctx.fillStyle = theme.fg;
  drawTracked(ctx, EVENT.name, L, railY, px(0.5), "left");
  const nameW = ctx.measureText(EVENT.name).width + EVENT.name.length * px(0.5);
  ctx.fillStyle = theme.accent;
  drawTracked(ctx, ` ${EVENT.year}`, L + nameW, railY, px(0.5), "left");

  ctx.fillStyle = theme.mute;
  setFont(ctx, { family: FONT_MONO, weight: 500, size: px(19) });
  drawTracked(ctx, `${EVENT.dates}  ·  ${EVENT.place}`, Rt, railY, px(3), "right");

  hairline(ctx, L, px(92), Rt, px(92), theme.rule, Math.max(1, px(1.5)));

  // ------------------------------------------------------------- photo stub
  const pan = { x: L, y: px(140), w: px(396), h: px(500) };

  // Offset accent outline behind the photo — a print registration slip. An
  // outline rather than a filled plate: a solid block peeking out from behind
  // the photo reads as a rendering fault, not as a design decision.
  ctx.save();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = Math.max(1, px(2));
  ctx.strokeRect(pan.x + px(12), pan.y + px(12), pan.w, pan.h);
  ctx.restore();

  ctx.fillStyle = withAlpha(theme.fg, 0.08);
  ctx.fillRect(pan.x, pan.y, pan.w, pan.h);

  if (photo) {
    ctx.save();
    ctx.filter = photoFilter(options.photoTone);
    drawCover(ctx, photo, pan, framing, PHOTO_ANCHOR.pass);
    ctx.restore();
  }

  ctx.save();
  ctx.strokeStyle = withAlpha(theme.fg, 0.55);
  ctx.lineWidth = Math.max(1, px(1.5));
  ctx.strokeRect(pan.x, pan.y, pan.w, pan.h);
  ctx.restore();

  // Head breaks the top edge of the stub. Clipped to a region wider and taller
  // than the panel so the silhouette can cross the border, but stopped short of
  // the top rail and the perforation so it never collides with type.
  if (cutout) {
    ctx.save();
    ctx.filter = photoFilter(options.photoTone);
    ctx.beginPath();
    ctx.rect(pan.x - px(44), px(104), pan.w + px(88), pan.h + px(36));
    ctx.clip();
    drawCoverUnclipped(ctx, cutout, pan, framing, PHOTO_ANCHOR.pass);
    ctx.restore();
  }

  // serial + machine strip under the stub
  ctx.fillStyle = theme.accent;
  setFont(ctx, { family: FONT_MONO, weight: 600, size: px(26) });
  drawTracked(ctx, `NO. ${formatSerial(data.serial)}`, pan.x, pan.y + pan.h + px(58), px(4), "left");

  barcode(
    ctx,
    `${data.name}|${data.serial ?? 0}`,
    pan.x,
    pan.y + pan.h + px(82),
    pan.w,
    px(38),
    withAlpha(theme.fg, 0.8),
  );

  // ----------------------------------------------------------- perforation
  perforation(
    ctx,
    px(500),
    px(140),
    H - px(140),
    px(rich ? 5.2 : clean ? 3.6 : 4.5),
    withAlpha(theme.fg, 0.22),
    px(rich ? 18 : clean ? 34 : 26),
  );

  // -------------------------------------------------------- information block
  const C = px(556);
  const colW = Rt - C;

  if (rich || options.frameStyle === "poster") {
    ctx.fillStyle = withAlpha(theme.accent, rich ? 0.09 : 0.06);
    setFont(ctx, { family: FONT_COND, weight: 900, size: px(176) });
    drawTracked(ctx, formatSerial(data.serial), Rt - px(16), px(620), px(-3), "right");
  }

  ctx.fillStyle = theme.mute;
  setFont(ctx, { family: FONT_MONO, weight: 500, size: px(19) });
  drawTracked(ctx, "BUILDER PASS", C, px(178), px(5), "left");

  const displayName = (data.name.trim() || "YOUR NAME").toUpperCase();
  ctx.fillStyle = theme.fg;
  fitFontSize(
    ctx,
    displayName,
    colW,
    { family: FONT_COND, weight: 900, size: px(118) },
    px(52),
    px(-1),
  );
  drawTracked(ctx, ellipsize(ctx, displayName, colW, px(-1)), C, px(286), px(-1), "left");

  // title, with an accent tick so it reads as a conferred label
  const title = data.title || "Builder";
  ctx.fillStyle = theme.accent;
  ctx.fillRect(C, px(316), px(7), px(38));
  fitFontSize(
    ctx,
    title,
    colW - px(24),
    { family: FONT_DISPLAY, weight: 700, size: px(40) },
    px(24),
    0,
  );
  drawTracked(ctx, ellipsize(ctx, title, colW - px(24)), C + px(24), px(350), 0, "left");

  hairline(ctx, C, px(400), Rt, px(400), theme.rule, Math.max(1, px(1.5)));

  // meta grid
  const cells: [string, string][] = [
    ["STACK", data.stack || "—"],
    ["ROLE", data.role || "—"],
    ["HANDLE", data.handle ? `@${data.handle.replace(/^@/, "")}` : "—"],
    ["ARRIVES", "OCT 28"],
  ];
  const cw = colW / 2;
  cells.forEach(([label, value], i) => {
    const x = C + (i % 2) * cw;
    const y = px(462) + Math.floor(i / 2) * px(112);
    ctx.fillStyle = theme.mute;
    setFont(ctx, { family: FONT_MONO, weight: 500, size: px(17) });
    drawTracked(ctx, label, x, y, px(4.5), "left");
    ctx.fillStyle = theme.fg;
    fitFontSize(
      ctx,
      value,
      cw - px(150),
      { family: FONT_DISPLAY, weight: 600, size: px(31) },
      px(18),
      0,
    );
    drawTracked(ctx, ellipsize(ctx, value, cw - px(150)), x, y + px(40), 0, "left");
  });

  // --------------------------------------------------------------------- QR
  const qrSize = px(126);
  const qrX = Rt - qrSize;
  const qrY = px(636);
  ctx.fillStyle = theme.fg;
  ctx.fillRect(qrX - px(8), qrY - px(8), qrSize + px(16), qrSize + px(16));
  drawQR(ctx, data.shareUrl ?? `https://${EVENT.site}`, qrX, qrY, qrSize, theme.bg, theme.fg);

  ctx.fillStyle = theme.mute;
  setFont(ctx, { family: FONT_MONO, weight: 500, size: px(15) });
  drawTracked(ctx, "SCAN TO VERIFY", qrX + qrSize / 2, qrY + qrSize + px(30), px(3), "center");

  // ------------------------------------------------------------- bottom rail
  hairline(ctx, L, H - px(92), Rt, H - px(92), theme.rule, Math.max(1, px(1.5)));

  ctx.fillStyle = theme.accent;
  setFont(ctx, { family: FONT_MONO, weight: 600, size: px(20) });
  drawTracked(ctx, EVENT.tagline, L, H - px(50), px(4), "left");

  ctx.fillStyle = theme.mute;
  setFont(ctx, { family: FONT_MONO, weight: 500, size: px(18) });
  drawTracked(ctx, `#${EVENT.hashtag}  ·  ${EVENT.site}`, Rt, H - px(50), px(3), "right");

  if (!clean) {
    regMark(ctx, W - px(26), px(26), px(11), withAlpha(theme.fg, 0.35), px(2));
    regMark(ctx, px(26), H - px(26), px(11), withAlpha(theme.fg, 0.35), px(2));
  }

  grain(ctx, W, H, clean ? 0.025 : rich ? 0.075 : 0.05);
}
