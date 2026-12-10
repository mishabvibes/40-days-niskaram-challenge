import { PRAYERS, TOTAL_DAYS, addDays, dayNumber, endDay, keptCount, type Prayer, type Records } from "./challenge";
import type { Windows } from "./times";

type Row = { name: string; roll: number; hasPin: boolean; hasPush: boolean; records: Records };

/** One class at a glance on `today`, for the page that watches every class. */
export function summarize<T extends Row>(rows: T[], startDate: string, today: string, windows: Windows, now: number) {
  const n = dayNumber(startDate, today);
  const running = n >= 1 && n <= TOTAL_DAYS;
  const started: Prayer[] = running ? PRAYERS.filter((p) => now >= windows[p].start) : [];
  const roster = [...rows].sort((a, b) => a.roll - b.roll);
  const marked = roster.reduce((s, r) => s + started.filter((p) => r.records[today]?.[p]).length, 0);
  // Finished days are those before this one; after the challenge that is all 40
  const until = today > endDay(startDate) ? addDays(endDay(startDate), 1) : today;
  const kept = roster.reduce((s, r) => s + Object.entries(r.records).reduce((k, [d, rec]) => k + (d >= startDate && d < until ? keptCount(rec) : 0), 0), 0);
  const fullDays = dayNumber(startDate, until) - 1;
  return {
    dayNumber: n,
    running,
    total: roster.length,
    joined: roster.filter((r) => r.hasPin).length,
    push: roster.filter((r) => r.hasPush).length,
    /** Share of today's prayers so far that are marked, or null when there is nothing to report yet */
    reportedPct: started.length && roster.length ? Math.round((marked / (started.length * roster.length)) * 100) : null,
    /** Share of prayers kept over all finished days */
    keptPct: fullDays > 0 && roster.length ? Math.round((kept / (fullDays * 5 * roster.length)) * 100) : null,
    pending: roster.filter((r) => started.some((p) => !r.records[today]?.[p])),
    /** Nothing marked for the last two full days */
    silent: running && n >= 3 ? roster.filter((r) => [1, 2].every((i) => !Object.keys(r.records[addDays(today, -i)] ?? {}).length)) : [],
  };
}
