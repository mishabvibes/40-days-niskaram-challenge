import Link from "next/link";
import { MarkTable, ShareText } from "@/components/admin-ui";
import { requireAdmin } from "@/lib/auth";
import { STATUS_BG, StatusDot } from "@/components/icons";
import { PRAYERS, PRAYER_ML, STATUSES, STATUS_ML, TOTAL_DAYS, addDays, challengeDays, dayNumber, endDay, isDay, keptCount, type Prayer } from "@/lib/challenge";
import { getClass } from "@/lib/data";
import { prayerWindows, shortDate } from "@/lib/times";

const requestTime = () => Date.now();
// One green, light to dark: prayers kept that day, 0 to 5
const HEAT = ["#ffffff", "#d3eadd", "#a6d5bc", "#6fbb97", "#379a70", "#0b6b48"];

export default async function AdminHome({ searchParams }: PageProps<"/admin">) {
  const { classId } = await requireAdmin(); // layouts can be skipped by a crafted request, pages cannot
  const { rows, settings, today } = await getClass(classId);
  const now = requestTime();
  const { day: asked } = await searchParams;
  const start = settings.startDate;
  const n = dayNumber(start, today);
  const lastDay = today > endDay(start) ? endDay(start) : today;

  if (!rows.length) {
    return <section className="card mx-auto max-w-xl py-8 text-center"><h2 className="text-2xl font-bold">ആദ്യം കുട്ടികളുടെ പേര് ചേർക്കൂ</h2><p className="mt-2">എല്ലാവരുടെയും ലിസ്റ്റ് ഒരുമിച്ച് പേസ്റ്റ് ചെയ്യാം.</p><Link href="/admin/students" className="btn-main mt-4">പേരുകൾ ചേർക്കൂ</Link></section>;
  }
  const joined = rows.filter((r) => r.hasPin).length;
  const push = rows.filter((r) => r.hasPush).length;
  const roster = [...rows].sort((a, b) => a.roll - b.roll);

  if (n < 1) {
    const waiting = roster.filter((r) => !r.hasPin);
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <section className="card py-6 text-center">
          <p className="text-lg">{shortDate(start)} സുബ്ഹിക്ക് ചലഞ്ച് തുടങ്ങും</p>
          <p className="mt-3 font-head text-5xl font-extrabold text-leaf">{joined}<span className="text-2xl text-soft"> / {rows.length}</span></p>
          <p>കുട്ടികൾ ആപ്പിൽ കയറി. {push} പേർ അറിയിപ്പ് ഓൺ ആക്കി.</p>
        </section>
        {waiting.length > 0 && <section className="card"><h2 className="text-lg font-bold">ഇനി കയറാനുള്ളവർ</h2><p className="mt-1">{waiting.map((r) => r.name).join(", ")}</p></section>}
      </div>
    );
  }

  const day = isDay(asked) && asked >= start && asked <= lastDay ? asked : lastDay;
  const w = prayerWindows(day, settings);
  const started = PRAYERS.filter((p) => now >= w[p].start);
  const marks = (p: Prayer) => rows.map((r) => r.records[day]?.[p]);
  const full = rows.filter((r) => keptCount(r.records[day]) === 5).length;
  const pending = roster.filter((r) => started.some((p) => !r.records[day]?.[p]));
  const onTime = started.reduce((s, p) => s + marks(p).filter((m) => m === "ontime" || m === "excused").length, 0);
  const onTimePct = started.length ? Math.round((onTime / (started.length * rows.length)) * 100) : 0;

  // Silent for the last two full days: worth a kind word from the teacher
  const silent = n >= 3 && today <= endDay(start)
    ? roster.filter((r) => [1, 2].every((i) => !Object.keys(r.records[addDays(today, -i)] ?? {}).length)) : [];

  const days = challengeDays(start);
  const trend = days.map((d) => d > lastDay ? null : Math.round((rows.reduce((s, r) => s + keptCount(r.records[d]), 0) / (rows.length * 5)) * 100));
  const num = dayNumber(start, day);
  const report = [
    `🕌 *40 ദിവസം നിസ്കാര ചലഞ്ച്: ദിവസം ${num}*`, "",
    ...started.map((p) => `${PRAYER_ML[p]}: ${marks(p).filter((m) => m && m !== "missed").length}/${rows.length}`), "",
    `✅ അഞ്ച് നേരവും പൂർത്തിയാക്കിയവർ: ${full}/${rows.length}`,
    "അല്ലാഹു നമ്മുടെ ഇബാദത്തുകൾ സ്വീകരിക്കട്ടെ. ആമീൻ 🤲",
  ].join("\n");
  const remind = [`📋 ദിവസം ${num}: റിപ്പോർട്ട് ബാക്കിയുള്ളവർ`, "", ...pending.map((r, i) => `${i + 1}. ${r.name}`), "", "ദയവായി ആപ്പിൽ അടയാളപ്പെടുത്തൂ 💚"].join("\n");

  const tiles: [string, string][] = [
    [`${full}/${rows.length}`, "അഞ്ചും പൂർത്തിയാക്കി"], [`${onTimePct}%`, "സമയത്ത് നിസ്കരിച്ചു"],
    [String(pending.length), "റിപ്പോർട്ട് ബാക്കി"], [`${push}/${rows.length}`, "അറിയിപ്പ് ഓൺ"],
  ];
  const go = (d: string) => `/admin?day=${d}`;
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        {day > start ? <Link className="btn-plain" href={go(addDays(day, -1))}>മുമ്പത്തെ</Link> : <span className="w-24" />}
        <h2 className="text-center text-2xl font-bold">ദിവസം {num}<span className="block text-base font-normal text-soft">{shortDate(day)}{day === today ? ", ഇന്ന്" : ""}</span></h2>
        {day < lastDay ? <Link className="btn-plain" href={go(addDays(day, 1))}>അടുത്ത</Link> : <span className="w-24" />}
      </div>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {tiles.map(([v, l]) => <div key={l} className="card flex flex-col-reverse"><dt className="text-sm text-soft">{l}</dt><dd className="font-head text-3xl font-extrabold">{v}</dd></div>)}
      </dl>
      {silent.length > 0 && <section className="rounded-2xl border-2 border-kasavu bg-kasavu-pale p-4"><h3 className="text-lg font-bold">2 ദിവസമായി റിപ്പോർട്ട് ഇല്ല</h3><p>{silent.map((r, i) => <span key={r.id}>{i > 0 && ", "}<Link className="underline underline-offset-4" href={`/admin/students/${r.id}`}>{r.name}</Link></span>)}</p></section>}

      <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
        <section className="card order-2 lg:order-1">
          <h3 className="text-lg font-bold">ഓരോ കുട്ടിയും</h3>
          <p className="text-sm text-soft">വൃത്തത്തിൽ തൊട്ടാൽ തിരുത്താം.</p>
          <MarkTable open={{ [day]: started }} rows={roster.map((r) => ({ id: r.id, student: r.id, day, label: r.name, href: `/admin/students/${r.id}`, records: { [day]: r.records[day] ?? {} } }))} />
        </section>
        <div className="order-1 space-y-5 lg:order-2">
          <section className="card">
            <h3 className="text-lg font-bold">ഓരോ നിസ്കാരവും</h3>
            <ul className="mb-3 mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">{STATUSES.map((s) => <li key={s} className="flex items-center gap-1.5"><StatusDot status={s} className="size-4" />{STATUS_ML[s].short}</li>)}</ul>
            <ul className="space-y-3">
              {PRAYERS.map((p) => {
                const m = marks(p), done = m.filter(Boolean).length;
                return (
                  <li key={p}>
                    <div className="flex justify-between"><span className="font-semibold">{PRAYER_ML[p]}</span><span className="text-sm text-soft">{started.includes(p) ? `${done}/${rows.length} റിപ്പോർട്ട്` : "ആയിട്ടില്ല"}</span></div>
                    <div className="mt-1 flex h-5 gap-0.5 rounded bg-mist">
                      {STATUSES.map((s) => {
                        const c = m.filter((x) => x === s).length;
                        return c > 0 && <span key={s} title={`${PRAYER_ML[p]}, ${STATUS_ML[s].label}: ${c}`} style={{ width: `${(c / rows.length) * 100}%` }} className={`grid place-items-center rounded-sm text-xs font-bold ${STATUS_BG[s]}`}>{c}</span>;
                      })}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
          <section className="card space-y-2">
            <h3 className="text-lg font-bold">WhatsApp ഗ്രൂപ്പിലേക്ക്</h3>
            <div className="flex flex-col gap-2"><ShareText text={report} label="ക്ലാസിന്റെ റിപ്പോർട്ട് അയക്കൂ" />{pending.length > 0 && <ShareText text={remind} label={`ബാക്കിയുള്ള ${pending.length} പേരുടെ ലിസ്റ്റ് അയക്കൂ`} />}</div>
          </section>
        </div>
      </div>

      <section className="card">
        <h3 className="text-lg font-bold">ഓരോ ദിവസവും പൂർത്തിയായ നിസ്കാരം (%)</h3>
        <div className="mt-3 flex gap-2">
          <div className="flex h-36 flex-col justify-between text-right text-xs text-soft tabular-nums"><span>100</span><span>50</span><span>0</span></div>
          <div className="relative flex h-36 flex-1 items-end gap-0.5 border-b border-line" role="img" aria-label={`ഓരോ ദിവസത്തെയും ശതമാനം: ${trend.filter((t) => t !== null).join(", ")}`}>
            <span className="absolute inset-x-0 top-1/2 border-t border-line" /><span className="absolute inset-x-0 top-0 border-t border-line" />
            {trend.map((t, i) => (
              <span key={i} className="group relative flex h-full flex-1 items-end justify-center" title={t === null ? undefined : `ദിവസം ${i + 1}: ${t}%`}>
                {t !== null && <><span className="w-full max-w-4 rounded-t bg-leaf group-hover:bg-forest" style={{ height: `${t}%` }} /><span className="pointer-events-none absolute -top-7 z-10 hidden whitespace-nowrap rounded bg-ink px-2 py-0.5 text-xs text-white group-hover:block">{i + 1}: {t}%</span></>}
              </span>
            ))}
          </div>
        </div>
        <div className="ml-8 mt-1 flex justify-between text-xs text-soft"><span>ദിവസം 1</span><span>20</span><span>40</span></div>
      </section>

      <section className="card">
        <h3 className="text-lg font-bold">40 ദിവസം ഒറ്റനോട്ടത്തിൽ</h3>
        <ul className="mb-3 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">{HEAT.map((c, i) => <li key={c} className="flex items-center gap-1"><span className="size-4 rounded-sm border border-line" style={{ background: c }} />{i}</li>)}<li className="text-soft">പൂർത്തിയാക്കിയ നിസ്കാരം</li></ul>
        <div className="relative overflow-x-auto">
          <table className="border-separate border-spacing-0.5 text-xs">
            <thead><tr><th className="sticky left-0 bg-white"><span className="sr-only">പേര്</span></th>{days.map((d, i) => <th key={d} className="font-normal text-soft">{(i + 1) % 5 === 0 || i === 0 ? i + 1 : ""}</th>)}</tr></thead>
            <tbody>
              {roster.map((r) => (
                <tr key={r.id}>
                  <th className="sticky left-0 max-w-32 truncate bg-white pr-2 text-left text-sm font-semibold sm:max-w-none" title={r.name}>{r.name}</th>
                  {days.map((d, i) => {
                    const past = d <= lastDay, k = keptCount(r.records[d]);
                    return <td key={d} className={`size-5 min-w-5 rounded-sm ${past ? "border border-line" : "bg-mist"}`} style={past ? { background: HEAT[k] } : undefined} title={past ? `${r.name}, ദിവസം ${i + 1}: ${k}/5` : undefined}>{past && <span className="sr-only">{k}</span>}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <p className="text-center text-sm text-soft">{joined}/{rows.length} കുട്ടികൾ ആപ്പിൽ കയറി. ആകെ {TOTAL_DAYS} ദിവസം.</p>
    </div>
  );
}
