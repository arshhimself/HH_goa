import { EVENT, FONT_COND, FONT_DISPLAY, FONT_MONO, type Theme } from "@/lib/brand";
import { drawTracked, ellipsize, fitFontSize, grain, hairline, setFont, withAlpha } from "./primitives";
import { formatSerial } from "./types";

/** X crops a square image hard when it renders a link card at 1.91:1, which
 *  would slice the wordmark off a profile picture. So a square export gets
 *  presented inside a 1600×900 board: the preview still shows the exact
 *  graphic that was generated, just framed rather than cropped. */
export function renderOgBoard(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  square: HTMLCanvasElement,
  theme: Theme,
  data: { name: string; title: string; serial: number | null },
) {
  const k = W / 1600;
  const px = (n: number) => n * k;

  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, W, H);

  const size = px(700);
  const ix = px(96);
  const iy = (H - size) / 2;

  ctx.save();
  ctx.strokeStyle = withAlpha(theme.fg, 0.18);
  ctx.lineWidth = Math.max(1, px(1.5));
  ctx.strokeRect(ix, iy, size, size);
  ctx.restore();
  ctx.drawImage(square, ix, iy, size, size);

  const C = ix + size + px(90);
  const Rt = W - px(96);
  const colW = Rt - C;

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = theme.mute;
  setFont(ctx, { family: FONT_MONO, weight: 500, size: px(19) });
  drawTracked(ctx, `${EVENT.name} ${EVENT.year}`, C, px(232), px(5), "left");

  const name = (data.name.trim() || "A BUILDER").toUpperCase();
  ctx.fillStyle = theme.fg;
  fitFontSize(ctx, name, colW, { family: FONT_COND, weight: 900, size: px(104) }, px(48), px(-1));
  drawTracked(ctx, ellipsize(ctx, name, colW, px(-1)), C, px(330), px(-1), "left");

  ctx.fillStyle = theme.accent;
  ctx.fillRect(C, px(362), px(7), px(36));
  fitFontSize(ctx, data.title, colW - px(24), { family: FONT_DISPLAY, weight: 700, size: px(38) }, px(22), 0);
  drawTracked(ctx, ellipsize(ctx, data.title, colW - px(24)), C + px(24), px(394), 0, "left");

  hairline(ctx, C, px(452), Rt, px(452), theme.rule, Math.max(1, px(1.5)));

  ctx.fillStyle = theme.mute;
  setFont(ctx, { family: FONT_MONO, weight: 500, size: px(20) });
  drawTracked(ctx, `NO. ${formatSerial(data.serial)}`, C, px(500), px(4), "left");
  drawTracked(ctx, `${EVENT.dates}  ·  ${EVENT.place}`, C, px(536), px(4), "left");

  ctx.fillStyle = theme.accent;
  setFont(ctx, { family: FONT_MONO, weight: 600, size: px(20) });
  drawTracked(ctx, EVENT.tagline, C, px(612), px(4), "left");

  grain(ctx, W, H, 0.05);
}
