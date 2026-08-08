import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EVENT } from "@/lib/brand";
import { formatSerial } from "@/lib/render/types";
import { getPass } from "@/lib/store";

export const dynamic = "force-dynamic";

/** The whole point of this route. X's crawler reads these tags and gets the
 *  PNG that was actually generated — the stored bytes, not a re-render and not
 *  a site-wide default. Squares are served via their 1600×900 board so the
 *  1.91:1 card crop cannot slice the wordmark off. */
export async function generateMetadata({
  params,
}: PageProps<"/f/[id]">): Promise<Metadata> {
  const { id } = await params;
  const rec = await getPass(id);
  if (!rec) return { title: `${EVENT.short} ${EVENT.year}` };

  const who = rec.name.trim() || "A builder";
  const title = `${who} — ${rec.title} · NO. ${formatSerial(rec.serial)}`;
  const description = `${EVENT.name} ${EVENT.year} · ${EVENT.dates}. Make your own pass in one tap.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "profile",
      images: [{ url: rec.ogUrl, width: 1600, height: 900, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [rec.ogUrl],
    },
  };
}

export default async function SharePage({ params }: PageProps<"/f/[id]">) {
  const { id } = await params;
  const rec = await getPass(id);
  if (!rec) notFound();

  const who = rec.name.trim() || "A builder";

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
        <span className="label">Builder pass</span>
        <span className="label ml-auto hidden md:block text-[#ff0080]">{EVENT.tagline}</span>
        <Link
          href="/scan"
          className="goa-scan-cta shrink-0 px-3 py-1.5 text-[11px] font-bold uppercase border bg-[#ff0080] text-white"
        >
          Scan QR
        </Link>
      </header>

      <main className="flex-1 grid lg:grid-cols-[1fr_420px] min-h-0">
        <section className="goa-stage goa-canvas-bay p-5 sm:p-10 flex items-center justify-center">
          {/* Deliberately a plain img: this is a fixed remote PNG already on a
              CDN, and next/image would only add a resize hop in front of it. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={rec.imageUrl}
            alt={`${who} — ${rec.title}, ${EVENT.name} ${EVENT.year}`}
            className="goa-artwork w-full max-w-[860px] h-auto border rule"
          />
        </section>

        <aside className="goa-panel p-6 sm:p-8 border-t lg:border-t-0 lg:border-l rule flex flex-col gap-7">
          <div>
            <span className="label text-[#fee101]">Issued to</span>
            <h1 className="font-cond font-black text-[46px] leading-[0.92] uppercase tracking-tight mt-2">
              {who}
            </h1>
            <p className="text-[19px] font-bold text-[#ff0080] tick pl-3 mt-3">{rec.title}</p>
          </div>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-t rule pt-6">
            <Row label="Pass no." value={`NO. ${formatSerial(rec.serial)}`} />
            <Row label="Arrives" value="Oct 28" />
            {rec.stack && <Row label="Stack" value={rec.stack} />}
            {rec.role && <Row label="Role" value={rec.role} />}
            {rec.handle && <Row label="Handle" value={`@${rec.handle}`} />}
          </dl>

          <div className="goa-verify-card border rule p-4">
            <span className="label text-[#fee101]">Verified</span>
            <p className="text-[14px] mt-2 leading-relaxed">
              This pass is on record as {`NO. ${formatSerial(rec.serial)}`}. Scan the QR printed
              on it, or{" "}
              <Link href={`/verify/${rec.id}`} className="underline underline-offset-4 text-[#fee101]">
                open the verification page
              </Link>
              .
            </p>
          </div>

          <div className="mt-auto pt-6 border-t rule">
            <Link
              href="/"
              className="group inline-flex items-baseline gap-3 font-cond font-black text-[34px] uppercase tracking-tight text-[#ff0080]"
            >
              Make yours
              <span className="text-[20px] transition-transform group-hover:translate-x-1">→</span>
            </Link>
            <p className="label mt-3">No login. Works on mobile. Takes about ten seconds.</p>
            <p className="label mt-1.5">
              {EVENT.dates} · {EVENT.place} · #{EVENT.hashtag}
            </p>
          </div>
        </aside>
      </main>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="label">{label}</dt>
      <dd className="text-[17px] font-semibold mt-1 break-words">{value}</dd>
    </div>
  );
}
