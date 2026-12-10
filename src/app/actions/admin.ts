"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as auth from "@/lib/auth";
import { PRAYERS, TOTAL_DAYS, dayNumber, isDay, isPrayer, isStatus } from "@/lib/challenge";
import { getClass, getSettings } from "@/lib/data";
import { db } from "@/lib/db";
import { groupByPhone, sendAll, type Sub } from "@/lib/push";
import { PLACES, currentDay, prayerWindows, type Offsets } from "@/lib/times";

export type Result = { ok: boolean; message: string };
const no = (message: string): Result => ({ ok: false, message });
const yes = (message: string): Result => ({ ok: true, message });
const isId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
const cleanName = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 60);

export async function adminLogin(_: Result | null, form: FormData): Promise<Result> {
  const key = `admin:${await auth.clientIp()}`;
  if (!(await auth.allowAttempt(key, 8)) || !(await auth.allowAttempt("admin:all", 60))) {
    return no("കുറേ തവണ തെറ്റി. 10 മിനിറ്റ് കഴിഞ്ഞ് ശ്രമിക്കൂ.");
  }
  const [s] = await db()`select admin_hash, admin_version from settings`;
  const password = String(form.get("password") ?? "").slice(0, 200);
  if (!(await auth.checkSecret(password, s.admin_hash))) return no("പാസ്‌വേഡ് ശരിയല്ല.");
  await auth.clearAttempts(key);
  await auth.signInAdmin(s.admin_version);
  redirect("/admin");
}
export async function adminLogout() {
  await auth.signOutAdmin();
  redirect("/admin/login");
}

/** One name per line. Leading list numbers such as "1." or "12)" are dropped. */
export async function addStudents(_: Result | null, form: FormData): Promise<Result> {
  await auth.requireAdmin();
  const names = String(form.get("names") ?? "").split(/\r?\n/)
    .map((l) => cleanName(l.replace(/^\s*\d{1,3}\s*[.):-]\s*|^\s*\d{1,3}\s+/, ""))).filter(Boolean);
  if (!names.length) return no("പേരുകൾ എഴുതൂ, ഒരു വരിയിൽ ഒരു പേര്.");
  if (names.length > 100) return no("ഒരു തവണ 100 പേരിൽ കൂടുതൽ പറ്റില്ല.");
  await db()`
    insert into students (roll, name)
    select (select coalesce(max(roll), 0) from students where active) + n, name
    from unnest(${names}::text[]) with ordinality as t(name, n)`;
  revalidatePath("/", "layout");
  return yes(`${names.length} പേര് ചേർത്തു.`);
}
export async function editStudent(id: string, name: string, roll: number): Promise<Result> {
  await auth.requireAdmin();
  const clean = cleanName(name);
  if (!isId(id) || !clean || !Number.isInteger(roll) || roll < 1 || roll > 999) return no("പേരും നമ്പറും ശരിയാക്കൂ.");
  await db()`update students set name = ${clean}, roll = ${roll} where id = ${id}`;
  revalidatePath("/", "layout");
  return yes("സേവ് ചെയ്തു.");
}
/** Clears the PIN and signs the student out everywhere; the next sign-in sets a new one. */
export async function resetPin(id: string): Promise<Result> {
  await auth.requireAdmin();
  if (!isId(id)) return no("കുട്ടിയെ കണ്ടെത്തിയില്ല.");
  await db()`update students set pin_hash = null, pin_version = pin_version + 1 where id = ${id}`;
  await auth.clearAttempts(`pin:${id}`);
  revalidatePath("/", "layout");
  return yes("PIN മായ്ച്ചു. കുട്ടിക്ക് ഇനി പുതിയ PIN ഇടാം.");
}
export async function removeStudent(id: string): Promise<Result> {
  await auth.requireAdmin();
  if (!isId(id)) return no("കുട്ടിയെ കണ്ടെത്തിയില്ല.");
  await db()`delete from students where id = ${id}`;
  revalidatePath("/", "layout");
  redirect("/admin/students");
}

export async function adminMark(id: string, day: string, prayer: string, status: string | null): Promise<Result> {
  await auth.requireAdmin();
  if (!isId(id) || !isDay(day) || !isPrayer(prayer) || (status !== null && !isStatus(status))) return no("തെറ്റായ വിവരം.");
  const s = await getSettings();
  const n = dayNumber(s.startDate, day);
  if (n < 1 || n > TOTAL_DAYS || Date.now() < prayerWindows(day, s)[prayer].start) return no("ഈ നിസ്കാരത്തിന്റെ സമയം ആയിട്ടില്ല.");
  if (status === null) await db()`delete from records where student_id = ${id} and day = ${day}::date and prayer = ${prayer}`;
  else await db()`
    insert into records (student_id, day, prayer, status, by_admin) values (${id}, ${day}::date, ${prayer}, ${status}, true)
    on conflict (student_id, day, prayer) do update set status = excluded.status, by_admin = true, updated_at = now()`;
  revalidatePath("/", "layout");
  return yes("സേവ് ചെയ്തു.");
}

export async function broadcast(_: Result | null, form: FormData): Promise<Result> {
  await auth.requireAdmin();
  const title = String(form.get("title") ?? "").trim().slice(0, 80);
  const body = String(form.get("body") ?? "").trim().slice(0, 300);
  const pending = form.get("to") === "pending";
  if (!title || !body) return no("തലക്കെട്ടും സന്ദേശവും എഴുതൂ.");
  let phones = await db()<(Sub & { name: string; id: string })[]>`
    select endpoint, p256dh, p.auth, s.name, s.id from push_subs p join students s on s.id = student_id and active`;
  if (pending) {
    const { rows, settings } = await getClass();
    const now = Date.now();
    const today = currentDay(now, settings);
    const w = prayerWindows(today, settings);
    const late = new Set(rows.filter((r) => PRAYERS.some((p) => now >= w[p].start && !r.records[today]?.[p])).map((r) => r.id));
    phones = phones.filter((p) => late.has(p.id)) as typeof phones;
  }
  const jobs = groupByPhone([...phones]).map(({ sub }) => ({ sub, message: { title, body, url: "/" } }));
  if (!jobs.length) return no("അറിയിപ്പ് ഓൺ ആക്കിയ ഫോണുകൾ ഇല്ല.");
  const r = await sendAll(jobs, 12 * 3600);
  await db()`insert into notif_log (key, title, body, sent, failed) values (${`broadcast:${randomUUID()}`}, ${title}, ${body}, ${r.sent}, ${r.failed})`;
  revalidatePath("/admin/notify");
  return yes(`${r.sent} ഫോണിലേക്ക് അയച്ചു.${r.failed ? ` ${r.failed} എണ്ണം എത്തിയില്ല.` : ""}`);
}

export async function saveSettings(_: Result | null, form: FormData): Promise<Result> {
  await auth.requireAdmin();
  const className = cleanName(form.get("className"));
  const classCode = String(form.get("classCode") ?? "");
  const startDate = form.get("startDate");
  const place = PLACES.find((p) => p.name === form.get("place"));
  const editDays = Number(form.get("editDays"));
  if (!className || !place || !isDay(startDate)) return no("എല്ലാ കോളവും പൂരിപ്പിക്കൂ.");
  if (!/^\d{6}$/.test(classCode)) return no("ക്ലാസ് കോഡ് 6 അക്കം വേണം.");
  if (![0, 1, 2, 3].includes(editDays)) return no("തിരുത്താനുള്ള ദിവസം ശരിയല്ല.");
  const offsets: Offsets = {};
  for (const k of [...PRAYERS, "sunrise"] as const) {
    const v = Number(form.get(`offset_${k}`) || 0);
    if (!Number.isInteger(v) || Math.abs(v) > 30) return no("സമയ വ്യത്യാസം −30 മുതൽ 30 മിനിറ്റ് വരെ മാത്രം.");
    if (v) offsets[k] = v;
  }
  const sql = db();
  await sql`update settings set class_name = ${className}, class_code = ${classCode}, start_date = ${startDate}::date,
    place = ${place.name}, lat = ${place.lat}, lng = ${place.lng}, offsets = ${sql.json(offsets)}, edit_days = ${editDays},
    show_leaderboard = ${form.get("showLeaderboard") === "on"}, allow_excused = ${form.get("allowExcused") === "on"}`;
  revalidatePath("/", "layout");
  return yes("സേവ് ചെയ്തു.");
}

export async function changeAdminPassword(_: Result | null, form: FormData): Promise<Result> {
  await auth.requireAdmin();
  const next = String(form.get("next") ?? "");
  if (next.length < 8 || next.length > 200) return no("പുതിയ പാസ്‌വേഡ് 8 അക്ഷരമെങ്കിലും വേണം.");
  if (!(await auth.allowAttempt("admin:change", 10))) return no("10 മിനിറ്റ് കഴിഞ്ഞ് ശ്രമിക്കൂ.");
  const [s] = await db()`select admin_hash from settings`;
  if (!(await auth.checkSecret(String(form.get("current") ?? "").slice(0, 200), s.admin_hash))) return no("ഇപ്പോഴത്തെ പാസ്‌വേഡ് ശരിയല്ല.");
  const [u] = await db()`update settings set admin_hash = ${await auth.hashSecret(next)}, admin_version = admin_version + 1 returning admin_version`;
  await auth.signInAdmin(u.admin_version);
  return yes("പാസ്‌വേഡ് മാറ്റി. മറ്റു ഫോണുകളിൽ വീണ്ടും ലോഗിൻ ചെയ്യണം.");
}
