import type { RenderOptions, Theme } from "@/lib/brand";
import type { Framing } from "@/lib/image/crop";

export type Source = ImageBitmap | HTMLCanvasElement;

export type CardData = {
  name: string;
  role: string;
  stack: string;
  handle: string;
  title: string;
  /** null until the pass has been published and given a real serial */
  serial: number | null;
  /** absolute share URL, encoded into the QR once published */
  shareUrl: string | null;
};

export type RenderInput = {
  photo: Source | null;
  /** subject with background removed; drawn over the frame so the person
   *  breaks it. null whenever segmentation is off, still loading, or failed. */
  cutout: Source | null;
  framing: Framing;
  theme: Theme;
  options: RenderOptions;
  data: CardData;
};

export const formatSerial = (n: number | null) =>
  n == null ? "0247" : String(n % 10000).padStart(4, "0");
