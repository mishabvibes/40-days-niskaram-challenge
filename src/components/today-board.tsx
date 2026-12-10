"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { markPrayer } from "@/app/actions/student";
import { PRAYERS, PRAYER_ML, STATUS_ML, dayState, isKeptDay, keptCount, type DayRecord, type Prayer, type Status } from "@/lib/challenge";
import { clock, type Windows } from "@/lib/times";
import { PrayerIcon, StatusDot } from "./icons";
import { StatusSheet } from "./status-sheet";

export type BoardDay = { day: string; label: string; date: string; record: DayRecord; windows: Windows };

function left(ms: number) {
  const m = Math.max(1, Math.ceil(ms / 60_000));
  const h = Math.floor(m / 60);
  return h ? `${h} മണിക്കൂർ ${m % 60} മിനിറ്റ്` : `${m} മിനിറ്റ്`;
}

export function TodayBoard({ studentId, days, serverNow, allowExcused, openPrayer }: {
  studentId: string; days: BoardDay[]; serverNow: number; allowExcused: boolean; openPrayer?: Prayer;
}) {
  const router = useRouter();
  const [now, setNow] = useState(serverNow);
  const [index, setIndex] = useState(0);
  // Marks tapped on this screen, shown at once and dropped again if saving fails
  const [local, setLocal] = useState<Record<string, Status | null>>({});
  const [saving, setSaving] = useState<Set<string>>(new Set());
  const [sheet, setSheet] = useState<Prayer | null>(
    openPrayer && serverNow >= days[0].windows[openPrayer].start ? openPrayer : null,
  );
  const [error, setError] = useState("");
  const loadedAt = useRef(0);

  useEffect(() => {
    // Follow the server's clock: phones are often set a few minutes off.
    const skew = serverNow - Date.now();
    loadedAt.current = Date.now();
    const tick = () => setNow(Date.now() + skew);
    const timer = setInterval(tick, 15_000);
    const wake = () => {
      if (document.visibilityState !== "visible") return;
      tick();
      if (Date.now() - loadedAt.current > 60_000) { setLocal({}); router.refresh(); }
    };
    document.addEventListener("visibilitychange", wake);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", wake); };
  }, [serverNow, router]);

  const d = days[Math.min(index, days.length - 1)];
  const record: DayRecord = {};
  for (const p of PRAYERS) {
    const own = local[`${d.day}:${p}`];
    const s = own === undefined ? d.record[p] : own;
    if (s) record[p] = s;
  }
  const isToday = d === days[0];
  const active = isToday ? PRAYERS.find((p) => now >= d.windows[p].start && now < d.windows[p].end) : undefined;
  const next = isToday ? PRAYERS.find((p) => now < d.windows[p].start) : undefined;
  const state = dayState(record);

  async function pick(prayer: Prayer, status: Status | null) {
    const key = `${d.day}:${prayer}`;
    const before = local[key];
    setSheet(null);
    setError("");
    setLocal((l) => ({ ...l, [key]: status }));
    setSaving((s) => new Set(s).add(key));
    let message = "";
    try {
      const r = await markPrayer(studentId, d.day, prayer, status);
      if (!r.ok) message = r.error;
    } catch {
      message = "സേവ് ആയില്ല. ഇന്റർനെറ്റ് നോക്കി വീണ്ടും അമർത്തൂ.";
    }
    if (message) {
      setError(message);
      setLocal((l) => {
        const copy = { ...l };
        if (before === undefined) delete copy[key]; else copy[key] = before;
        return copy;
      });
    }
    setSaving((s) => { const c = new Set(s); c.delete(key); return c; });
  }

  return (
    <section aria-label="നിസ്കാരം അടയാളപ്പെടുത്തൂ">
      {days.length > 1 && (
        <div className="mb-3 grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-line/60 p-1">
          {days.map((x, i) => (
            <button key={x.day} aria-pressed={i === index} onClick={() => setIndex(i)}
              className={`min-h-11 rounded-lg px-2 font-semibold ${i === index ? "bg-white shadow-sm" : "text-soft"}`}>
              {x.label} <span className={x.label ? "font-normal text-soft" : ""}>{x.date}</span>
            </button>
          ))}
        </div>
      )}
      {error && <p role="alert" className="mb-3 rounded-xl bg-missed px-4 py-3 font-semibold text-white">{error}</p>}
      <ul className="space-y-2">
        {PRAYERS.map((p) => {
          const w = d.windows[p];
          const status = record[p];
          const locked = now < w.start;
          const isActive = p === active;
          return (
            <li key={p}>
              <button disabled={locked} onClick={() => setSheet(p)}
                className={`flex w-full items-center gap-3 rounded-2xl border-2 bg-white px-3 py-3 text-left transition-transform active:scale-[0.99] ${isActive && !status ? "border-kasavu" : "border-transparent"} ${locked ? "opacity-60" : ""}`}>
                <span className={`grid size-12 shrink-0 place-items-center rounded-xl ${isActive ? "bg-kasavu-pale text-forest" : "bg-mist text-leaf"}`}><PrayerIcon prayer={p} className="size-7" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-head text-xl font-bold leading-tight">{PRAYER_ML[p]}</span>
                  <span className="block whitespace-nowrap text-sm text-soft tabular-nums">
                    {isActive && !status ? `തീരാൻ ${left(w.end - now)}` : `${clock(w.start)} – ${clock(w.end)}`}
                  </span>
                </span>
                {status ? (
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="text-sm font-semibold">{STATUS_ML[status].short}</span>
                    <span key={status} className={`pop ${saving.has(`${d.day}:${p}`) ? "opacity-50" : ""}`}><StatusDot status={status} className="size-9" /></span>
                  </span>
                ) : locked ? (
                  <span className="max-w-28 text-right text-sm leading-snug text-soft">{p === next ? `${left(w.start - now)} കൂടി` : "ആയിട്ടില്ല"}</span>
                ) : (
                  <span className="shrink-0 rounded-xl bg-leaf px-3 py-2 text-sm font-semibold text-white">അടയാളം ഇടൂ</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <p aria-live="polite" className={`mt-3 rounded-2xl px-4 py-3 text-center font-semibold ${isKeptDay(state) ? "bg-leaf text-white" : "text-soft"}`}>
        {isKeptDay(state) ? "മാഷാ അല്ലാഹ്! അഞ്ച് നേരവും പൂർത്തിയായി." : `5-ൽ ${keptCount(record)} നിസ്കാരം പൂർത്തിയായി`}
      </p>
      {sheet && (
        <StatusSheet key={`${d.day}:${sheet}`} prayer={sheet} subtitle={d.label ? `${d.label}, ${d.date}` : d.date} current={record[sheet]} allowExcused={allowExcused}
          onPick={(s) => pick(sheet, s)} onClose={() => setSheet(null)} />
      )}
    </section>
  );
}
