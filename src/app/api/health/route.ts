import { del, put } from "@vercel/blob";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Deployment diagnostics.
 *
 *  Reports whether each backing service is actually usable, not merely whether
 *  an environment variable is present — a Supabase publishable key is "set" and
 *  still cannot write a row, which is exactly the failure that is invisible
 *  until someone opens a share link and finds nothing there.
 *
 *  Returns booleans and key *types* only. No secret value is ever echoed. */

function supabaseKeyKind(key: string): string {
  if (!key) return "missing";
  if (key.startsWith("sb_secret_")) return "secret (correct)";
  if (key.startsWith("sb_publishable_")) return "PUBLISHABLE — cannot insert, RLS applies";
  if (key.startsWith("eyJ")) {
    try {
      const payload = JSON.parse(
        Buffer.from(key.split(".")[1] ?? "", "base64").toString("utf8"),
      ) as { role?: string };
      return payload.role === "service_role"
        ? "legacy service_role JWT (correct)"
        : `legacy JWT role="${payload.role ?? "unknown"}" — cannot insert`;
    } catch {
      return "unparseable JWT";
    }
  }
  return "unrecognised format";
}

export async function GET() {
  const url = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(
    /\/$/,
    "",
  );
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

  // Actually write a blob. A token can be present, well-formed and still be
  // rejected — wrong store, revoked, or copied from BLOB_STORE_ID by mistake.
  const blob: Record<string, unknown> = {
    tokenPresent: !!process.env.BLOB_READ_WRITE_TOKEN,
  };
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const res = await put(`health/probe-${Date.now().toString(36)}.txt`, "ok", {
        access: "public",
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: "text/plain",
      });
      blob.canWrite = true;
      blob.host = new URL(res.url).host;
      await del(res.url).catch(() => {});
    } catch (err) {
      blob.canWrite = false;
      blob.error = err instanceof Error ? err.message : String(err);
    }
  }

  const checks: Record<string, unknown> = {
    blob,
    redis: {
      configured: !!(
        (process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL) &&
        (process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN)
      ),
    },
    openai: { configured: !!process.env.OPENAI_API_KEY },
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? null,
  };

  const supabase: Record<string, unknown> = {
    urlPresent: !!url,
    keyKind: supabaseKeyKind(key),
  };

  if (url && key) {
    const headers = { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" };
    try {
      const r = await fetch(`${url}/rest/v1/passes?select=id&limit=1`, { headers, cache: "no-store" });
      supabase.canRead = r.ok;
      if (!r.ok) supabase.readStatus = r.status;
    } catch {
      supabase.canRead = false;
    }

    // Write probe: insert a sentinel row, then remove it. This is the only way
    // to detect an RLS block, because reads and the SECURITY DEFINER serial
    // function both succeed with a key that cannot write.
    const probeId = `healthprobe${Date.now().toString(36)}`;
    try {
      const r = await fetch(`${url}/rest/v1/passes`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          id: probeId,
          serial: -Math.floor(Date.now() / 1000),
          format: "pass",
          image_url: "https://example.invalid/probe.png",
          og_url: "https://example.invalid/probe.png",
          created_at_ms: Date.now(),
        }),
      });
      supabase.canWrite = r.ok;
      if (!r.ok) {
        supabase.writeStatus = r.status;
        const body = (await r.json().catch(() => null)) as { code?: string; message?: string } | null;
        supabase.writeError = body?.code === "42501" ? "RLS blocked the insert" : body?.message;
      } else {
        await fetch(`${url}/rest/v1/passes?id=eq.${probeId}`, { method: "DELETE", headers });
      }
    } catch {
      supabase.canWrite = false;
    }
  }

  checks.supabase = supabase;

  const ready =
    blob.canWrite === true &&
    (supabase.canWrite === true || (checks.redis as { configured: boolean }).configured);

  return NextResponse.json({ ready, checks }, { status: ready ? 200 : 503 });
}
