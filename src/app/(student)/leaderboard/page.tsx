import { redirect } from "next/navigation";
import { Header } from "@/components/header";
import { requireStudent } from "@/lib/auth";
import { getClass } from "@/lib/data";

const TOP = 10;

export default async function LeaderboardPage() {
  const { me } = await requireStudent();
  const { rows, settings } = await getClass(me.classId);
  if (!settings.showLeaderboard) redirect("/");
  const scored = rows.filter((r) => r.stats.points > 0);
  // Only the leading places are shown, so no child is displayed at the bottom of a list.
  const top = scored.filter((r) => r.rank <= TOP).slice(0, 15);
  const mine = rows.find((r) => r.id === me.id);
  const outside = mine && !top.some((r) => r.id === me.id);
  return (
    <>
      <Header title="മുന്നിൽ നിൽക്കുന്നവർ" />
      <div className="space-y-3 px-4">
        {top.length === 0 && <p className="card py-8 text-center text-lg">ആദ്യത്തെ നിസ്കാരം അടയാളപ്പെടുത്തിയാൽ പേരുകൾ ഇവിടെ വരും.</p>}
        <ol className="space-y-2">
          {top.map((r) => (
            <li key={r.id} className={`flex items-center gap-3 rounded-2xl border-2 bg-white px-3 py-2.5 ${r.id === me.id ? "border-leaf" : "border-transparent"}`}>
              <span className={`grid size-11 shrink-0 place-items-center rounded-full font-head text-xl font-extrabold ${r.rank <= 3 ? "bg-kasavu text-ink" : "bg-mist"}`}>{r.rank}</span>
              <span className="min-w-0 flex-1"><b className="block leading-snug">{r.name}</b><span className="text-sm text-soft">{r.stats.keptDays} ദിവസം പൂർത്തിയാക്കി</span></span>
              <span className="text-right"><b className="block font-head text-xl leading-none tabular-nums">{r.stats.points}</b><span className="text-sm text-soft">പോയിന്റ്</span></span>
            </li>
          ))}
        </ol>
        {outside && <p className="card text-center">നിങ്ങൾക്ക് <b>{mine.stats.points}</b> പോയിന്റ് ഉണ്ട്. ഓരോ നിസ്കാരവും സമയത്ത് ആക്കിയാൽ മുന്നിലെത്താം.</p>}
        <p className="px-2 pt-2 text-center text-soft">സമ്മാനത്തേക്കാൾ വലുത് അല്ലാഹുവിന്റെ പ്രതിഫലമാണ്. സത്യം മാത്രം അടയാളപ്പെടുത്തൂ.</p>
      </div>
    </>
  );
}
