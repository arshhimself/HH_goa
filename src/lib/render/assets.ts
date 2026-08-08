/** Real HH Goa brand marks, taken from the event site.
 *
 *  They ship as two-colour SVGs (yellow fill, pink outline). Rather than bake
 *  in those colours, the source is fetched once as text and the two hex values
 *  are swapped per theme before being handed to an Image — so the same
 *  authentic lockup works on cream and on deep green without a second file. */

export type MarkId = "lockup" | "goa" | "studio";

const SRC: Record<MarkId, string> = {
  lockup: "/brand/hacker-goa-house.svg",
  goa: "/brand/goa-devanagari.svg",
  studio: "/brand/studio-247.svg",
};

/** Yellow appears with three near-identical hexes across the source files. */
const FILL_HEXES = ["#FEE101", "#FEE001", "#FDE101"];
const OUTLINE_HEX = "#FF0080";

const text = new Map<MarkId, Promise<string>>();
const images = new Map<string, Promise<HTMLImageElement | null>>();

function loadText(id: MarkId): Promise<string> {
  let p = text.get(id);
  if (!p) {
    p = fetch(SRC[id])
      .then((r) => (r.ok ? r.text() : ""))
      .catch(() => "");
    text.set(id, p);
  }
  return p;
}

function toImage(svg: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

/** Returns null on any failure; every caller treats the mark as optional and
 *  falls back to type, so a missing asset never blanks the card. */
export function getMark(
  id: MarkId,
  fill: string,
  outline: string,
): Promise<HTMLImageElement | null> {
  const key = `${id}|${fill}|${outline}`;
  let p = images.get(key);
  if (!p) {
    p = loadText(id).then((svg) => {
      if (!svg) return null;
      let out = svg;
      for (const hex of FILL_HEXES) {
        out = out.replaceAll(hex, fill).replaceAll(hex.toLowerCase(), fill);
      }
      out = out.replaceAll(OUTLINE_HEX, outline).replaceAll(OUTLINE_HEX.toLowerCase(), outline);
      return toImage(out);
    });
    images.set(key, p);
  }
  return p;
}

/** Synchronous accessor for the render loop, which cannot await. Returns the
 *  mark once it has resolved; until then the caller draws its type fallback and
 *  the next frame picks the mark up. */
const ready = new Map<string, HTMLImageElement>();

export function markNow(id: MarkId, fill: string, outline: string): HTMLImageElement | null {
  const key = `${id}|${fill}|${outline}`;
  const got = ready.get(key);
  if (got) return got;
  void getMark(id, fill, outline).then((img) => {
    if (img) ready.set(key, img);
  });
  return null;
}

/** Draw a mark scaled to a target width, anchored by its top-left. */
export function drawMark(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  targetW: number,
  align: "left" | "center" | "right" = "left",
) {
  const scale = targetW / img.width;
  const w = targetW;
  const h = img.height * scale;
  const dx = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
  ctx.drawImage(img, dx, y, w, h);
  return { w, h };
}

/** Warm the cache for a theme's colour pair so the first draw already has it. */
export function preloadMarks(fill: string, outline: string) {
  return Promise.all([
    getMark("lockup", fill, outline),
    getMark("goa", fill, outline),
    getMark("studio", fill, outline),
  ]);
}
