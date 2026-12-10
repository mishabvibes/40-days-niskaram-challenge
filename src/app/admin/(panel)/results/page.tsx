import { requireAdmin } from "@/lib/auth";
import Link from "next/link";
import { TOTAL_DAYS } from "@/lib/challenge";
import { getClass } from "@/lib/data";

export default async function ResultsPage() {
  const { classId } = await requireAdmin(); // layouts can be skipped by a crafted request, pages cannot
  const { rows } = await getClass(classId);
  const champions = rows.filter((r) => r.stats.keptDays === TOTAL_DAYS);
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <section className="rounded-2xl border-2 border-kasavu bg-kasavu-pale p-4">
        <h2 className="text-xl font-bold">40 ദിവസവും പൂർത്തിയാക്കിയ വിജയികൾ: {champions.length}</h2>
        <p>{champions.length ? champions.map((r) => r.name).join(", ") : "40 ദിവസവും അഞ്ച് നേരവും നിസ്കരിച്ചവരുടെ പേര് അവസാനം ഇവിടെ വരും."}</p>
      </section>
      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-bold">റാങ്ക് ലിസ്റ്റ്</h2><a href="/admin/export" className="btn-plain" download>Excel (CSV) ഡൗൺലോഡ്</a></div>
        <p className="text-sm text-soft">പോയിന്റ് അനുസരിച്ച്; തുല്യമെങ്കിൽ പൂർത്തിയായ ദിവസം നോക്കും.</p>
        <div className="mt-2 relative overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-soft">{["#", "പേര്", "പോയിന്റ്", "ദിവസം", "സമയത്ത്", "തുടർച്ച"].map((h, i) => <th key={h} className={`py-2 pr-3 font-semibold ${i > 1 ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-line">
                  <td className="py-2.5 pr-3 font-head text-lg font-bold">{r.rank}</td>
                  <td className="pr-3"><Link className="font-semibold underline decoration-line underline-offset-4" href={`/admin/students/${r.id}`}>{r.name}</Link></td>
                  <td className="pr-3 text-right font-bold tabular-nums">{r.stats.points}</td>
                  <td className="pr-3 text-right tabular-nums">{r.stats.keptDays}</td>
                  <td className="pr-3 text-right tabular-nums">{r.stats.onTimePct}%</td>
                  <td className="pr-3 text-right tabular-nums">{r.stats.bestStreak}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
