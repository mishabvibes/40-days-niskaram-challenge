import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/admin-ui";
import { requireAdmin } from "@/lib/auth";
import { TOTAL_DAYS, endDay } from "@/lib/challenge";
import { getClass } from "@/lib/data";
import { shortDate } from "@/lib/times";

export default async function CertificatePage({ params }: PageProps<"/admin/certificate/[id]">) {
  const { classId } = await requireAdmin();
  const { id } = await params;
  const { rows, settings } = await getClass(classId);
  const r = rows.find((x) => x.id === id);
  if (!r) notFound();
  const end = endDay(settings.startDate);
  return (
    <main className="mx-auto max-w-4xl p-4">
      <style>{"@page { size: A4 landscape; margin: 10mm; }"}</style>
      <div className="no-print mb-4 flex justify-between"><Link href={`/admin/students/${id}`} className="btn-plain">തിരികെ</Link><PrintButton /></div>
      <article className="border-4 border-forest bg-white p-2" style={{ printColorAdjust: "exact" }}>
        <div className="border-2 border-kasavu px-6 py-10 text-center">
          <Image src="/icon-192.png" alt="" width={88} height={88} className="mx-auto rounded-2xl" />
          <p className="mt-4 text-lg">{settings.className}</p>
          <h1 className="text-4xl font-extrabold text-forest">40 ദിവസം നിസ്കാര ചലഞ്ച്</h1>
          <p className="mt-8 text-lg">ഈ സാക്ഷ്യപത്രം</p>
          <p className="mx-auto mt-2 max-w-lg border-b-2 border-kasavu pb-2 font-head text-4xl font-extrabold">{r.name}</p>
          <p className="mx-auto mt-4 max-w-xl text-lg">{r.stats.keptDays === TOTAL_DAYS ? "40 ദിവസവും അഞ്ച് നേരത്തെ നിസ്കാരം മുടങ്ങാതെ പൂർത്തിയാക്കിയതിന് നൽകുന്നു." : `40-ൽ ${r.stats.keptDays} ദിവസം അഞ്ച് നേരത്തെ നിസ്കാരവും പൂർത്തിയാക്കിയതിന് നൽകുന്നു.`}</p>
          <p className="mt-4 text-soft">{shortDate(settings.startDate)} {settings.startDate.slice(0, 4)} – {shortDate(end)} {end.slice(0, 4)}</p>
          <p className="ml-auto mt-14 w-52 border-t border-ink pt-1">ഉസ്താദ്</p>
        </div>
      </article>
    </main>
  );
}
