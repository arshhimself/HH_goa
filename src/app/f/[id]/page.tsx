import type { Metadata } from "next";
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
    <div className="min-h-dvh grain flex flex-col">
      <header className="flex items-baseline gap-5 px-6 sm:px-10 py-5 border-b rule">
        <span className="font-cond font-black text-[22px] leading-none tracking-tight">
          {EVENT.short}
        </span>
        <span className="label">Builder pass</span>
        <span className="label ml-auto text-sunrise hidden sm:block">{EVENT.tagline}</span>
        <Link
          href="/scan"
          className="shrink-0 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] bg-sunrise text-ink"
        >
          Scan QR
        </Link>
      </header>

      <main className="flex-1 grid lg:grid-cols-[1fr_380px]">
        <section className="p-6 sm:p-10 flex items-center justify-center">
          {/* Deliberately a plain img: this is a fixed remote PNG on a CDN,
              and next/image would only add a resize hop in front of it. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={rec.imageUrl}
            alt={`${who} — ${rec.title}, ${EVENT.name} ${EVENT.year}`}
            className="w-full max-w-[860px] h-auto border rule"
          />
        </section>

        <aside className="p-6 sm:p-10 border-t lg:border-t-0 lg:border-l rule flex flex-col gap-8">
          <div>
            <span className="label">Issued to</span>
            <h1 className="font-cond font-black text-[46px] leading-[0.95] uppercase tracking-tight mt-2">
              {who}
            </h1>
            <p className="text-[19px] font-bold text-sunrise tick pl-3 mt-3">{rec.title}</p>
          </div>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-t rule pt-6">
            <Row label="Pass no." value={`NO. ${formatSerial(rec.serial)}`} />
            <Row label="Arrives" value="Oct 28" />
            {rec.stack && <Row label="Stack" value={rec.stack} />}
            {rec.role && <Row label="Role" value={rec.role} />}
            {rec.handle && <Row label="Handle" value={`@${rec.handle}`} />}
          </dl>

          <div className="mt-auto pt-6 border-t rule">
            <Link
              href="/"
              className="group inline-flex items-baseline gap-3 font-cond font-black text-[34px] uppercase tracking-tight text-sunrise"
            >
              Make yours
              <span className="text-[20px] transition-transform group-hover:translate-x-1">→</span>
            </Link>
            <p className="label mt-3">
              No login. Works on mobile. Takes about ten seconds.
            </p>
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
