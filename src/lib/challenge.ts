// Pure challenge rules: no database, no clock. Everything here is unit tested.
export const TOTAL_DAYS = 40;

export const PRAYERS = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const;
export type Prayer = (typeof PRAYERS)[number];

export const STATUSES = ["ontime", "qada", "missed", "excused"] as const;
export type Status = (typeof STATUSES)[number];

export type DayRecord = Partial<Record<Prayer, Status>>;
/** ISO day -> the marks for that day */
export type Records = Record<string, DayRecord>;

export const isPrayer = (v: unknown): v is Prayer => PRAYERS.includes(v as Prayer);
export const isStatus = (v: unknown): v is Status => STATUSES.includes(v as Status);
export const isDay = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;

export const PRAYER_ML: Record<Prayer, string> = {
  fajr: "സുബ്ഹി",
  dhuhr: "ളുഹർ",
  asr: "അസർ",
  maghrib: "മഗ്‌രിബ്",
  isha: "ഇശാ",
};

export const STATUS_ML: Record<Status, { label: string; short: string; hint: string }> = {
  ontime: { label: "സമയത്ത് നിസ്കരിച്ചു", short: "സമയത്ത്", hint: "സമയത്തിനുള്ളിൽ തന്നെ" },
  qada: { label: "ഖളാ വീട്ടി", short: "ഖളാ", hint: "സമയം കഴിഞ്ഞ് നിസ്കരിച്ചു" },
  missed: { label: "നിസ്കരിച്ചിട്ടില്ല", short: "ഇല്ല", hint: "ഖളാ വീട്ടിയാൽ പിന്നീട് മാറ്റാം" },
  excused: { label: "ഇളവ് ഉണ്ട്", short: "ഇളവ്", hint: "നിസ്കാരം നിർബന്ധമില്ലാത്ത സമയം" },
};

// An excused prayer earns the same as one on time, so nobody loses rank for it.
export const POINTS: Record<Status, number> = { ontime: 10, excused: 10, qada: 5, missed: 0 };
export const PERFECT_BONUS = 10;
export const MAX_POINTS = TOTAL_DAYS * (PRAYERS.length * POINTS.ontime + PERFECT_BONUS);

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const diffDays = (a: string, b: string) =>
  Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000);

export const endDay = (start: string) => addDays(start, TOTAL_DAYS - 1);
/** 1-based day number; below 1 before the start, above 40 after the end */
export const dayNumber = (start: string, day: string) => diffDays(day, start) + 1;
export const challengeDays = (start: string) =>
  Array.from({ length: TOTAL_DAYS }, (_, i) => addDays(start, i));

export type DayState = "perfect" | "complete" | "missed" | "partial" | "empty";

export function dayState(rec: DayRecord | undefined): DayState {
  const marks = PRAYERS.map((p) => rec?.[p]).filter(Boolean) as Status[];
  if (marks.length === 0) return "empty";
  if (marks.includes("missed")) return "missed";
  if (marks.length < PRAYERS.length) return "partial";
  return marks.includes("qada") ? "complete" : "perfect";
}

export const isKeptDay = (s: DayState) => s === "perfect" || s === "complete";

export const keptCount = (rec: DayRecord | undefined) =>
  PRAYERS.filter((p) => rec?.[p] && rec[p] !== "missed").length;

export function dayPoints(rec: DayRecord | undefined): number {
  const base = PRAYERS.reduce((sum, p) => sum + (rec?.[p] ? POINTS[rec[p]!] : 0), 0);
  return base + (dayState(rec) === "perfect" ? PERFECT_BONUS : 0);
}

export type Stats = {
  points: number;
  streak: number;
  bestStreak: number;
  keptDays: number;
  perfectDays: number;
  counts: Record<Status, number>;
  /** prayers whose day has begun but have no mark */
  unmarked: number;
  /** share of on-time prayers among all prayers of the elapsed days, 0-100 */
  onTimePct: number;
};

/** `today` is the current challenge day (see currentDay in times.ts). */
export function computeStats(records: Records, start: string, today: string): Stats {
  const elapsed = Math.max(0, Math.min(TOTAL_DAYS, dayNumber(start, today)));
  const counts: Record<Status, number> = { ontime: 0, qada: 0, missed: 0, excused: 0 };
  let points = 0, keptDays = 0, perfectDays = 0, run = 0, bestStreak = 0, streak = 0;

  for (let i = 0; i < elapsed; i++) {
    const day = addDays(start, i);
    const rec = records[day];
    const state = dayState(rec);
    for (const p of PRAYERS) if (rec?.[p]) counts[rec[p]!]++;
    points += dayPoints(rec);
    if (state === "perfect") perfectDays++;
    if (isKeptDay(state)) {
      keptDays++;
      run++;
      bestStreak = Math.max(bestStreak, run);
    } else if (!(day === today && state !== "missed")) {
      // today still being filled in does not break the streak
      run = 0;
    }
    streak = run;
  }
  const marked = counts.ontime + counts.qada + counts.missed + counts.excused;
  const total = elapsed * PRAYERS.length;
  return {
    points, streak, bestStreak, keptDays, perfectDays, counts,
    unmarked: total - marked,
    onTimePct: total ? Math.round(((counts.ontime + counts.excused) / total) * 100) : 0,
  };
}

/** Standard competition ranking: equal points and kept days share a rank. */
export function rank<T extends { stats: Stats; name: string }>(rows: T[]): (T & { rank: number })[] {
  const sorted = [...rows].sort(
    (a, b) =>
      b.stats.points - a.stats.points ||
      b.stats.keptDays - a.stats.keptDays ||
      a.name.localeCompare(b.name),
  );
  let last = 0;
  return sorted.map((r, i) => {
    const prev = sorted[i - 1];
    const tied = prev && prev.stats.points === r.stats.points && prev.stats.keptDays === r.stats.keptDays;
    if (!tied) last = i + 1;
    return { ...r, rank: last };
  });
}

export const BADGES = [
  { days: 3, label: "നല്ല തുടക്കം" },
  { days: 7, label: "ഒരാഴ്ച" },
  { days: 14, label: "രണ്ടാഴ്ച" },
  { days: 21, label: "ശീലമായി" },
  { days: 30, label: "ഒരു മാസം" },
  { days: 40, label: "വിജയി" },
] as const;
