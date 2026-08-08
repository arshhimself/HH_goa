import { EVENT } from "./brand";
import { formatSerial } from "./render/types";

export type CaptionInput = {
  name: string;
  title: string;
  serial: number | null;
  url: string | null;
};

/** One caption, two delivery paths. When the image is attached the link is a
 *  bonus; when only the link goes out it has to carry the preview. Both are
 *  tested separately — see README. */
export function buildCaption({ title, serial, url }: CaptionInput): string {
  const lines = [
    `NO. ${formatSerial(serial)} — ${title || "Builder"} at ${EVENT.name} ${EVENT.year}.`,
    "",
    "Made mine in one tap. Make yours:",
  ];
  if (url) lines.push(url);
  lines.push("", `#${EVENT.hashtag}`);
  return lines.join("\n");
}

/** X appends the `url` param itself, so it is kept out of `text` to avoid
 *  printing the link twice in the composer. */
export function xIntentUrl(caption: string, url: string | null): string {
  const text = url ? caption.replace(`\n${url}`, "") : caption;
  const p = new URLSearchParams({ text });
  if (url) p.set("url", url);
  return `https://x.com/intent/post?${p.toString()}`;
}
