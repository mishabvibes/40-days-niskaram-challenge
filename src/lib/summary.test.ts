import { describe, expect, it } from "vitest";
import { PRAYERS, type DayRecord, type Status } from "./challenge";
import { summarize } from "./summary";
import { prayerWindows } from "./times";

const START = "2026-12-11";
const place = { lat: 11.051, lng: 76.0711, offsets: {} };
const full = (s: Status): DayRecord => Object.fromEntries(PRAYERS.map((p) => [p, s]));
const row = (roll: number, records = {}) => ({ name: `S${roll}`, roll, hasPin: roll === 1, hasPush: false, records });
const at = (day: string, time: string, rows: ReturnType<typeof row>[]) => summarize(rows, START, day, prayerWindows(day, place), Date.parse(`${day}T${time}+05:30`));

describe("summarize", () => {
  it("has nothing to report before the first day", () => {
    expect(at("2026-12-10", "15:00", [row(1)])).toMatchObject({ running: false, reportedPct: null, keptPct: null, pending: [], silent: [], joined: 1 });
  });
  it("counts only prayers whose time has come", () => {
    // 1 PM: Subhi and Dhuhr have begun
    const s = at("2026-12-11", "13:00", [row(2), row(1, { "2026-12-11": { fajr: "ontime", dhuhr: "missed" } })]);
    expect(s).toMatchObject({ reportedPct: 50, keptPct: null });
    expect(s.pending.map((r) => r.roll)).toEqual([2]);
  });
  it("finds silent students and the share kept on finished days", () => {
    const s = at("2026-12-13", "13:00", [row(1, { "2026-12-11": full("ontime"), "2026-12-12": full("qada") }), row(2)]);
    expect(s.keptPct).toBe(50);
    expect(s.silent.map((r) => r.roll)).toEqual([2]);
  });
  it("survives an empty class and a finished challenge", () => {
    expect(at("2026-12-12", "13:00", [])).toMatchObject({ reportedPct: null, keptPct: null, total: 0 });
    expect(at("2027-02-01", "13:00", [row(1, { "2027-01-19": full("ontime") })])).toMatchObject({ running: false, reportedPct: null, silent: [], keptPct: 3 });
  });
});
