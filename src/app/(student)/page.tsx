import { Header } from "@/components/header";
import { SetupCard } from "@/components/pwa";
import { TodayBoard, type BoardDay } from "@/components/today-board";
import { requireStudent } from "@/lib/auth";
import { AYAT } from "@/lib/ayat";
import { TOTAL_DAYS, addDays, computeStats, dayNumber, endDay, isPrayer } from "@/lib/challenge";
import { getRecords, getSettings } from "@/lib/data";
import { currentDay, prayerWindows, shortDate } from "@/lib/times";

const requestTime = () => Date.now();

export default async function TodayPage({ searchParams }: PageProps<"/">) {
  const { me } = await requireStudent();
  const [settings, records, { p }] = await Promise.all([getSettings(me.classId), getRecords(me.id), searchParams]);
  const now = requestTime();
  const today = currentDay(now, settings);
  const n = dayNumber(settings.startDate, today);
  const stats = computeStats(records, settings.startDate, today);
  const ayah = AYAT[Math.abs(n) % AYAT.length];

  const board = (day: string, label: string): BoardDay => ({
    day, label, date: shortDate(day), record: records[day] ?? {}, windows: prayerWindows(day, settings),
  });
  const days: BoardDay[] = [];
  const last = endDay(settings.startDate);
  if (n >= 1) {
    for (let i = 0; i <= Math.min(3, settings.editDays); i++) {
      const day = addDays(today, -i);
      if (day >= settings.startDate && day <= last) days.push(board(day, ["ഇന്ന്", "ഇന്നലെ"][i] ?? ""));
    }
  }

  return (
    <>
      <Header sub="അസ്സലാമു അലൈക്കും" title={me.name}>
        {n >= 1 && (
          <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
            {[
              [n > TOTAL_DAYS ? "കഴിഞ്ഞു" : `${n}/40`, "ദിവസം"],
              [String(stats.streak), "തുടർച്ച"],
              [String(stats.points), "പോയിന്റ്"],
            ].map(([v, l]) => (
              <div key={l} className="flex flex-col-reverse rounded-xl bg-white/10 px-1 py-2"><dt className="text-sm text-kasavu-pale">{l}</dt><dd className="font-head text-2xl font-extrabold leading-tight tabular-nums">{v}</dd></div>
            ))}
          </dl>
        )}
      </Header>
      <div className="space-y-4 px-4">
        {n < 1 && (
          <section className="card py-8 text-center">
            <p className="text-lg">ചലഞ്ച് തുടങ്ങാൻ</p>
            <p className="font-head text-5xl font-extrabold text-leaf">{n === 0 ? "നാളെ" : `${1 - n} ദിവസം`}</p>
            <p className="mt-2 text-soft">{shortDate(settings.startDate)} സുബ്ഹി മുതൽ {shortDate(last)} ഇശാ വരെ</p>
          </section>
        )}
        {n > TOTAL_DAYS && (
          <section className="card py-6 text-center">
            <h2 className="text-2xl font-bold">40 ദിവസം കഴിഞ്ഞു!</h2>
            <p className="mt-1 text-lg">{stats.keptDays} ദിവസം നിങ്ങൾ അഞ്ച് നേരവും പൂർത്തിയാക്കി.</p>
            <p className="mt-2 text-soft">നിസ്കാരം ഇനിയും തുടരട്ടെ. അല്ലാഹു സ്വീകരിക്കട്ടെ, ആമീൻ.</p>
          </section>
        )}
        {days.length > 0 && (
          <TodayBoard key={`${me.id}:${today}:${isPrayer(p) ? p : ""}`} studentId={me.id} days={days} serverNow={now} allowExcused={settings.allowExcused} openPrayer={isPrayer(p) && days[0].day === today ? p : undefined} />
        )}
        <SetupCard compact studentId={me.id} />
        <figure className="px-2 py-4 text-center">
          <blockquote>
            <p lang="ar" dir="rtl" className="font-arabic text-2xl leading-loose text-forest">{ayah.ar}</p>
            <p className="mt-2">{ayah.ml}</p>
          </blockquote>
          <figcaption className="mt-1 text-sm text-soft">{ayah.ref}</figcaption>
        </figure>
      </div>
    </>
  );
}
