# HH Goa 2026 — Frame Generator

Upload a photo, get a branded **Hacker House Goa 2026** graphic back in about a
second. No login, no signup gate, one pass from start to finish. Mobile-first.

Built for the HH Goa 2026 shortlisting task. Both formats are implemented:

- **Avatar** — `1500×1500`, designed to survive X's circular crop
- **Builder pass** — `1600×900`, lands full-width inline in a tweet

## Run

```bash
npm install
cp .env.example .env.local   # then fill it in
npm run dev
```

Open `http://localhost:3000`. The app runs with **no environment at all** —
upload, render and download all work. Only sharing needs configuration.

---

## The part that's easy to get wrong

> "If you share via link, make sure the link preview (OG image) actually shows
> the generated graphic, not a blank/default thumbnail."

A client-only canvas app cannot do this. X's crawler fetches static HTML and
never runs your JavaScript, so it sees whatever the server rendered — nothing.

The flow here is **reserve → render → publish**. `/api/reserve` claims an id and
an atomic serial *before* the card is drawn, so the number and QR on the artwork
are real rather than placeholders swapped in afterwards. `/api/publish` stores
the PNG, and `/f/{id}` emits per-id `og:image` / `twitter:image` tags pointing at
**the stored bytes** — not a re-render, not a site-wide default.

Square avatars are published alongside a second `1600×900` presentation board,
because a square served as `summary_large_image` gets centre-cropped to 1.91:1
and would have the wordmark sliced off.

## Handling real photos

The brief says not to assume users will crop first, so nothing here does.

- **Subject-aware framing** — native `FaceDetector` → MediaPipe BlazeFace →
  centred fallback. The card draws immediately on the fallback and refines when
  detection lands; nothing blocks on the model.
- **Anchor-aware zoom.** A landscape photo covering a square frame has *zero*
  vertical slack at zoom 1 — the cover clamp pins it to a single position and the
  detected face is ignored no matter how well it was found. `sizeForAnchor`
  solves the clamp bounds for the minimum drawn size that leaves enough slack to
  honour the anchor, so wide photos zoom just enough to lift the face into place.
- **HEIC** from iPhone, EXIF orientation, huge files, transparent PNGs.
- **Subject cutout** (MediaPipe Selfie Segmentation) lets the person overlap the
  frame rather than sit behind it. Lazy-loaded, optional, and every failure path
  returns null so the card is unaffected.
- **Quality warnings** for dark, tiny or faceless photos — advisory, never
  blocking.

## Speed

Rendering is 100% client-side canvas. The preview canvas **is** the export
canvas, so what's on screen is byte-identical to the download and there is no
second render path to drift. The network is touched only to reserve a serial and
to publish a share link.

Progress text appears only if the work outlives ~260ms — a fast device goes
straight from tap to finished card with no loader at all.

## What it ships

- Both export formats, live toggle
- Five dark-ground palettes; layout, photo treatment and detail-density controls
- Share pages at `/f/{id}` with real per-id OG images
- Verification pages at `/verify/{id}` and a QR scanner at `/scan`
- Prefilled X intent with a written caption and `#FrameInGoa`
- Download PNG, copy image, copy caption

## Stack

Next.js (App Router) · TypeScript · Tailwind v4 · canvas 2D · MediaPipe Tasks
Vision · Vercel Blob · Supabase (Upstash Redis fallback) for atomic serials.

Fonts are self-hosted rather than loaded through `next/font`, because `ctx.font`
cannot address the hashed family names that generates — a card exported with a
system fallback font is a bug users see.

## Environment

Required for share links:

```bash
BLOB_READ_WRITE_TOKEN=
NEXT_PUBLIC_SITE_URL=
```

Without `BLOB_READ_WRITE_TOKEN`, `/api/publish` returns 503 and the UI says so,
rather than handing back a dead link.

Recommended, for durable pass records, real verification and atomic serials:

```bash
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
```

Optional title upgrade — the app is fully functional without it:

```bash
OPENAI_API_KEY=
```

**Never expose `SUPABASE_SERVICE_ROLE_KEY` or `OPENAI_API_KEY` as
`NEXT_PUBLIC_*`.** That prefix inlines the value into the browser bundle, where
every visitor can read it. The Supabase *publishable/anon* key is a different
key and cannot write these tables unless you add RLS insert policies — the
service-role key is what the server routes expect.

## Supabase

Run `supabase/schema.sql` in the Supabase SQL editor. It creates:

- `passes`
- `pass_counters`
- `hhgoa_next_serial()`

Supabase is used from server routes only. If it is not configured the app falls
back to Upstash Redis, then to in-memory storage for local development.

## Layout

```
src/lib/image/     decode (HEIC/EXIF), face detection, crop maths, segmentation
src/lib/render/    canvas renderers, brand marks, illustrated motifs, primitives
src/lib/store.ts   atomic serial counter + pass records
src/app/f/[id]/    share page and its per-id OG metadata
```

Framing geometry lives in one place, `src/lib/render/layout.ts`. The UI computes
the opening crop and the renderers draw it; if those two disagree even slightly,
auto-framing puts the face somewhere the layout never asked for.

## Checks

```bash
npm run lint
npx tsc --noEmit
npx next build --webpack
```

`next build` defaults to Turbopack in this installed Next version. Turbopack has
intermittently panicked here while binding an internal CSS-processing port; the
webpack production build passes.

## Credits

Brand marks (`HACKER गोवा HOUSE`, the 2:47 studio mark) are the event's own,
taken from hhgoa.com. They ship as two-colour SVGs and are recoloured per theme
at runtime, so one file works on every background.

Sample photos are from Lorem Picsum (Unsplash licence).
