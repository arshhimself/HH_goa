import { Redis } from "@upstash/redis";
import { DEFAULT_RENDER_OPTIONS, type DetailDensity, type FrameStyle, type PhotoTone } from "./brand";

export type PassRecord = {
  id: string;
  serial: number;
  format: "pfp" | "pass";
  /** the graphic the user actually downloaded */
  imageUrl: string;
  /** 1600×900 presentation of the same graphic, used for link previews */
  ogUrl: string;
  name: string;
  title: string;
  role: string;
  stack: string;
  handle: string;
  theme: string;
  frameStyle: FrameStyle;
  photoTone: PhotoTone;
  detailDensity: DetailDensity;
  createdAt: number;
};

const supabaseUrl = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "")
  .replace(/\/$/, "");
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

const url =
  process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL ?? "";
const token =
  process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN ?? "";

const redis = url && token ? new Redis({ url, token }) : null;
const supabase = supabaseUrl && supabaseKey ? { url: supabaseUrl, key: supabaseKey } : null;

export const hasDurableStore = !!supabase || !!redis;

/** Dev fallback so `npm run dev` works with no env at all. Per-process and
 *  therefore useless in production — hence the serial honesty check below. */
const memory = new Map<string, PassRecord>();
let memoryCounter = 246;

const KEY = (id: string) => `hhg:pass:${id}`;
const COUNTER = "hhg:serial";

function supabaseHeaders(prefer?: string) {
  return {
    apikey: supabase!.key,
    authorization: `Bearer ${supabase!.key}`,
    "content-type": "application/json",
    ...(prefer ? { prefer } : {}),
  };
}

async function supabaseFetch(path: string, init?: RequestInit) {
  if (!supabase) throw new Error("supabase-unconfigured");
  const res = await fetch(`${supabase.url}${path}`, init);
  if (!res.ok) throw new Error(`supabase-${res.status}`);
  return res;
}

function toRow(rec: PassRecord) {
  return {
    id: rec.id,
    serial: rec.serial,
    format: rec.format,
    image_url: rec.imageUrl,
    og_url: rec.ogUrl,
    name: rec.name,
    title: rec.title,
    role: rec.role,
    stack: rec.stack,
    handle: rec.handle,
    theme: rec.theme,
    frame_style: rec.frameStyle,
    photo_tone: rec.photoTone,
    detail_density: rec.detailDensity,
    created_at_ms: rec.createdAt,
  };
}

type PassRow = {
  id: string;
  serial: number;
  format: "pfp" | "pass";
  image_url: string;
  og_url: string;
  name: string | null;
  title: string | null;
  role: string | null;
  stack: string | null;
  handle: string | null;
  theme: string | null;
  frame_style: FrameStyle | null;
  photo_tone: PhotoTone | null;
  detail_density: DetailDensity | null;
  created_at_ms: number | null;
};

function fromRow(row: PassRow): PassRecord {
  return {
    id: row.id,
    serial: row.serial,
    format: row.format,
    imageUrl: row.image_url,
    ogUrl: row.og_url,
    name: row.name ?? "",
    title: row.title ?? "",
    role: row.role ?? "",
    stack: row.stack ?? "",
    handle: row.handle ?? "",
    theme: row.theme ?? "sunrise",
    frameStyle: row.frame_style ?? DEFAULT_RENDER_OPTIONS.frameStyle,
    photoTone: row.photo_tone ?? DEFAULT_RENDER_OPTIONS.photoTone,
    detailDensity: row.detail_density ?? DEFAULT_RENDER_OPTIONS.detailDensity,
    createdAt: row.created_at_ms ?? Date.now(),
  };
}

/** Atomic. This is the whole reason a counter store exists rather than
 *  deriving the number from the blob id. */
export async function nextSerial(): Promise<number> {
  if (supabase) {
    try {
      const res = await supabaseFetch("/rest/v1/rpc/hhgoa_next_serial", {
        method: "POST",
        headers: supabaseHeaders(),
        body: "{}",
      });
      const value: unknown = await res.json();
      if (typeof value === "number" && Number.isFinite(value)) return value;
    } catch {
      // Fall through to Redis/local dev. Missing SQL should not break export.
    }
  }
  if (!redis) return ++memoryCounter;
  return await redis.incr(COUNTER);
}

export async function savePass(rec: PassRecord): Promise<void> {
  if (supabase) {
    try {
      await supabaseFetch("/rest/v1/passes?on_conflict=id", {
        method: "POST",
        headers: supabaseHeaders("resolution=merge-duplicates"),
        body: JSON.stringify(toRow(rec)),
      });
      return;
    } catch (err) {
      // Do NOT quietly fall through to memory here. On serverless the in-memory
      // map is per-invocation, so a "successful" publish would hand back a
      // share link that 404s the moment anyone opens it — which is exactly what
      // happens when schema.sql has not been run. Only degrade if Redis is
      // actually configured; otherwise surface it so publish can report.
      console.error("[store] supabase write failed", err);
      if (!redis) {
        throw new Error(
          "durable-store-write-failed: Supabase is configured but the write " +
            "failed. Run supabase/schema.sql to create the passes table.",
        );
      }
    }
  }
  if (!redis) {
    memory.set(rec.id, rec);
    return;
  }
  // 120 days covers the event plus a long tail of shared links.
  await redis.set(KEY(rec.id), rec, { ex: 60 * 60 * 24 * 120 });
}

export async function getPass(id: string): Promise<PassRecord | null> {
  if (supabase) {
    try {
      const safeId = encodeURIComponent(id);
      const res = await supabaseFetch(
        `/rest/v1/passes?id=eq.${safeId}&select=*&limit=1`,
        { headers: supabaseHeaders() },
      );
      const rows: PassRow[] = await res.json();
      return rows[0] ? fromRow(rows[0]) : null;
    } catch {
      // Fall through to the legacy store if Supabase is configured but offline.
    }
  }
  if (!redis) return memory.get(id) ?? null;
  return (await redis.get<PassRecord>(KEY(id))) ?? null;
}
