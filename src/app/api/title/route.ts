import { NextResponse } from "next/server";

export const runtime = "nodejs";

/** Optional upgrade to the deterministic title. The client has already drawn a
 *  working title before this is called and ignores every failure here, so a
 *  missing key, a rate limit or an outage is invisible to the user. */
export async function POST(req: Request) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return NextResponse.json({ title: null }, { status: 200 });

  let body: { name?: string; stack?: string; role?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ title: null });
  }

  const name = String(body.name ?? "").slice(0, 60);
  const stack = String(body.stack ?? "").slice(0, 60);
  const role = String(body.role ?? "").slice(0, 40);
  if (!stack && !role) return NextResponse.json({ title: null });

  const ctl = AbortSignal.timeout(4000);

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      signal: ctl,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.9,
        max_tokens: 16,
        messages: [
          {
            role: "system",
            content:
              "You name builders at a hacker house. Reply with ONLY a title: two or three words, Title Case, no quotes, no punctuation, no emoji, under 26 characters. Dry and specific to their craft. Never flattering, never generic like 'Tech Wizard'.",
          },
          {
            role: "user",
            content: `Name: ${name || "unknown"}\nStack: ${stack || "unknown"}\nRole: ${role || "unknown"}`,
          },
        ],
      }),
    });

    if (!res.ok) return NextResponse.json({ title: null });
    const data = await res.json();
    const raw: unknown = data?.choices?.[0]?.message?.content;
    if (typeof raw !== "string") return NextResponse.json({ title: null });

    const title = raw.trim().replace(/^["'`]|["'`.]+$/g, "").slice(0, 28);
    // Anything malformed falls back rather than landing on the card.
    if (!title || title.split(/\s+/).length > 4) {
      return NextResponse.json({ title: null });
    }
    return NextResponse.json({ title });
  } catch {
    return NextResponse.json({ title: null });
  }
}
