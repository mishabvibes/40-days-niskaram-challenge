import Link from "next/link";
import { notFound } from "next/navigation";
import { MarkTable, StudentEditor } from "@/components/admin-ui";
import { requireAdmin } from "@/lib/auth";
import { PRAYERS, TOTAL_DAYS, challengeDays } from "@/lib/challenge";
import { getClass } from "@/lib/data";
import { prayerWindows, shortDate } from "@/lib/times";

const requestTime = () => Date.now();

export default async function StudentPage({ params }: PageProps<"/admin/students/[id]">) {
  const { classId } = await requireAdmin(); // layouts can be skipped by a crafted request, pages cannot
  const { id } = await params;
  const { rows, settings, today } = await getClass(classId);
  const r = rows.find((x) => x.id === id);
  if (!r) notFound();
  const now = requestTime();
  const days = challengeDays(settings.startDate).filter((d) => d <= today).reverse();
  const open = Object.fromEntries(days.map((d) => { const w = prayerWindows(d, settings); return [d, PRAYERS.filter((p) => now >= w[p].start)]; }));
  const tiles: [string | number, string][] = [
    [r.stats.points, "പോയിന്റ്"], [r.stats.keptDays, "നല്ല ദിവസം"], [r.stats.streak, "തുടർച്ച"], [`${r.stats.onTimePct}%`, "സമയത്ത്"],
    [r.stats.counts.qada, "ഖളാ"], [r.stats.counts.missed, "വിട്ടത്"], [r.stats.counts.excused, "ഇളവ്"], [r.stats.unmarked, "അടയാളം ഇല്ല"],
  ];
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href="/admin/students" className="font-semibold text-leaf">← എല്ലാ കുട്ടികളും</Link>
      <h2 className="text-3xl font-extrabold">{r.name}</h2>
      <dl className="grid grid-cols-4 gap-2">{tiles.map(([v, l]) => <div key={l} className="card flex flex-col-reverse justify-end px-1 text-center"><dt className="text-xs text-soft">{l}</dt><dd className="font-head text-2xl font-extrabold">{v}</dd></div>)}</dl>
      <StudentEditor key={`${r.name}:${r.roll}`} id={r.id} name={r.name} roll={r.roll} hasPin={r.hasPin} />
      <section className="card">
        <h3 className="text-lg font-bold">ഓരോ ദിവസവും</h3>
        {days.length ? <MarkTable open={open} rows={days.map((d, i) => ({ id: d, student: r.id, day: d, label: `ദിവസം ${days.length - i}`, note: shortDate(d), records: { [d]: r.records[d] ?? {} } }))} /> : <p className="text-soft">ചലഞ്ച് തുടങ്ങിയിട്ടില്ല.</p>}
      </section>
      <Link href={`/admin/certificate/${r.id}`} className="btn-plain w-full">സർട്ടിഫിക്കറ്റ് ({r.stats.keptDays}/{TOTAL_DAYS} ദിവസം)</Link>
    </div>
  );
}
