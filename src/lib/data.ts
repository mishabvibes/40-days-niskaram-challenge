import "server-only";
import { cache } from "react";
import { computeStats, rank, type Prayer, type Records, type Status } from "./challenge";
import { db } from "./db";
import { currentDay, type Offsets } from "./times";

export type Settings = {
  classId: number;
  className: string; classCode: string; startDate: string; place: string; lat: number; lng: number;
  offsets: Offsets; editDays: number; showLeaderboard: boolean; allowExcused: boolean;
};

export const getSettings = cache(async (classId: number): Promise<Settings> => {
  const [s] = await db()<Settings[]>`
    select id as "classId", class_name as "className", class_code as "classCode", start_date::text as "startDate",
      place, lat, lng, offsets, edit_days as "editDays",
      show_leaderboard as "showLeaderboard", allow_excused as "allowExcused"
    from classes where id = ${classId}`;
  if (!s) throw new Error(`No class ${classId}`);
  return s;
});

type Row = { student_id: string; day: string; prayer: Prayer; status: Status };

export async function getRecords(studentId: string): Promise<Records> {
  const rows = await db()<Row[]>`
    select student_id, day::text as day, prayer, status from records where student_id = ${studentId}`;
  const out: Records = {};
  for (const r of rows) (out[r.day] ??= {})[r.prayer] = r.status;
  return out;
}

export type ClassRow = {
  id: string; name: string; roll: number; hasPin: boolean; hasPush: boolean;
  records: Records; stats: ReturnType<typeof computeStats>; rank: number;
};

/** Every active student of one class with marks, stats and rank, best first. */
export const getClass = cache(async (classId: number): Promise<{ rows: ClassRow[]; settings: Settings; today: string }> => {
  const settings = await getSettings(classId);
  const today = currentDay(Date.now(), settings);
  const [students, marks] = await Promise.all([
    db()<{ id: string; name: string; roll: number; hasPin: boolean; hasPush: boolean }[]>`
      select id, name, roll, pin_hash is not null as "hasPin",
        exists(select 1 from push_subs p where p.student_id = s.id) as "hasPush"
      from students s where active and class_id = ${classId} order by roll`,
    db()<Row[]>`
      select student_id, day::text as day, prayer, status from records r
      join students s on s.id = r.student_id and s.active and s.class_id = ${classId}`,
  ]);
  const by = new Map<string, Records>();
  for (const m of marks) {
    let r = by.get(m.student_id);
    if (!r) by.set(m.student_id, (r = {}));
    (r[m.day] ??= {})[m.prayer] = m.status;
  }
  const rows = rank(students.map((s) => {
    const records = by.get(s.id) ?? {};
    return { ...s, records, stats: computeStats(records, settings.startDate, today) };
  }));
  return { rows, settings, today };
});
