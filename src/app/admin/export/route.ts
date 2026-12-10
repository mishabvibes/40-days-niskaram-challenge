import { getAdmin } from "@/lib/auth";
import { PRAYERS, challengeDays } from "@/lib/challenge";
import { getClass } from "@/lib/data";

const LETTER = { ontime: "S", qada: "Q", missed: "X", excused: "E" };
// Quoted, and never starting with a character that Excel would run as a formula
const cell = (v: string | number) => {
  const s = String(v);
  return `"${(typeof v === "string" && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export async function GET() {
  const admin = await getAdmin();
  if (!admin) return new Response("Unauthorized", { status: 401 });
  const { rows, settings, today } = await getClass(admin.classId);
  const days = challengeDays(settings.startDate).filter((d) => d <= today);
  const head = ["Rank", "Roll", "Name", "Points", "Days kept", "Perfect days", "Best streak", "On time", "Qada", "Missed", "Excused", "Not marked", ...days];
  const body = rows.map((r) => [
    r.rank, r.roll, r.name, r.stats.points, r.stats.keptDays, r.stats.perfectDays, r.stats.bestStreak,
    r.stats.counts.ontime, r.stats.counts.qada, r.stats.counts.missed, r.stats.counts.excused, r.stats.unmarked,
    ...days.map((d) => PRAYERS.map((p) => { const s = r.records[d]?.[p]; return s ? LETTER[s] : "."; }).join(" ")),
  ]);
  const csv = "﻿" + [head, ...body].map((r) => r.map(cell).join(",")).join("\r\n") +
    '\r\n\r\n"Fajr Dhuhr Asr Maghrib Isha: S = on time, Q = qada, X = missed, E = excused, . = not marked"\r\n';
  return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="niskaram-40-class${settings.classId}-${today}.csv"`, "cache-control": "no-store" } });
}
