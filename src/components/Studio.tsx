"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_RENDER_OPTIONS,
  DETAIL_DENSITIES,
  EVENT,
  PHOTO_TONES,
  THEMES,
  THEME_LIST,
  type DetailDensity,
  type PhotoTone,
  type ThemeId,
} from "@/lib/brand";
import { decodeImage, qualityWarning, type Decoded } from "@/lib/image/decode";
import { CENTRE_FOCUS, detectFocus, warmFaceModel, type Focus } from "@/lib/image/face";
import { framingFromFocus, MAX_ZOOM, MIN_ZOOM, nudge, type Framing } from "@/lib/image/crop";
import { canvasToBlob, FORMAT_META, renderTo, type Format } from "@/lib/render";
import { FACE_TARGET, PHOTO_ANCHOR, PHOTO_WINDOW } from "@/lib/render/layout";
import { preloadThemeMarks } from "@/lib/render/goa";
import { renderOgBoard } from "@/lib/render/og";
import { ensureFonts } from "@/lib/render/primitives";
import { deterministicTitle, rerollTitle } from "@/lib/titles";
import { buildCaption, buildShareText, xIntentUrl } from "@/lib/share";

type Published = { id: string; serial: number; imageUrl: string } | null;
type Tab = "photo" | "you" | "style";

const SAMPLES = [
  { src: "/samples/portrait.jpg", label: "Close-up" },
  { src: "/samples/landscape.jpg", label: "Wide" },
  { src: "/samples/offcentre.jpg", label: "Off-centre" },
];

/** Framing geometry is shared with the renderers — see lib/render/layout.ts.
 *  Duplicating it here is how the crop and the drawing drift apart. */
const openingFraming = (focus: Focus, img: Decoded, f: Format) =>
  framingFromFocus(focus, img, PHOTO_WINDOW[f], FACE_TARGET[f], PHOTO_ANCHOR[f]);

export default function Studio() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const publishInFlight = useRef<Promise<string | null> | null>(null);

  const [decoded, setDecoded] = useState<Decoded | null>(null);
  const [focus, setFocus] = useState<Focus>(CENTRE_FOCUS);
  const [framing, setFraming] = useState<Framing>({ fx: 0.5, fy: 0.42, zoom: 1 });

  const [format, setFormat] = useState<Format>("pass");
  const [themeId, setThemeId] = useState<ThemeId>("goa");
  const [tab, setTab] = useState<Tab>("photo");
  const [photoTone, setPhotoTone] = useState<PhotoTone>(DEFAULT_RENDER_OPTIONS.photoTone);
  const [detailDensity, setDetailDensity] = useState<DetailDensity>(
    DEFAULT_RENDER_OPTIONS.detailDensity,
  );

  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [stack, setStack] = useState("");
  const [handle, setHandle] = useState("");
  const [titleOverride, setTitleOverride] = useState<string | null>(null);
  const [rerolls, setRerolls] = useState(0);

  const [status, setStatus] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fontsReady, setFontsReady] = useState(false);
  // Bumped when the SVG brand marks finish decoding, so the card redraws with
  // the real lockup instead of the type fallback it used on the first frame.
  const [marksRev, setMarksRev] = useState(0);

  const [reserved, setReserved] = useState<{ id: string; serial: number | null } | null>(null);
  const [published, setPublished] = useState<Published>(null);
  const [publishing, setPublishing] = useState(false);
  const [copied, setCopied] = useState<"none" | "image" | "caption">("none");

  const theme = THEMES[themeId];
  const uiAccent = themeId === "mono" ? theme.accent2 : theme.accent;
  const renderOptions = useMemo(
    () => ({ frameStyle: "goa" as const, photoTone, detailDensity }),
    [photoTone, detailDensity],
  );

  const baseTitle = useMemo(
    () =>
      rerolls === 0
        ? deterministicTitle(name, stack, role)
        : rerollTitle(name, stack, role, rerolls),
    [name, stack, role, rerolls],
  );
  const title = titleOverride ?? baseTitle;

  const shareUrl = useMemo(() => {
    const id = published?.id ?? reserved?.id;
    if (!id || typeof window === "undefined") return null;
    return `${window.location.origin}/f/${id}`;
  }, [published?.id, reserved?.id]);

  const serial = published?.serial ?? reserved?.serial ?? null;

  // Fonts must be resident before the first draw, or the export silently ships
  // with a system fallback instead of the brand face.
  useEffect(() => {
    let live = true;
    ensureFonts().then(() => live && setFontsReady(true));
    warmFaceModel();
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    let live = true;
    preloadThemeMarks(theme).then(() => live && setMarksRev((r) => r + 1));
    return () => {
      live = false;
    };
  }, [theme]);

  // ---------------------------------------------------------------- rendering
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !fontsReady) return;
    // The renderers read brand marks from a synchronous cache, so nothing in
    // this closure references marksRev directly — it is in the dependency list
    // purely to force a redraw once those marks have decoded.
    void marksRev;
    renderTo(canvas, format, {
      photo: decoded?.bitmap ?? null,
      cutout: null,
      framing,
      theme,
      options: renderOptions,
      data: { name, role, stack, handle, title, serial, shareUrl },
    });
  }, [
    fontsReady, marksRev, format, decoded, framing, theme,
    renderOptions, name, role, stack, handle, title, serial, shareUrl,
  ]);

  useEffect(() => {
    const raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [draw]);

  /** A square and a portrait stub want different crops out of the same photo,
   *  so switching format re-derives the framing from the detected face. Done
   *  in the handler rather than an effect — the reframe is caused by the click,
   *  not by a state value drifting. */
  const changeFormat = useCallback(
    (f: Format) => {
      setFormat(f);
      if (decoded) setFraming(openingFraming(focus, decoded, f));
    },
    [decoded, focus],
  );

  // ------------------------------------------------------------------ intake
  const reserve = useCallback(async () => {
    if (reserved) return;
    try {
      const r = await fetch("/api/reserve", { method: "POST" });
      if (!r.ok) return;
      const d = await r.json();
      setReserved({ id: d.id, serial: d.serial });
    } catch {
      // No serial just means the card shows the house default.
    }
  }, [reserved]);

  const ingest = useCallback(
    async (file: File) => {
      setError(null);
      setWarning(null);
      setPublished(null);

      // Status only surfaces if the work outlives the delay. A fast device goes
      // straight from tap to card with no loader at all.
      let revealed = false;
      const reveal = setTimeout(() => {
        revealed = true;
        setStatus("Reading photo");
      }, 260);

      try {
        const d = await decodeImage(file);
        setDecoded(d);

        // Draw immediately on a centred crop, then refine. The card is on
        // screen before detection has started.
        setFocus(CENTRE_FOCUS);
        setFraming(openingFraming(CENTRE_FOCUS, d, format));
        void reserve();
        setTab("you");

        if (revealed) setStatus("Finding face");
        const f = await detectFocus(d.bitmap);
        setFocus(f);
        setFraming(openingFraming(f, d, format));
        setWarning(qualityWarning(d, f.found)?.text ?? null);

        clearTimeout(reveal);
        setStatus(null);
      } catch {
        clearTimeout(reveal);
        setStatus(null);
        setError("Could not read that image. Try a JPG, PNG or HEIC.");
      }
    },
    [format, reserve],
  );

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) void ingest(f);
    e.target.value = "";
  };

  const loadSample = async (src: string) => {
    try {
      const res = await fetch(src);
      const blob = await res.blob();
      await ingest(new File([blob], "sample.jpg", { type: blob.type || "image/jpeg" }));
    } catch {
      setError("Sample failed to load.");
    }
  };

  const [dragging, setDragging] = useState(false);

  // ------------------------------------------------------- drag / pinch nudge
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchStart = useRef<{ dist: number; zoom: number } | null>(null);

  const canvasScale = () => {
    const c = canvasRef.current;
    if (!c) return 1;
    const rect = c.getBoundingClientRect();
    return rect.width ? c.width / rect.width : 1;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (!decoded) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!decoded) return;
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const pts = [...pointers.current.values()];
    if (pts.length >= 2) {
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStart.current ??= { dist, zoom: framing.zoom };
      const next = Math.min(
        MAX_ZOOM,
        Math.max(MIN_ZOOM, (pinchStart.current.zoom * dist) / pinchStart.current.dist),
      );
      setFraming((f) => ({ ...f, zoom: next }));
      return;
    }

    // Pointer delta is in CSS pixels. canvasScale converts it to canvas pixels,
    // which is already the space PHOTO_WINDOW is authored in — both formats are
    // laid out at their export width, so no further conversion applies.
    const s = canvasScale();
    setFraming((f) =>
      nudge(f, (e.clientX - prev.x) * s, (e.clientY - prev.y) * s, decoded, PHOTO_WINDOW[format]),
    );
  };

  const endPointer = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchStart.current = null;
  };

  const onWheel = (e: React.WheelEvent) => {
    if (!decoded) return;
    setFraming((f) => ({
      ...f,
      zoom: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, f.zoom - e.deltaY * 0.0016)),
    }));
  };

  // --------------------------------------------------------------- AI upgrade
  useEffect(() => {
    if (!decoded || titleOverride || (!stack && !role)) return;
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await fetch("/api/title", {
          method: "POST",
          signal: ctl.signal,
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name, stack, role }),
        });
        const d = await r.json();
        if (d?.title) setTitleOverride(d.title);
      } catch {
        // Deterministic title stays. Nothing to tell the user.
      }
    }, 700);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [decoded, name, stack, role, titleOverride]);

  // ----------------------------------------------------------------- exports
  const fileName = () =>
    `hhgoa-2026-${format}-${(name.trim() || "builder")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}.png`;

  const download = async () => {
    const c = canvasRef.current;
    if (!c) return;
    const blob = await canvasToBlob(c);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName();
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);

    // The downloaded card has a QR printed on it pointing at /f/{id}, so the
    // record has to exist even if Share is never pressed — otherwise scanning
    // your own pass returns nothing.
    //
    // Fired after the file is already saved, and deliberately not awaited: the
    // download must stay instant, and publish() is idempotent (it returns early
    // once published), so pressing Download then Share uploads only once.
    void publish();
  };

  const copyImage = async () => {
    const c = canvasRef.current;
    if (!c) return;
    try {
      const blob = await canvasToBlob(c);
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      setCopied("image");
      setTimeout(() => setCopied("none"), 1800);
    } catch {
      setError("Clipboard blocked here — use Download instead.");
    }
  };

  const buildOgBlob = async (): Promise<Blob> => {
    const c = canvasRef.current!;
    const og = document.createElement("canvas");
    og.width = 1600;
    og.height = 900;
    const ctx = og.getContext("2d")!;
    if (format === "pass") {
      ctx.drawImage(c, 0, 0, 1600, 900); // already 16:9, preview is the graphic
    } else {
      renderOgBoard(ctx, 1600, 900, c, theme, { name, title, serial });
    }
    return canvasToBlob(og);
  };

  /** Single-flight. Download fires this in the background and Share awaits it,
   *  so without the in-flight guard tapping both would upload the same card
   *  twice and race two writes for one id. */
  const publish = async (): Promise<string | null> => {
    if (published) return shareUrl;
    if (publishInFlight.current) return publishInFlight.current;
    const run = publishOnce();
    publishInFlight.current = run;
    try {
      return await run;
    } finally {
      publishInFlight.current = null;
    }
  };

  const publishOnce = async (): Promise<string | null> => {
    const c = canvasRef.current;
    if (!c) return null;
    setPublishing(true);
    setError(null);
    try {
      const [image, og] = await Promise.all([canvasToBlob(c), buildOgBlob()]);
      const fd = new FormData();
      fd.set("image", image, "card.png");
      fd.set("og", og, "og.png");
      fd.set("format", format);
      if (reserved?.id) fd.set("id", reserved.id);
      if (reserved?.serial) fd.set("serial", String(reserved.serial));
      fd.set("name", name);
      fd.set("title", title);
      fd.set("role", role);
      fd.set("stack", stack);
      fd.set("handle", handle);
      fd.set("theme", themeId);
      fd.set("frameStyle", "goa");
      fd.set("photoTone", photoTone);
      fd.set("detailDensity", detailDensity);

      const r = await fetch("/api/publish", { method: "POST", body: fd });
      if (!r.ok) {
        setError(
          r.status === 503
            ? "Sharing needs blob storage configured. Download still works."
            : "Could not publish the link. Download still works.",
        );
        return null;
      }
      const d = await r.json();
      setPublished({ id: d.id, serial: d.serial, imageUrl: d.imageUrl });
      return `${window.location.origin}/f/${d.id}`;
    } catch {
      setError("Could not publish the link. Download still works.");
      return null;
    } finally {
      setPublishing(false);
    }
  };

  const shareToX = async () => {
    // The share URL is known from the reserved id, so nothing here waits on the
    // upload. publish() runs in the background to make that link resolve; it is
    // single-flight, so this never double-uploads alongside Download.
    const url = shareUrl;
    void publish();

    const site = window.location.origin;
    const text = buildShareText({ name, title, serial, url, site });
    const canvas = canvasRef.current;

    // Native share sheet is the only route that attaches real images. X's web
    // intent takes text and a url and nothing else — there is no media
    // parameter, and uploading media needs the API behind OAuth, which would
    // mean the login wall the brief rules out.
    if (canvas && typeof navigator.share === "function") {
      try {
        const [cardBlob, ogBlob] = await Promise.all([canvasToBlob(canvas), buildOgBlob()]);
        const stem = (name.trim() || "builder").toLowerCase().replace(/[^a-z0-9]+/g, "-");
        const files = [
          new File([cardBlob], `hhgoa-2026-${stem}.png`, { type: "image/png" }),
          new File([ogBlob], `hhgoa-2026-${stem}-card.png`, { type: "image/png" }),
        ];

        // Some targets accept one file but not several, so fall back rather
        // than lose the attachment entirely.
        const payload = navigator.canShare?.({ files })
          ? { files, text }
          : navigator.canShare?.({ files: [files[0]] })
            ? { files: [files[0]], text }
            : null;

        if (payload) {
          await navigator.share(payload);
          return;
        }
      } catch (err) {
        // AbortError means the user dismissed the sheet — do not then shove a
        // browser tab at them.
        if ((err as { name?: string })?.name === "AbortError") return;
      }
    }

    // Desktop fallback: put the card on the clipboard so it can be pasted
    // straight into the composer, then open the composer with the text ready.
    if (canvas) {
      try {
        const blob = await canvasToBlob(canvas);
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        setCopied("image");
        setTimeout(() => setCopied("none"), 2600);
      } catch {
        // Clipboard is blocked in some browsers; the link preview still carries
        // the graphic, so this is a bonus rather than a requirement.
      }
    }
    window.open(xIntentUrl(buildCaption({ name, title, serial, url, site })), "_blank");
  };

  const copyCaption = async () => {
    try {
      await navigator.clipboard.writeText(
        buildCaption({ name, title, serial, url: shareUrl, site: window.location.origin }),
      );
      setCopied("caption");
      setTimeout(() => setCopied("none"), 1800);
    } catch {
      setError("Clipboard blocked here.");
    }
  };

  const hasPhoto = !!decoded;
  const meta = FORMAT_META[format];
  const note = error ?? warning;
  const overlayStatus = !fontsReady
    ? "Warming type"
    : status ?? (publishing ? "Publishing pass" : null);

  return (
    <div
      className="goa-shell min-h-dvh lg:h-dvh flex flex-col lg:overflow-hidden"
      style={{ ["--accent" as string]: uiAccent }}
    >
      {/* --------------------------------------------------------- app header */}
      <header className="goa-header shrink-0 h-16 flex items-center gap-4 px-4 sm:px-6 border-b rule">
        <Image
          src="/brand/hacker-goa-house.svg"
          alt={EVENT.short}
          width={155}
          height={135}
          priority
          className="goa-header-logo"
        />
        <span className="w-px h-4 bg-white/15" />
        <span className="label">Frame generator</span>
        <span className="label ml-auto hidden md:block" style={{ color: uiAccent }}>
          {EVENT.tagline}
        </span>
        <a
          href="/scan"
          className="goa-scan-cta shrink-0 ml-auto md:ml-0 px-3 py-1.5 text-[11px] font-bold uppercase border transition-opacity hover:opacity-85"
          style={{ background: uiAccent, borderColor: uiAccent, color: themeId === "mono" ? "#10100e" : theme.onAccent }}
        >
          Scan QR
        </a>
      </header>

      <main className="flex-1 flex flex-col lg:flex-row-reverse lg:min-h-0">
        {/* ------------------------------------------------------------ stage */}
        <section className="goa-stage flex-1 min-h-[430px] sm:min-h-[560px] lg:min-h-0 min-w-0 flex flex-col overflow-hidden grain bg-ink-2">
          {/* format + theme live above the artwork, where the eye already is */}
          <div className="goa-toolbar shrink-0 h-13 flex items-center gap-3 px-4 sm:px-6 border-b rule">
            <div className="flex">
              {(["pass", "pfp"] as Format[]).map((f) => (
                <button
                  key={f}
                  onClick={() => changeFormat(f)}
                  className="label px-3 py-1.5 border transition-colors -ml-px first:ml-0"
                  style={{
                    borderColor: format === f ? uiAccent : "rgba(242,237,227,0.18)",
                    color: format === f ? uiAccent : undefined,
                    zIndex: format === f ? 1 : 0,
                  }}
                >
                  {f === "pass" ? "Pass" : "Avatar"}
                </button>
              ))}
            </div>

            <div className="flex gap-1.5 ml-auto">
              {THEME_LIST.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setThemeId(t.id)}
                  aria-label={t.name}
                  title={t.name}
                  className="w-6 h-6 border transition-transform"
                  style={{
                    background: t.accent,
                    borderColor: themeId === t.id ? uiAccent : "transparent",
                    outline: themeId === t.id ? "1px solid rgba(242,237,227,0.55)" : "none",
                    outlineOffset: "2px",
                  }}
                />
              ))}
            </div>
          </div>

          {/* canvas box — sized to whatever is left, never forces a scrollbar */}
          {/* Flex, not grid: `place-items-center` sizes the implicit row to
              content, so the canvas's 1500px intrinsic height becomes the
              percentage basis and max-height:100% constrains nothing. */}
          <div className="goa-canvas-bay flex-1 min-h-0 min-w-0 relative flex items-center justify-center overflow-hidden p-4 sm:p-7">
            <canvas
              ref={canvasRef}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endPointer}
              onPointerCancel={endPointer}
                onWheel={onWheel}
              className="goa-artwork block select-none touch-none border rule"
              style={{
                maxWidth: "100%",
                maxHeight: "100%",
                width: "auto",
                height: "auto",
                cursor: hasPhoto ? "grab" : "default",
              }}
            />

            {!hasPhoto && (
              <p className="label absolute left-4 bottom-4 pointer-events-none">
                Your card renders here
              </p>
            )}

            {overlayStatus && (
              <div className="goa-loader absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
                <div className="goa-loader-card">
                  <span className="goa-loader-mark">{EVENT.short}</span>
                  <span className="goa-loader-bars" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span className="label">{overlayStatus}…</span>
                </div>
              </div>
            )}

            {/* Proof the avatar survives X's circular crop, at true size. */}
            {hasPhoto && format === "pfp" && (
              <div className="absolute right-4 bottom-4 flex items-center gap-2.5">
                <AvatarProof
                  canvasRef={canvasRef}
                  deps={[framing, theme, serial, renderOptions]}
                />
                <span className="label">48px on X</span>
              </div>
            )}
          </div>

          {/* actions */}
          <div className="goa-actions shrink-0 border-t rule px-4 sm:px-6 py-3 flex items-center gap-5 overflow-x-auto">
            {hasPhoto ? (
              <>
                {/* Solid, not a text link: this is the one action the brief
                    says must work, so it should be impossible to miss. */}
                <button
                  onClick={download}
                  className="shrink-0 whitespace-nowrap px-4 py-2 text-[14px] font-bold transition-opacity hover:opacity-85"
                  style={{
                    background: uiAccent,
                    color: themeId === "mono" ? "#10100e" : theme.onAccent,
                  }}
                >
                  Download PNG
                </button>
                <Action onClick={shareToX} accent={uiAccent}>
                  {publishing ? "Publishing…" : "Share to X"}
                </Action>
                <Action onClick={copyImage} accent={uiAccent}>
                  {copied === "image" ? "Copied" : "Copy image"}
                </Action>
                <Action onClick={copyCaption} accent={uiAccent}>
                  {copied === "caption" ? "Copied" : "Copy caption"}
                </Action>
                <span
                  className="label ml-auto shrink-0 whitespace-nowrap"
                  style={{ color: error ? "#ff6b5a" : undefined }}
                >
                  {note ?? meta.note}
                </span>
              </>
            ) : (
              <span className="label">Add a photo to unlock export</span>
            )}
          </div>
        </section>

        {/* ------------------------------------------------------------- dock */}
        <aside className="goa-panel shrink-0 lg:w-[352px] xl:w-[384px] flex flex-col border-t lg:border-t-0 lg:border-r rule lg:min-h-0">
          {/* tabs keep the dock to one screen on a phone */}
          <div className="lg:hidden shrink-0 flex border-b rule">
            {(["photo", "you", "style"] as Tab[]).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className="label flex-1 py-2.5 border-b-2 transition-colors"
                style={{
                  borderColor: tab === t ? uiAccent : "transparent",
                  color: tab === t ? uiAccent : undefined,
                }}
              >
                {t === "photo" ? "01 Photo" : t === "you" ? "02 You" : "03 Style"}
              </button>
            ))}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-5 flex flex-col gap-7">
            <div className={tab === "photo" ? "block" : "hidden lg:block"}>
              <SectionTitle n="01" title="Photo" />
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) void ingest(f);
                }}
                onClick={() => fileRef.current?.click()}
                className="goa-upload cursor-pointer border border-dashed px-4 py-5 transition-colors"
                style={{
                  borderColor: dragging ? uiAccent : "rgba(242,237,227,0.22)",
                  background: dragging ? "rgba(242,237,227,0.03)" : undefined,
                }}
              >
                <p className="font-semibold text-[15px]">
                  {hasPhoto ? "Replace photo" : "Drop a photo or tap to choose"}
                </p>
                <p className="label mt-1">JPG · PNG · HEIC · WEBP — never leaves your device</p>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*,.heic,.heif"
                onChange={onPick}
                className="hidden"
              />

              <div className="flex items-center gap-2.5 mt-3">
                <span className="label shrink-0">Or try</span>
                {SAMPLES.map((s) => (
                  <button
                    key={s.src}
                    onClick={() => loadSample(s.src)}
                    className="label border rule px-2 py-1 hover:border-white/40 transition-colors"
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              {hasPhoto && (
                <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="label">
                    {focus.found ? `Face found · ${focus.source}` : "No face · centred"}
                  </span>
                  <span className="label">Drag · pinch to zoom</span>
                </div>
              )}
            </div>

            <div className={tab === "you" ? "block" : "hidden lg:block"}>
              <SectionTitle n="02" title="You" />
              <div className="grid gap-4">
                <Field label="Name" value={name} onChange={setName} placeholder="Your name" />
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Stack" value={stack} onChange={setStack} placeholder="Solidity" />
                  <Field label="Role" value={role} onChange={setRole} placeholder="Founder" />
                </div>
                <Field label="X handle" value={handle} onChange={setHandle} placeholder="yourhandle" />

                <div>
                  <span className="label">Builder title</span>
                  <div className="flex items-center gap-3 mt-1.5">
                    <span
                      className="text-[18px] font-bold tick pl-3 truncate"
                      style={{ color: uiAccent }}
                    >
                      {title}
                    </span>
                    <button
                      onClick={() => {
                        setTitleOverride(null);
                        setRerolls((r) => r + 1);
                      }}
                      className="label border rule px-2 py-1 ml-auto shrink-0 hover:border-white/40 transition-colors"
                    >
                      Reroll
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className={tab === "style" ? "block" : "hidden lg:block"}>
              <SectionTitle n="03" title="Style" />
              <div className="grid gap-5">
                <OptionGroup
                  label="Photo"
                  accent={uiAccent}
                  value={photoTone}
                  options={PHOTO_TONES}
                  onChange={(v) => setPhotoTone(v as PhotoTone)}
                />
                <OptionGroup
                  label="Detail"
                  accent={uiAccent}
                  value={detailDensity}
                  options={DETAIL_DENSITIES}
                  onChange={(v) => setDetailDensity(v as DetailDensity)}
                />
                <div>
                  <span className="label">Palette</span>
                  <div className="grid grid-cols-3 gap-2 mt-2">
                    {THEME_LIST.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => setThemeId(t.id)}
                        className="border rule p-2 text-left hover:border-white/40 transition-colors"
                        style={{
                          borderColor: themeId === t.id ? uiAccent : undefined,
                        }}
                      >
                        <span className="flex gap-1.5">
                          <span className="w-5 h-5 border border-white/20" style={{ background: t.bg }} />
                          <span className="w-5 h-5 border border-white/20" style={{ background: t.accent }} />
                          <span className="w-5 h-5 border border-white/20" style={{ background: t.accent2 }} />
                        </span>
                        <span className="label block mt-2">{t.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="shrink-0 px-4 sm:px-6 py-2.5 border-t rule flex items-center gap-3">
            <span className="label">No login · mobile · real PNG</span>
            {published && shareUrl && (
              <a
                href={shareUrl}
                target="_blank"
                rel="noreferrer"
                className="label ml-auto underline underline-offset-4 truncate"
                style={{ color: uiAccent }}
              >
                {shareUrl.replace(/^https?:\/\//, "")}
              </a>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}

/** Live 48px circular crop of the main canvas — the size X actually shows. */
function AvatarProof({
  canvasRef,
  deps,
}: {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  deps: unknown[];
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const src = canvasRef.current;
    const dst = ref.current;
    if (!src || !dst) return;
    const d = 48 * (window.devicePixelRatio || 1);
    dst.width = d;
    dst.height = d;
    const ctx = dst.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, d, d);
    ctx.save();
    ctx.beginPath();
    ctx.arc(d / 2, d / 2, d / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(src, 0, 0, d, d);
    ctx.restore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return <canvas ref={ref} className="w-12 h-12 rounded-full" />;
}

function SectionTitle({ n, title }: { n: string; title: string }) {
  return (
    <div className="flex items-baseline gap-2.5 mb-4">
      <span className="label">{n}</span>
      <h2 className="font-cond font-black text-[22px] leading-none uppercase">
        {title}
      </h2>
      <span className="flex-1 border-b rule translate-y-[-3px]" />
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input
        className="field"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="off"
        spellCheck={false}
      />
    </label>
  );
}

function OptionGroup({
  label,
  value,
  options,
  accent,
  onChange,
}: {
  label: string;
  value: string;
  options: { id: string; label: string }[];
  accent: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <span className="label">{label}</span>
      <div className="grid grid-cols-3 gap-2 mt-2">
        {options.map((o) => {
          const active = value === o.id;
          return (
            <button
              key={o.id}
              onClick={() => onChange(o.id)}
              className="label min-h-12 border rule px-2 py-2 hover:border-white/40 transition-colors"
              style={{
                borderColor: active ? accent : undefined,
                color: active ? accent : undefined,
                background: active ? "rgba(242,237,227,0.045)" : undefined,
              }}
            >
              <span className="mb-1 flex h-2 items-center justify-center gap-1">
                <span
                  className="block h-1 w-3"
                  style={{ background: active ? accent : "rgba(242,237,227,0.32)" }}
                />
                {o.id !== "clean" && (
                  <span
                    className="block h-1 w-3"
                    style={{ background: active ? accent : "rgba(242,237,227,0.22)" }}
                  />
                )}
                {(o.id === "max" || o.id === "signal" || o.id === "punch") && (
                  <span
                    className="block h-1 w-3"
                    style={{ background: active ? accent : "rgba(242,237,227,0.16)" }}
                  />
                )}
              </span>
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Action({
  children,
  onClick,
  accent,
  primary,
}: {
  children: React.ReactNode;
  onClick: () => void;
  accent: string;
  primary?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className="group relative text-[14px] font-semibold pb-1 shrink-0 whitespace-nowrap"
      style={{ color: primary ? accent : undefined }}
    >
      {children}
      <span
        className="absolute left-0 bottom-0 h-px w-full origin-left transition-transform duration-200 group-hover:scale-x-100"
        style={{ background: accent, transform: primary ? "scaleX(1)" : "scaleX(0)" }}
      />
    </button>
  );
}
