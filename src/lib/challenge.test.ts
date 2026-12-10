import { describe, expect, it } from "vitest";
import { MAX_POINTS, PRAYERS, addDays, challengeDays, computeStats, dayState, isDay, rank, type DayRecord, type Records, type Status } from "./challenge";
import { currentDay, dueEvents, eventsFor, markError, prayerWindows, clock } from "./times";

const START = "2026-12-11";
const full = (s: Status): DayRecord => Object.fromEntries(PRAYERS.map((p) => [p, s]));
const place = { lat: 11.051, lng: 76.0711, offsets: {} };
const rules = { ...place, startDate: START, editDays: 1, allowExcused: true };
const ist = (s: string) => Date.parse(`${s}+05:30`);

describe("stats", () => {
  it("spans exactly 40 days across the new year", () => {
    const d = challengeDays(START);
    expect(d).toHaveLength(40);
    expect(d[39]).toBe("2027-01-19");
  });
  it("gives full marks for 40 perfect days, and excused loses nothing", () => {
    const recs: Records = Object.fromEntries(challengeDays(START).map((d, i) => [d, full(i % 2 ? "excused" : "ontime")]));
    const s = computeStats(recs, START, "2027-02-10");
    expect(s).toMatchObject({ points: MAX_POINTS, streak: 40, keptDays: 40, onTimePct: 100, unmarked: 0 });
  });
  it("keeps the streak while today is unfinished, breaks on a gap or a miss", () => {
    const recs: Records = { [START]: full("ontime"), [addDays(START, 1)]: full("qada"), [addDays(START, 2)]: { fajr: "ontime" } };
    expect(computeStats(recs, START, addDays(START, 2)).streak).toBe(2);
    expect(computeStats(recs, START, addDays(START, 3)).streak).toBe(0);
    expect(computeStats({ ...recs, [addDays(START, 2)]: { fajr: "missed" } }, START, addDays(START, 2)).streak).toBe(0);
  });
  it("is zero before the start", () => {
    expect(computeStats({}, START, "2026-12-10")).toMatchObject({ points: 0, unmarked: 0, onTimePct: 0 });
  });
  it("classifies days", () => {
    expect(dayState(undefined)).toBe("empty");
    expect(dayState({ fajr: "ontime" })).toBe("partial");
    expect(dayState({ ...full("ontime"), asr: "qada" })).toBe("complete");
    expect(dayState({ ...full("ontime"), asr: "missed" })).toBe("missed");
  });
  it("shares rank on ties", () => {
    const st = (n: number) => computeStats({ [START]: n ? full("ontime") : {} }, START, START);
    expect(rank([{ name: "C", stats: st(0) }, { name: "B", stats: st(1) }, { name: "A", stats: st(1) }]).map((r) => [r.name, r.rank]))
      .toEqual([["A", 1], ["B", 1], ["C", 3]]);
  });
  it("rejects impossible dates", () => {
    expect(isDay("2026-02-30")).toBe(false);
    expect(isDay("2026-12-11")).toBe(true);
  });
});

describe("times", () => {
  it("is sane for Malappuram in December", () => {
    const w = prayerWindows(START, place);
    console.log(PRAYERS.map((p) => `${p} ${clock(w[p].start)}-${clock(w[p].end)}`).join(" | "));
    expect(w.fajr.start).toBeGreaterThan(ist(`${START}T05:00`));
    expect(w.fajr.start).toBeLessThan(ist(`${START}T05:40`));
    expect(w.maghrib.start).toBeGreaterThan(ist(`${START}T17:50`));
    expect(w.maghrib.start).toBeLessThan(ist(`${START}T18:15`));
    for (let i = 1; i < 5; i++) expect(w[PRAYERS[i]].start).toBeGreaterThan(w[PRAYERS[i - 1]].start);
  });
  it("rolls the day at Subhi", () => {
    expect(currentDay(ist("2026-12-12T01:00"), place)).toBe("2026-12-11");
    expect(currentDay(ist("2026-12-12T06:00"), place)).toBe("2026-12-12");
  });
  it("enforces when a student can mark", () => {
    const noon = ist("2026-12-13T13:00");
    expect(markError(rules, noon, "2026-12-13", "dhuhr", "ontime")).toBeNull();
    expect(markError(rules, noon, "2026-12-13", "asr", "ontime")).toBeTruthy();
    expect(markError(rules, noon, "2026-12-12", "isha", "qada")).toBeNull();
    expect(markError(rules, noon, "2026-12-11", "isha", "qada")).toBeTruthy();
    expect(markError(rules, noon, "2026-12-10", "fajr", "ontime")).toBeTruthy();
    expect(markError({ ...rules, allowExcused: false }, noon, "2026-12-13", "dhuhr", "excused")).toBeTruthy();
    // after midnight last night's Isha is still "today"
    expect(markError(rules, ist("2026-12-13T00:30"), "2026-12-12", "isha", "ontime")).toBeNull();
  });
  it("fires every event exactly in its window", () => {
    const events = eventsFor(START, place);
    expect(events).toHaveLength(10);
    for (const e of events) {
      expect(dueEvents(e.at, START, place).map((x) => x.key)).toContain(e.key);
      expect(dueEvents(e.at - 1, START, place).map((x) => x.key)).not.toContain(e.key);
      expect(dueEvents(e.at + 600_000, START, place).map((x) => x.key)).not.toContain(e.key);
    }
    expect(dueEvents(ist("2026-12-10T12:20"), START, place)).toEqual([]);
  });
});
