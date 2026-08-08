import Image from "next/image";
import Link from "next/link";
import { EVENT } from "@/lib/brand";

/** Reached by any dead /f/{id} or /verify/{id}. Without this Next serves its
 *  own unstyled 404, which is the worst possible landing for a link shared
 *  from a tweet. */
export default function NotFound() {
  return (
    <div className="goa-shell min-h-dvh grain flex flex-col">
      <header className="goa-header shrink-0 h-16 flex items-center gap-4 px-4 sm:px-6 border-b rule">
        <Link href="/" aria-label="HH Goa frame generator" className="shrink-0">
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
        <span className="label">Not found</span>
        <span className="label ml-auto hidden md:block text-[#ff0080]">{EVENT.tagline}</span>
      </header>

      <main className="goa-stage goa-canvas-bay flex-1 flex items-center justify-center p-6">
        <div className="max-w-[540px]">
          <span className="label text-[#fee101]">404</span>
          <h1 className="font-cond font-black text-[64px] sm:text-[84px] leading-[0.88] uppercase tracking-tight mt-3">
            No pass here
          </h1>
          <p className="text-[17px] mt-5 leading-relaxed">
            This link does not match any issued pass. It may have expired, or the code was
            mistyped.
          </p>

          <div className="flex flex-wrap items-center gap-4 mt-8">
            <Link
              href="/"
              className="goa-scan-cta px-4 py-2 text-[14px] font-bold tracking-tight bg-[#ff0080] text-white border border-[#ff0080]"
            >
              Make your own
            </Link>
            <Link href="/scan" className="label underline underline-offset-4 text-[#fee101]">
              Scan a pass QR
            </Link>
          </div>

          <p className="label mt-8">
            {EVENT.dates} · {EVENT.place} · #{EVENT.hashtag}
          </p>
        </div>
      </main>
    </div>
  );
}
