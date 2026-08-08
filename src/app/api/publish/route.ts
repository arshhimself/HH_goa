import { put } from "@vercel/blob";
import { NextResponse } from "next/server";
import { DEFAULT_RENDER_OPTIONS, DETAIL_DENSITIES, FRAME_STYLES, PHOTO_TONES } from "@/lib/brand";
import { getPass, hasDurableStore, nextSerial, savePass, type PassRecord } from "@/lib/store";

export const runtime = "nodejs";

const MAX_BYTES = 8 * 1024 * 1024;

const str = (v: FormDataEntryValue | null, max: number) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

const pick = <T extends string>(value: string, allowed: readonly { id: T }[], fallback: T): T =>
  allowed.some((x) => x.id === value) ? (value as T) : fallback;

function makeId() {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(36).padStart(2, "0")).join("").slice(0, 12);
}

export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }

  const image = form.get("image");
  const og = form.get("og");
  if (!(image instanceof Blob) || !(og instanceof Blob)) {
    return NextResponse.json({ error: "missing-image" }, { status: 400 });
  }
  if (image.size > MAX_BYTES || og.size > MAX_BYTES) {
    return NextResponse.json({ error: "too-large" }, { status: 413 });
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    // No storage means no link preview, which is the one requirement the brief
    // calls out by name. Fail loudly rather than hand back a dead link.
    return NextResponse.json({ error: "storage-unconfigured" }, { status: 503 });
  }

  // Normally reserved already; regenerate if a client somehow skipped it.
  const key = str(form.get("id"), 24) || makeId();
  const reserved = Number(str(form.get("serial"), 12));
  const serial = Number.isFinite(reserved) && reserved > 0 ? reserved : await nextSerial();

  // Blob upload and store write are wrapped separately so a failure reports
  // which one broke. A single catch returning "publish-failed" hides whether
  // the blob token or the database credential is the problem, and the two have
  // completely different fixes.
  let imageBlob: { url: string };
  let ogBlob: { url: string };
  try {
    [imageBlob, ogBlob] = await Promise.all([
      put(`f/${key}.png`, image, {
        access: "public",
        contentType: "image/png",
        addRandomSuffix: false,
        // v2 throws on an existing pathname unless this is set. Paths are
        // deterministic from the reserved id, so pressing Share twice — or any
        // retry — would otherwise fail the second time.
        allowOverwrite: true,
        cacheControlMaxAge: 60 * 60 * 24 * 365,
      }),
      put(`og/${key}.png`, og, {
        access: "public",
        contentType: "image/png",
        addRandomSuffix: false,
        // v2 throws on an existing pathname unless this is set. Paths are
        // deterministic from the reserved id, so pressing Share twice — or any
        // retry — would otherwise fail the second time.
        allowOverwrite: true,
        cacheControlMaxAge: 60 * 60 * 24 * 365,
      }),
    ]);

  } catch (err) {
    console.error("[publish] blob upload failed", err);
    return NextResponse.json(
      { error: "blob-upload-failed", stage: "blob" },
      { status: 500 },
    );
  }

  try {
    const rec: PassRecord = {
      id: key,
      serial,
      format: str(form.get("format"), 8) === "pfp" ? "pfp" : "pass",
      imageUrl: imageBlob.url,
      ogUrl: ogBlob.url,
      name: str(form.get("name"), 60),
      title: str(form.get("title"), 60),
      role: str(form.get("role"), 40),
      stack: str(form.get("stack"), 60),
      handle: str(form.get("handle"), 40).replace(/^@/, ""),
      theme: str(form.get("theme"), 16) || "sunrise",
      frameStyle: pick(
        str(form.get("frameStyle"), 24),
        FRAME_STYLES,
        DEFAULT_RENDER_OPTIONS.frameStyle,
      ),
      photoTone: pick(
        str(form.get("photoTone"), 24),
        PHOTO_TONES,
        DEFAULT_RENDER_OPTIONS.photoTone,
      ),
      detailDensity: pick(
        str(form.get("detailDensity"), 24),
        DETAIL_DENSITIES,
        DEFAULT_RENDER_OPTIONS.detailDensity,
      ),
      createdAt: Date.now(),
    };

    await savePass(rec);

    return NextResponse.json({
      id: rec.id,
      serial: rec.serial,
      imageUrl: rec.imageUrl,
      ogUrl: rec.ogUrl,
      durable: hasDurableStore,
    });
  } catch (err) {
    console.error("[publish] store write failed", err);
    return NextResponse.json(
      {
        error: "store-write-failed",
        stage: "store",
        hint:
          "The image uploaded but the record could not be saved. Usually the " +
          "Supabase key is the publishable key rather than a secret key, so " +
          "RLS blocks the insert.",
      },
      { status: 500 },
    );
  }
}

export async function GET(req: Request) {
  const key = new URL(req.url).searchParams.get("id");
  if (!key) return NextResponse.json({ error: "missing-id" }, { status: 400 });
  const rec = await getPass(key);
  if (!rec) return NextResponse.json({ error: "not-found" }, { status: 404 });
  return NextResponse.json(rec);
}
