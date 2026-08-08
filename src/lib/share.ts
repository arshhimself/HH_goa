import { EVENT } from "./brand";
import { formatSerial } from "./render/types";

export type CaptionInput = {
  name: string;
  title: string;
  serial: number | null;
  url: string | null;
};

/** X counts every link as 23 characters regardless of real length (t.co). */
const TCO_LENGTH = 23;
const X_LIMIT = 280;

const HASHTAGS = `#${EVENT.hashtag} #HackerHouseGoa #HHGoa2026`;

function measure(text: string, url: string | null) {
  return text.length + (url ? TCO_LENGTH + 1 : 0);
}

/** The post is the product here — it is what a judge actually sees in a feed,
 *  and what makes anyone else want one. Built in blocks so the optional lines
 *  can be dropped in priority order when a long name would push it past 280. */
export function buildCaption({ name, title, serial, url }: CaptionInput): string {
  const who = name.trim() || "a builder";
  const no = `NO. ${formatSerial(serial)}`;

  // EVENT.name is the all-caps card wordmark. In prose that reads as shouting,
  // so the post uses title case.
  const head = `${who} is building at Hacker House Goa ${EVENT.year} 🌴🛠️`;
  const motto = `Build. Ship. Launch. Repeat.\n${EVENT.host === "2:47PM STUDIO" ? "@247pmstudio" : EVENT.host}`;
  const badge = `${title ? `${no} · ${title}` : no}\nScan the QR on the pass to verify it.`;

  // The link is the sharer's own pass, not the generator, so it cannot be
  // labelled "make your own". It has to stay /f/{id} regardless: that is the
  // only URL whose preview shows the generated card, and pointing at the bare
  // domain would render a generic thumbnail. Recruiting happens on the landing
  // page itself, which leads with a Make yours call to action.
  const cta = "My pass — make yours from here:";

  // Dropped in this order when a long name would push the post past 280.
  let blocks = [head, motto, badge, cta];
  const expendable = [badge, motto];

  // Hashtags sit before the call to action because X appends the link after
  // everything else. Ending on the hashtags would strand "Make your own
  // builder card:" several lines above the URL it refers to.
  const render = (parts: string[]) => {
    const rest = parts.filter((b) => b !== cta);
    return [...rest, HASHTAGS, cta].join("\n\n");
  };

  for (const drop of expendable) {
    if (measure(render(blocks), url) <= X_LIMIT) break;
    blocks = blocks.filter((b) => b !== drop);
  }

  return render(blocks);
}

/** X appends the `url` param itself, so it is never inlined into `text` — doing
 *  both prints the link twice in the composer. */
export function xIntentUrl(caption: string, url: string | null): string {
  const p = new URLSearchParams({ text: caption });
  if (url) p.set("url", url);
  return `https://x.com/intent/post?${p.toString()}`;
}

/** Caption for the native share sheet, which has no separate url field, so the
 *  link has to live in the text itself. */
export function buildShareText(input: CaptionInput): string {
  const caption = buildCaption(input);
  return input.url ? `${caption}\n\n${input.url}` : caption;
}
