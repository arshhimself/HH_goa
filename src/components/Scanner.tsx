"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { EVENT } from "@/lib/brand";
import { formatSerial } from "@/lib/render/types";

type VerifyPass = {
  id: string;
  serial: number;
  imageUrl: string;
  name: string;
  title: string;
  role: string;
  stack: string;
  handle: string;
};

type BarcodeDetectorLike = {
  detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
};

type BarcodeDetectorCtor = new (options: { formats: string[] }) => BarcodeDetectorLike;

function extractPassId(raw: string) {
  const v = raw.trim();
  try {
    const u = new URL(v, window.location.origin);
    const m = u.pathname.match(/^\/(?:f|verify)\/([^/?#]+)/);
    if (m?.[1]) return m[1];
  } catch {
    // Raw ID path below.
  }
  return /^[a-z0-9]{8,24}$/i.test(v) ? v : null;
}

export default function Scanner() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const activeRef = useRef(false);

  const [manual, setManual] = useState("");
  const [status, setStatus] = useState("Camera scanner is idle.");
  const [pass, setPass] = useState<VerifyPass | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cameraOn, setCameraOn] = useState(false);

  const stop = useCallback(() => {
    activeRef.current = false;
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  }, []);

  const verify = useCallback(
    async (raw: string) => {
      const id = extractPassId(raw);
      if (!id) {
        setError("That QR does not look like an HH Goa pass.");
        return;
      }
      setError(null);
      setStatus("Checking pass");
      try {
        const res = await fetch(`/api/verify/${encodeURIComponent(id)}`, { cache: "no-store" });
        if (!res.ok) {
          setPass(null);
          setError("No stored pass found for this code.");
          setStatus("Not verified");
          return;
        }
        const data = await res.json();
        setPass(data.pass);
        setStatus("Verified");
        stop();
      } catch {
        setError("Could not check the pass right now.");
        setStatus("Scanner paused");
      }
    },
    [stop],
  );

  const start = useCallback(async () => {
    setError(null);
    setPass(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("Camera is not available here.");
      setError("Enter the pass link or code manually.");
      return;
    }

    // BarcodeDetector is Chromium-only. Safari has never shipped it, and every
    // iOS browser — Brave included — is WebKit underneath, so on a phone this
    // is almost always absent. Camera access must not depend on it: decode
    // falls back to jsQR over canvas frames instead.
    const Ctor = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
    let detector: BarcodeDetectorLike | null = null;
    if (Ctor) {
      try {
        detector = new Ctor({ formats: ["qr_code"] });
      } catch {
        detector = null;
      }
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      video.setAttribute("playsinline", "true");
      await video.play();
      setCameraOn(true);

      activeRef.current = true;
      setStatus("Point the camera at the pass QR.");

      const jsQR = detector ? null : (await import("jsqr")).default;
      const canvas = document.createElement("canvas");
      const cctx = canvas.getContext("2d", { willReadFrequently: true });
      let frame = 0;

      const tick = async () => {
        if (!activeRef.current || !videoRef.current) return;
        const v = videoRef.current;
        try {
          if (detector) {
            const codes = await detector.detect(v);
            const raw = codes[0]?.rawValue;
            if (raw) return void (await verify(raw));
          } else if (jsQR && cctx && v.videoWidth) {
            // Every third frame: decoding in JS is far heavier than the native
            // path and a phone does not need 60fps to read a static QR.
            if (frame++ % 3 === 0) {
              const w = Math.min(640, v.videoWidth);
              const h = Math.round((v.videoHeight / v.videoWidth) * w);
              canvas.width = w;
              canvas.height = h;
              cctx.drawImage(v, 0, 0, w, h);
              const hit = jsQR(cctx.getImageData(0, 0, w, h).data, w, h, {
                inversionAttempts: "dontInvert",
              });
              if (hit?.data) return void (await verify(hit.data));
            }
          }
        } catch {
          // Detection throws while the video is still warming up.
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch (err) {
      const name = (err as { name?: string })?.name;
      if (name === "NotAllowedError") {
        setStatus("Camera permission was denied.");
        setError("Allow camera access for this site, then tap Start camera again.");
      } else if (name === "NotFoundError") {
        setStatus("No camera found.");
        setError("Enter the pass link or code manually.");
      } else if (!window.isSecureContext) {
        setStatus("Camera needs HTTPS.");
        setError("Open the site over https and try again.");
      } else {
        setStatus("Camera could not start.");
        setError("Enter the pass link or code manually.");
      }
      stop();
    }
  }, [stop, verify]);

  useEffect(() => stop, [stop]);

  return (
    <div className="goa-shell min-h-dvh grain flex flex-col">
      <header className="goa-header shrink-0 h-16 flex items-center gap-4 px-4 sm:px-6 border-b rule">
        <Link href="/" aria-label="Back to generator" className="shrink-0">
          <Image
            src="/brand/hacker-goa-house.svg"
            alt={EVENT.short}
            width={155}
            height={135}
            priority
            className="goa-header-logo"
          />
        </Link>
        <span className="w-px h-4 bg-white/15" />
        <span className="label">QR scanner</span>
        <span className="label ml-auto hidden md:block text-[#ff0080]">{EVENT.tagline}</span>
        <Link href="/" className="goa-scan-cta px-3 py-1.5 text-[11px] font-bold uppercase border bg-[#ff0080] text-white">
          Make yours
        </Link>
      </header>

      <main className="flex-1 grid lg:grid-cols-[1fr_420px] min-h-0">
        <section className="goa-stage goa-canvas-bay p-5 sm:p-8 flex items-center justify-center min-h-[520px] lg:min-h-0">
          <div className="goa-scanner-frame w-full max-w-[720px] aspect-square border rule relative overflow-hidden">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`absolute inset-0 w-full h-full object-cover bg-[#031512] transition-opacity duration-300 ${cameraOn ? "opacity-100" : "opacity-0"}`}
            />
            <div className="absolute inset-0 goa-scanner-idle" />
            <div className="absolute inset-8 goa-scanner-reticle" />
            <div className="absolute left-4 right-4 bottom-4 flex items-center gap-2.5">
              <span className="relative block w-10 h-px bg-white/25 overflow-hidden">
                <span className="sweep absolute inset-y-0 left-0 w-3 bg-[#fee101]" />
              </span>
              <span className="label text-[#f7f0da]">{status}</span>
            </div>
          </div>
        </section>

        <aside className="goa-panel p-6 sm:p-8 border-t lg:border-t-0 lg:border-l rule flex flex-col gap-7">
          <div>
            <span className="label text-[#fee101]">Verify</span>
            <h1 className="font-cond font-black text-[48px] leading-[0.92] uppercase tracking-tight mt-3">
              Scan a pass
            </h1>
          </div>

          <div className="flex gap-3">
            <button
              onClick={start}
              className="goa-scan-cta px-4 py-2 text-[14px] font-bold tracking-tight bg-[#ff0080] text-white border border-[#ff0080]"
            >
              Start camera
            </button>
            <button onClick={stop} className="label border rule px-3 py-2 hover:border-white/40">
              Stop
            </button>
          </div>

          <form
            className="grid gap-3 border-t rule pt-6"
            onSubmit={(e) => {
              e.preventDefault();
              void verify(manual);
            }}
          >
            <label className="block">
              <span className="label">Manual code or link</span>
              <input
                className="field"
                value={manual}
                placeholder="Paste /f/... link"
                onChange={(e) => setManual(e.target.value)}
                autoComplete="off"
              />
            </label>
            <button className="label border rule px-3 py-2 justify-self-start hover:border-white/40">
              Check pass
            </button>
          </form>

          {error && <p className="label text-[#ff5a1f]">{error}</p>}

          {pass && (
            <div className="goa-verify-card border rule p-5 grid gap-5">
              <div>
                <span className="label text-[#fee101]">Valid pass</span>
                <h2 className="font-cond font-black text-[36px] leading-none uppercase tracking-tight mt-2">
                  {pass.name || "A builder"}
                </h2>
                <p className="text-[18px] font-bold text-[#ff0080] tick pl-3 mt-3">
                  {pass.title}
                </p>
              </div>
              <dl className="grid grid-cols-2 gap-4">
                <Row label="Pass no." value={`NO. ${formatSerial(pass.serial)}`} />
                {pass.stack && <Row label="Stack" value={pass.stack} />}
                {pass.role && <Row label="Role" value={pass.role} />}
                {pass.handle && <Row label="Handle" value={`@${pass.handle}`} />}
              </dl>
              <Link
                href={`/verify/${pass.id}`}
                className="label underline underline-offset-4 text-[#fee101]"
              >
                Open verification page
              </Link>
            </div>
          )}
        </aside>
      </main>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="label">{label}</dt>
      <dd className="text-[16px] font-semibold mt-1 break-words">{value}</dd>
    </div>
  );
}
