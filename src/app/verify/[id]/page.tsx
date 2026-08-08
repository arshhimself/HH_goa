import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EVENT } from "@/lib/brand";
import { formatSerial } from "@/lib/render/types";
import { getPass } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function VerifyPage({ params }: { params: Promise<{ id: string }> }) {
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
        <span className="label">Pass verification</span>
        <span className="label ml-auto hidden md:block text-[#ff0080]">{EVENT.tagline}</span>
        <Link
          href="/scan"
          className="goa-scan-cta shrink-0 px-3 py-1.5 text-[11px] font-bold uppercase border bg-[#ff0080] text-white"
        >
          Scan another
        </Link>
      </header>

      <main className="flex-1 grid lg:grid-cols-[440px_1fr] min-h-0">
        <aside className="goa-panel p-6 sm:p-8 border-b lg:border-b-0 lg:border-r rule flex flex-col gap-7">
          <div>
            <span className="label text-[#fee101]">Valid HH Goa pass</span>
            <h1 className="font-cond font-black text-[54px] leading-[0.9] uppercase tracking-tight mt-3">
              {who}
            </h1>
            <p className="text-[21px] font-bold text-[#ff0080] tick pl-3 mt-4">{rec.title}</p>
          </div>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-t rule pt-6">
            <Row label="Pass no." value={`NO. ${formatSerial(rec.serial)}`} />
            <Row label="Format" value={rec.format === "pfp" ? "Avatar" : "Pass"} />
            {rec.stack && <Row label="Stack" value={rec.stack} />}
            {rec.role && <Row label="Role" value={rec.role} />}
            {rec.handle && <Row label="Handle" value={`@${rec.handle}`} />}
            <Row label="Issued" value={EVENT.dates} />
          </dl>

          <div className="mt-auto flex items-center gap-4 border-t rule pt-6">
            <Link
              href={`/f/${rec.id}`}
              className="goa-scan-cta px-4 py-2 text-[14px] font-bold tracking-tight bg-[#ff0080] text-white border border-[#ff0080]"
            >
              Open share page
            </Link>
            <Link href="/" className="label underline underline-offset-4 text-[#fee101]">
              Make yours
            </Link>
          </div>
        </aside>

        <section className="goa-stage goa-canvas-bay p-5 sm:p-10 flex items-center justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={rec.imageUrl}
            alt={`${who} — ${rec.title}, verified ${EVENT.name} ${EVENT.year}`}
            className="goa-artwork w-full max-w-[900px] h-auto border rule"
          />
        </section>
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
