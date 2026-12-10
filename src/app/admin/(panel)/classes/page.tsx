import { openClass } from "@/app/actions/admin";
import { AddClass, ResetTeacher } from "@/components/classes";
import { requireAdmin } from "@/lib/auth";
import { TOTAL_DAYS } from "@/lib/challenge";
import { getClass } from "@/lib/data";
import { db } from "@/lib/db";
import { summarize } from "@/lib/summary";
import { PLACES, istDay, prayerWindows, shortDate } from "@/lib/times";

const requestTime = () => Date.now();
const names = (rows: { name: string }[]) => rows.map((r) => r.name).join(", ");

/** Every class the teacher may open: all of them for the super admin. */
export default async function ClassesPage() {
  const admin = await requireAdmin(); // layouts can be skipped by a crafted request, pages cannot
  const now = requestTime();
  const [list, teachers] = await Promise.all([
    Promise.all(admin.classes.map(async (c) => {
      const { rows, settings, today } = await getClass(c.id);
      return { ...c, start: settings.startDate, code: settings.classCode, s: summarize(rows, settings.startDate, today, prayerWindows(today, settings), now) };
    })),
    admin.isSuper
      ? db()<{ id: string; name: string; username: string; isSuper: boolean }[]>`
          select id, name, username, is_super as "isSuper" from teachers order by is_super desc, name`
      : [],
  ]);
  const students = list.reduce((n, c) => n + c.s.total, 0);
  const pending = list.reduce((n, c) => n + c.s.pending.length, 0);
  const joined = list.reduce((n, c) => n + c.s.joined, 0);
  const tiles: [string | number, string][] = [[list.length, "ക്ലാസുകൾ"], [`${joined}/${students}`, "ആപ്പിൽ കയറിയവർ"], [pending, "റിപ്പോർട്ട് ബാക്കി"]];
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h2 className="text-2xl font-bold">എല്ലാ ക്ലാസും</h2>
      <dl className="grid grid-cols-3 gap-2">
        {tiles.map(([v, l]) => <div key={l} className="card flex flex-col-reverse justify-end"><dt className="text-sm text-soft">{l}</dt><dd className="font-head text-2xl font-extrabold sm:text-3xl">{v}</dd></div>)}
      </dl>
      <ul className="space-y-3">
        {list.map(({ id, name, teacher, code, start, s }) => (
          <li key={id} className="card space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-xl font-bold">{name}</h3>
                <p className="text-sm text-soft">{teacher}, കോഡ് <span className="tabular-nums">{code}</span></p>
                <p className="text-sm text-soft">{s.dayNumber < 1 ? `${shortDate(start)}-ന് തുടങ്ങും` : s.dayNumber > TOTAL_DAYS ? "ചലഞ്ച് കഴിഞ്ഞു" : `ദിവസം ${s.dayNumber} / ${TOTAL_DAYS}`}</p>
              </div>
              <form action={openClass.bind(null, id)}><button className="btn-plain shrink-0">തുറക്കൂ</button></form>
            </div>
            {s.reportedPct !== null && (
              <div>
                <div className="flex justify-between text-sm"><span>ഇന്നത്തെ റിപ്പോർട്ട്</span><b className="tabular-nums">{s.reportedPct}%</b></div>
                <div className="mt-1 h-3 rounded bg-mist"><div className="h-3 rounded bg-leaf" style={{ width: `${s.reportedPct}%` }} /></div>
              </div>
            )}
            <p className="text-sm">{s.total ? `${s.joined}/${s.total} കുട്ടികൾ കയറി, ${s.push} പേർക്ക് അറിയിപ്പ് ഓൺ.` : "കുട്ടികളുടെ പേര് ചേർത്തിട്ടില്ല."}{s.keptPct !== null && ` ഇതുവരെ ${s.keptPct}% നിസ്കാരം പൂർത്തിയായി.`}</p>
            {s.silent.length > 0 && <p className="rounded-xl bg-kasavu-pale px-3 py-2 text-sm"><b>2 ദിവസമായി റിപ്പോർട്ട് ഇല്ല:</b> {names(s.silent)}</p>}
            {s.pending.length > 0 && <details className="text-sm"><summary className="min-h-11 cursor-pointer py-2 font-semibold">ഇന്ന് റിപ്പോർട്ട് ബാക്കി: {s.pending.length}</summary><p>{names(s.pending)}</p></details>}
          </li>
        ))}
      </ul>
      {admin.isSuper && (
        <>
          <AddClass teachers={teachers.map(({ id, name, username }) => ({ id, name, username }))} places={PLACES.map((p) => p.name)} today={istDay(now)} />
          {teachers.some((t) => !t.isSuper) && (
            <section className="card">
              <h2 className="text-lg font-bold">ഉസ്താദുമാർ</h2>
              <ul className="divide-y divide-line">{teachers.filter((t) => !t.isSuper).map((t) => <ResetTeacher key={t.id} id={t.id} name={t.name} username={t.username} />)}</ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
