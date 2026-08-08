import { EVENT } from "./brand";
import { formatSerial } from "./render/types";

export type CaptionInput = {
  name: string;
  title: string;
  serial: number | null;
  /** the pass permalink, /f/{id} — carries the preview image */
  url: string | null;
  /** the generator origin, where new readers should land */
  site: string;
};

const X_LIMIT = 280;
const TCO_LENGTH = 23;

const HASHTAGS = `#${EVENT.hashtag} #HackerHouseGoa #HHGoa2026`;

/** X bills every link at 23 characters whatever its real length. */
function tweetLength(text: string) {
  return text.replace(/https?:\/\/\S+/g, "x".repeat(TCO_LENGTH)).length;
}

/** The post carries two links with different jobs:
 *
 *  - the site, so readers can make their own card
 *  - the pass permalink, for verifying this specific one
 *
 *  The permalink goes last on purpose. X builds the preview card from the last
 *  URL in a post, and only /f/{id} renders the generated graphic — putting the
 *  bare site last would swap the card for a generic homepage thumbnail. */
export function buildCaption({ name, title, serial, url, site }: CaptionInput): string {
  const who = name.trim() || "a builder";
  const no = `NO. ${formatSerial(serial)}`;

  // EVENT.name is the all-caps card wordmark; in prose that reads as shouting.
  const head = `${who} is building at Hacker House Goa ${EVENT.year} 🌴🛠️`;
  const motto = "Build. Ship. Launch. Repeat.\n@247pmstudio";
  const badge = title ? `${no} · ${title}` : no;
  const makeYours = `Make yours: ${site}`;
  const verify = url ? `Verify this pass, or scan its QR:\n${url}` : null;

  let blocks = [head, motto, badge, makeYours, HASHTAGS, verify].filter(
    (b): b is string => !!b,
  );

  // Dropped in this order when a long name pushes the post past the limit.
  for (const drop of [badge, motto]) {
    if (tweetLength(blocks.join("\n\n")) <= X_LIMIT) break;
    blocks = blocks.filter((b) => b !== drop);
  }

  return blocks.join("\n\n");
}

/** Both links live in the text, so the `url` parameter is deliberately unused —
 *  X would append it again and print a third link. */
export function xIntentUrl(caption: string): string {
  return `https://x.com/intent/post?${new URLSearchParams({ text: caption }).toString()}`;
}

/** The native share sheet has no separate url field, so the same text is used. */
export function buildShareText(input: CaptionInput): string {
  return buildCaption(input);
}
