import { Header } from "@/components/header";
import { Tasbih } from "@/components/tasbih";
import { requireStudent } from "@/lib/auth";
import { BADGES, challengeDays, computeStats } from "@/lib/challenge";
import { getRecords, getSettings } from "@/lib/data";
import { currentDay } from "@/lib/times";

const requestTime = () => Date.now();

export default async function ProgressPage() {
  const { me } = await requireStudent();
  const [settings, records] = await Promise.all([getSettings(me.classId), getRecords(me.id)]);
  const today = currentDay(requestTime(), settings);
  const stats = computeStats(records, settings.startDate, today);
  const rows: [string, number | string][] = [
    ["സമയത്ത് നിസ്കരിച്ചത്", stats.counts.ontime],
    ["ഖളാ വീട്ടിയത്", stats.counts.qada],
    ["വിട്ടുപോയത്", stats.counts.missed],
    ["ഏറ്റവും നീണ്ട തുടർച്ച", `${stats.bestStreak} ദിവസം`],
    ["ആകെ പോയിന്റ്", stats.points],
  ];
  return (
    <>
      <Header title="എന്റെ 40 ദിവസം" />
      <div className="space-y-5 px-4">
        <Tasbih key={`${me.id}:${today}`} days={challengeDays(settings.startDate)} records={records} start={settings.startDate} today={today} kept={stats.keptDays} />
        <dl className="card divide-y divide-line py-1">
          {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5"><dt>{k}</dt><dd className="font-bold tabular-nums">{v}</dd></div>)}
        </dl>
        <section>
          <h2 className="mb-2 text-xl font-bold">തുടർച്ചയുടെ മെഡലുകൾ</h2>
          <ul className="grid grid-cols-3 gap-2">
            {BADGES.map((b) => {
              const got = stats.bestStreak >= b.days;
              return (
                <li key={b.days} className={`rounded-2xl border-2 px-2 py-3 text-center ${got ? "border-kasavu bg-kasavu-pale" : "border-dashed border-line text-soft"}`}>
                  <b className="block font-head text-3xl leading-none">{b.days}</b>
                  <span className="text-sm">{b.label}</span>
                  <span className="sr-only">{got ? " കിട്ടി" : " കിട്ടിയിട്ടില്ല"}</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-soft">തുടർച്ചയായി അത്രയും ദിവസം അഞ്ച് നേരവും പൂർത്തിയാക്കിയാൽ മെഡൽ കിട്ടും.</p>
        </section>
      </div>
    </>
  );
}
