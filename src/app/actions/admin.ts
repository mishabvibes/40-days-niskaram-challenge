"use server";
import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import postgres from "postgres";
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
const cleanUsername = (v: unknown) => String(v ?? "").trim().toLowerCase();
const isUsername = (v: string) => /^[a-z0-9._-]{3,30}$/.test(v);
const NO_HASH = `x.${Buffer.alloc(32).toString("base64url")}`;
const NOT_YOURS = "ഈ ക്ലാസ് തുറക്കാൻ അനുവാദമില്ല.";
const taken = (e: unknown, constraint: string) => e instanceof postgres.PostgresError && e.code === "23505" && e.constraint_name === constraint;
const cleanName = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 60);

export async function adminLogin(_: Result | null, form: FormData): Promise<Result> {
  const username = cleanUsername(form.get("username"));
  const password = String(form.get("password") ?? "").slice(0, 200);
  if (!isUsername(username)) return no("യൂസർനെയിമോ പാസ്‌വേഡോ ശരിയല്ല.");
  const key = `admin:${await auth.clientIp()}`;
  if (!(await auth.allowAttempt(key, 8)) || !(await auth.allowAttempt(`admin:user:${username}`, 30))) {
    return no("കുറേ തവണ തെറ്റി. 10 മിനിറ്റ് കഴിഞ്ഞ് ശ്രമിക്കൂ.");
  }
  const [t] = await db()`select id, password_hash, version from teachers where username = ${username}`;
  // An unknown name takes as long as a wrong password, so names can't be found out
  const right = await auth.checkSecret(password, t?.password_hash ?? NO_HASH);
  if (!t || !right) return no("യൂസർനെയിമോ പാസ്‌വേഡോ ശരിയല്ല.");
  await auth.clearAttempts(key);
  await auth.clearAttempts(`admin:user:${username}`);
  await auth.signInAdmin(t.id, t.version);
  redirect("/admin");
}
export async function adminLogout() {
  await auth.signOutAdmin();
  redirect("/admin/login");
}

/** One name per line. Leading list numbers such as "1." or "12)" are dropped. */
export async function addStudents(_: Result | null, form: FormData): Promise<Result> {
  const classId = await auth.allowedClass(form.get("classId"));
  if (!classId) return no(NOT_YOURS);
  const names = String(form.get("names") ?? "").split(/\r?\n/)
    .map((l) => cleanName(l.replace(/^\s*\d{1,3}\s*[.):-]\s*|^\s*\d{1,3}\s+/, ""))).filter(Boolean);
  if (!names.length) return no("പേരുകൾ എഴുതൂ, ഒരു വരിയിൽ ഒരു പേര്.");
  if (names.length > 100) return no("ഒരു തവണ 100 പേരിൽ കൂടുതൽ പറ്റില്ല.");
  await db()`
    insert into students (class_id, roll, name)
    select ${classId}, (select coalesce(max(roll), 0) from students where active and class_id = ${classId}) + n, name
    from unnest(${names}::text[]) with ordinality as t(name, n)`;
  revalidatePath("/", "layout");
  return yes(`${names.length} പേര് ചേർത്തു.`);
}
export async function editStudent(id: string, name: string, roll: number): Promise<Result> {
  const clean = cleanName(name);
  if (!isId(id) || !clean || !Number.isInteger(roll) || roll < 1 || roll > 999) return no("പേരും നമ്പറും ശരിയാക്കൂ.");
  if (!(await auth.classOfStudent(id))) return no("കുട്ടിയെ കണ്ടെത്തിയില്ല.");
  await db()`update students set name = ${clean}, roll = ${roll} where id = ${id}`;
  revalidatePath("/", "layout");
  return yes("സേവ് ചെയ്തു.");
}
/** Clears the PIN and signs the student out everywhere; the next sign-in sets a new one. */
export async function resetPin(id: string): Promise<Result> {
  if (!isId(id) || !(await auth.classOfStudent(id))) return no("കുട്ടിയെ കണ്ടെത്തിയില്ല.");
  await db()`update students set pin_hash = null, pin_version = pin_version + 1 where id = ${id}`;
  await auth.clearAttempts(`pin:${id}`);
  revalidatePath("/", "layout");
  return yes("PIN മായ്ച്ചു. കുട്ടിക്ക് ഇനി പുതിയ PIN ഇടാം.");
}
export async function removeStudent(id: string): Promise<Result> {
  if (!isId(id) || !(await auth.classOfStudent(id))) return no("കുട്ടിയെ കണ്ടെത്തിയില്ല.");
  await db()`delete from students where id = ${id}`;
  revalidatePath("/", "layout");
  redirect("/admin/students");
}

export async function adminMark(id: string, day: string, prayer: string, status: string | null): Promise<Result> {
  if (!isId(id) || !isDay(day) || !isPrayer(prayer) || (status !== null && !isStatus(status))) return no("തെറ്റായ വിവരം.");
  const classId = await auth.classOfStudent(id);
  if (!classId) return no("കുട്ടിയെ കണ്ടെത്തിയില്ല.");
  const s = await getSettings(classId);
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
  const classId = await auth.allowedClass(form.get("classId"));
  if (!classId) return no(NOT_YOURS);
  const title = String(form.get("title") ?? "").trim().slice(0, 80);
  const body = String(form.get("body") ?? "").trim().slice(0, 300);
  const pending = form.get("to") === "pending";
  if (!title || !body) return no("തലക്കെട്ടും സന്ദേശവും എഴുതൂ.");
  let phones = await db()<(Sub & { name: string; id: string })[]>`
    select endpoint, p256dh, p.auth, s.name, s.id from push_subs p join students s on s.id = student_id and active and class_id = ${classId}`;
  if (pending) {
    const { rows, settings } = await getClass(classId);
    const now = Date.now();
    const today = currentDay(now, settings);
    const w = prayerWindows(today, settings);
    const late = new Set(rows.filter((r) => PRAYERS.some((p) => now >= w[p].start && !r.records[today]?.[p])).map((r) => r.id));
    phones = phones.filter((p) => late.has(p.id)) as typeof phones;
  }
  const jobs = groupByPhone([...phones]).map(({ sub }) => ({ sub, message: { title, body, url: "/" } }));
  if (!jobs.length) return no("അറിയിപ്പ് ഓൺ ആക്കിയ ഫോണുകൾ ഇല്ല.");
  const r = await sendAll(jobs, 12 * 3600);
  await db()`insert into notif_log (class_id, key, title, body, sent, failed) values (${classId}, ${`broadcast:${randomUUID()}`}, ${title}, ${body}, ${r.sent}, ${r.failed})`;
  revalidatePath("/admin/notify");
  return yes(`${r.sent} ഫോണിലേക്ക് അയച്ചു.${r.failed ? ` ${r.failed} എണ്ണം എത്തിയില്ല.` : ""}`);
}

export async function saveSettings(_: Result | null, form: FormData): Promise<Result> {
  const classId = await auth.allowedClass(form.get("classId"));
  if (!classId) return no(NOT_YOURS);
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
  try {
    await sql`update classes set class_name = ${className}, class_code = ${classCode}, start_date = ${startDate}::date,
    place = ${place.name}, lat = ${place.lat}, lng = ${place.lng}, offsets = ${sql.json(offsets)}, edit_days = ${editDays},
    show_leaderboard = ${form.get("showLeaderboard") === "on"}, allow_excused = ${form.get("allowExcused") === "on"}
    where id = ${classId}`;
  } catch (e) {
    if (taken(e, "classes_class_code_key")) return no("ഈ ക്ലാസ് കോഡ് പറ്റില്ല. വേറൊരു 6 അക്കം നൽകൂ.");
    throw e;
  }
  revalidatePath("/", "layout");
  return yes("സേവ് ചെയ്തു.");
}

/** Changes the password of whoever is signed in, whichever class they are looking at. */
export async function changeAdminPassword(_: Result | null, form: FormData): Promise<Result> {
  const me = await auth.requireAdmin();
  const next = String(form.get("next") ?? "");
  if (next.length < 8 || next.length > 200) return no("പുതിയ പാസ്‌വേഡ് 8 അക്ഷരമെങ്കിലും വേണം.");
  if (!(await auth.allowAttempt(`admin:change:${me.id}`, 10))) return no("10 മിനിറ്റ് കഴിഞ്ഞ് ശ്രമിക്കൂ.");
  const [t] = await db()`select password_hash from teachers where id = ${me.id}`;
  if (!(await auth.checkSecret(String(form.get("current") ?? "").slice(0, 200), t.password_hash))) return no("ഇപ്പോഴത്തെ പാസ്‌വേഡ് ശരിയല്ല.");
  const [u] = await db()`update teachers set password_hash = ${await auth.hashSecret(next)}, version = version + 1 where id = ${me.id} returning version`;
  await auth.signInAdmin(me.id, u.version, me.classId);
  return yes("പാസ്‌വേഡ് മാറ്റി. മറ്റു ഫോണുകളിൽ വീണ്ടും ലോഗിൻ ചെയ്യണം.");
}

/** Chooses which class the dashboard shows. */
export async function openClass(classId: number) {
  const me = await auth.requireAdmin();
  const id = await auth.allowedClass(classId);
  if (id) await auth.signInAdmin(me.id, me.version, id);
  revalidatePath("/admin", "layout");
  redirect(id ? "/admin" : "/admin/classes");
}

// ---- Super admin only ----------------------------------------------------
export type Created = Result & { login?: { name: string; username: string; password: string } };
const newPassword = () => randomBytes(9).toString("base64url");

/** Adds a class, with a new teacher or for one who already has a login. */
export async function addClass(_: Created | null, form: FormData): Promise<Created> {
  await auth.requireSuper();
  const className = cleanName(form.get("className"));
  const startDate = form.get("startDate");
  const place = PLACES.find((p) => p.name === form.get("place"));
  const teacher = String(form.get("teacher") ?? "");
  if (!className || !place || !isDay(startDate)) return no("എല്ലാ കോളവും പൂരിപ്പിക്കൂ.");
  const name = cleanName(form.get("name"));
  const username = cleanUsername(form.get("username"));
  const fresh = teacher === "new";
  if (fresh && !name) return no("ഉസ്താദിന്റെ പേര് എഴുതൂ.");
  if (fresh && !isUsername(username)) return no("യൂസർനെയിം ഇംഗ്ലീഷിൽ, 3 മുതൽ 30 അക്ഷരം വരെ. സ്പേസ് പാടില്ല.");
  if (!fresh && !isId(teacher)) return no("ഉസ്താദിനെ തിരഞ്ഞെടുക്കൂ.");
  const password = newPassword();
  const hash = fresh ? await auth.hashSecret(password) : "";
  try {
    await db().begin(async (tx) => {
      const [t] = fresh
        ? await tx`insert into teachers (username, name, password_hash) values (${username}, ${name}, ${hash}) returning id`
        : await tx`select id from teachers where id = ${teacher}`;
      await tx`insert into classes (teacher_id, class_name, class_code, start_date, place, lat, lng)
        values (${t.id}, ${className}, ${String(randomInt(100_000, 1_000_000))}, ${startDate}::date, ${place.name}, ${place.lat}, ${place.lng})`;
    });
  } catch (e) {
    if (taken(e, "teachers_username_key")) return no("ഈ യൂസർനെയിം വേറൊരാൾക്ക് ഉണ്ട്. മറ്റൊന്ന് നൽകൂ.");
    if (taken(e, "classes_class_code_key")) return no("ഒന്നുകൂടി ശ്രമിക്കൂ.");
    throw e;
  }
  revalidatePath("/admin", "layout");
  return { ...yes(`${className} ചേർത്തു.`), login: fresh ? { name, username, password } : undefined };
}

/** Gives a teacher a new password and signs them out everywhere. */
export async function resetTeacherPassword(id: string): Promise<Created> {
  const me = await auth.requireSuper();
  if (!isId(id) || id === me.id) return no("സ്വന്തം പാസ്‌വേഡ് സെറ്റിങ്സിൽ മാറ്റാം.");
  const password = newPassword();
  const [t] = await db()<{ name: string; username: string }[]>`
    update teachers set password_hash = ${await auth.hashSecret(password)}, version = version + 1
    where id = ${id} and not is_super returning name, username`;
  if (!t) return no("ഉസ്താദിനെ കണ്ടെത്തിയില്ല.");
  await auth.clearAttempts(`admin:user:${t.username}`);
  return { ...yes("പുതിയ പാസ്‌വേഡ് ആയി."), login: { ...t, password } };
}
