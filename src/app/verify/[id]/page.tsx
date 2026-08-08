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
    <div className="min-h-dvh grain flex flex-col">
      <header className="flex items-baseline gap-5 px-6 sm:px-10 py-5 border-b rule">
        <Link href="/" className="font-cond font-black text-[22px] leading-none tracking-tight">
          {EVENT.short}
        </Link>
        <span className="label">Pass verification</span>
        <Link href="/scan" className="label ml-auto text-sunrise">
          Scan another
        </Link>
      </header>

      <main className="flex-1 grid lg:grid-cols-[440px_1fr]">
        <aside className="p-6 sm:p-10 border-b lg:border-b-0 lg:border-r rule flex flex-col gap-8">
          <div>
            <span className="label text-sunrise">Valid HH Goa pass</span>
            <h1 className="font-cond font-black text-[54px] leading-[0.9] uppercase tracking-tight mt-3">
              {who}
            </h1>
            <p className="text-[21px] font-bold text-sunrise tick pl-3 mt-4">{rec.title}</p>
          </div>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-t rule pt-6">
            <Row label="Pass no." value={`NO. ${formatSerial(rec.serial)}`} />
            <Row label="Format" value={rec.format === "pfp" ? "Avatar" : "Pass"} />
            {rec.stack && <Row label="Stack" value={rec.stack} />}
            {rec.role && <Row label="Role" value={rec.role} />}
            {rec.handle && <Row label="Handle" value={`@${rec.handle}`} />}
            <Row label="Theme" value={rec.theme} />
          </dl>

          <div className="mt-auto flex gap-4 border-t rule pt-6">
            <Link
              href={`/f/${rec.id}`}
              className="px-4 py-2 text-[14px] font-bold tracking-tight bg-sunrise text-ink"
            >
              Open share page
            </Link>
            <Link href="/scan" className="label self-center underline underline-offset-4">
              Scan
            </Link>
          </div>
        </aside>

        <section className="p-6 sm:p-10 flex items-center justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={rec.imageUrl}
            alt={`${who} — ${rec.title}, verified ${EVENT.name} ${EVENT.year}`}
            className="w-full max-w-[900px] h-auto border rule"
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
