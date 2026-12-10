"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as auth from "@/lib/auth";
import { isDay, isPrayer, isStatus } from "@/lib/challenge";
import { getSettings } from "@/lib/data";
import { db } from "@/lib/db";
import { markError } from "@/lib/times";

export type Result = { ok: true } | { ok: false; error: string };
const no = (error: string): Result => ({ ok: false, error });
const isPin = (v: unknown): v is string => typeof v === "string" && /^\d{4}$/.test(v);
const isId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
const TOO_MANY = "കുറേ തവണ തെറ്റി. 10 മിനിറ്റ് കഴിഞ്ഞ് ശ്രമിക്കൂ.";

export async function enterClass(code: string): Promise<Result> {
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) return no("6 അക്ക കോഡ് നൽകൂ.");
  const key = `class:${await auth.clientIp()}`;
  if (!(await auth.allowAttempt(key, 30))) return no(TOO_MANY);
  const [found] = await db()`select 1 from classes where class_code = ${code}`;
  if (!found) return no("ക്ലാസ് കോഡ് ശരിയല്ല. ഗ്രൂപ്പിൽ നോക്കൂ.");
  await auth.clearAttempts(key);
  await auth.grantClass(code);
  revalidatePath("/login");
  return { ok: true };
}

/** First sign-in creates the PIN; later ones must match it. */
export async function signIn(id: string, pin: string, creating: boolean): Promise<Result> {
  if (!isId(id) || !isPin(pin)) return no("4 അക്ക PIN നൽകൂ.");
  const granted = await auth.grantedClass();
  if (!granted) return no("ക്ലാസ് കോഡ് വീണ്ടും നൽകൂ.");
  const key = `pin:${id}`;
  if (!(await auth.allowAttempt(key, 5))) return no(TOO_MANY);
  const [s] = await db()<{ id: string; pinHash: string | null; pinVersion: number }[]>`
    select id, pin_hash as "pinHash", pin_version as "pinVersion" from students where id = ${id} and active and class_id = ${granted.id}`;
  if (!s) return no("പേര് കണ്ടെത്തിയില്ല.");
  if (creating) {
    const hash = await auth.hashSecret(pin);
    const set = await db()`update students set pin_hash = ${hash} where id = ${id} and pin_hash is null returning id`;
    if (!set.length) return no("ഈ പേരിൽ PIN നേരത്തെ ഉണ്ട്. ഉസ്താദിനോട് ചോദിക്കൂ.");
  } else if (!s.pinHash) {
    return no("PIN പുതുക്കിയിട്ടുണ്ട്. പേജ് വീണ്ടും തുറക്കൂ.");
  } else if (!(await auth.checkSecret(pin, s.pinHash))) {
    return no("PIN ശരിയല്ല. വീണ്ടും ശ്രമിക്കൂ.");
  }
  await auth.clearAttempts(key);
  await auth.signInStudent(s);
  return { ok: true };
}

export async function markPrayer(studentId: string, day: string, prayer: string, status: string | null): Promise<Result> {
  const session = await auth.getSession();
  if (!session) return no("വീണ്ടും ലോഗിൻ ചെയ്യൂ.");
  // The screen names the child it shows, so a switch in another tab can't misfile a mark.
  const child = session.all.find((s) => s.id === studentId);
  if (!child) return no("വീണ്ടും ലോഗിൻ ചെയ്യൂ.");
  if (!isDay(day) || !isPrayer(prayer) || (status !== null && !isStatus(status))) return no("തെറ്റായ വിവരം.");
  const error = markError(await getSettings(child.classId), Date.now(), day, prayer, status);
  if (error) return no(error);
  // A mark the teacher set stays until the teacher clears it.
  const saved = status === null
    ? await db()`delete from records where student_id = ${studentId} and day = ${day}::date and prayer = ${prayer} and not by_admin returning 1`
    : await db()`
        insert into records (student_id, day, prayer, status) values (${studentId}, ${day}::date, ${prayer}, ${status})
        on conflict (student_id, day, prayer) do update set status = excluded.status, updated_at = now()
        where not records.by_admin returning 1`;
  if (!saved.length && status !== null) return no("ഇത് ഉസ്താദ് തിരുത്തിയതാണ്. മാറ്റാൻ ഉസ്താദിനോട് പറയൂ.");
  if (!saved.length) {
    const [left] = await db()`select 1 from records where student_id = ${studentId} and day = ${day}::date and prayer = ${prayer}`;
    if (left) return no("ഇത് ഉസ്താദ് തിരുത്തിയതാണ്. മാറ്റാൻ ഉസ്താദിനോട് പറയൂ.");
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function changePin(current: string, next: string): Promise<Result> {
  const session = await auth.getSession();
  if (!session) return no("വീണ്ടും ലോഗിൻ ചെയ്യൂ.");
  if (!isPin(current) || !isPin(next)) return no("4 അക്ക PIN നൽകൂ.");
  const { id } = session.me;
  if (!(await auth.allowAttempt(`pin:${id}`, 5))) return no(TOO_MANY);
  const [s] = await db()`select pin_hash from students where id = ${id}`;
  if (!s?.pin_hash || !(await auth.checkSecret(current, s.pin_hash))) return no("പഴയ PIN ശരിയല്ല.");
  const [u] = await db()<{ id: string; pinVersion: number }[]>`
    update students set pin_hash = ${await auth.hashSecret(next)}, pin_version = pin_version + 1
    where id = ${id} returning id, pin_version as "pinVersion"`;
  await auth.clearAttempts(`pin:${id}`);
  await auth.signInStudent(u);
  return { ok: true };
}

export async function switchTo(id: string) {
  if (isId(id)) await auth.switchStudent(id);
  redirect("/");
}

export async function signOut(endpoint: string | null) {
  const session = await auth.getSession();
  if (session && typeof endpoint === "string") {
    await db()`delete from push_subs where endpoint = ${endpoint} and student_id = ${session.me.id}`;
  }
  await auth.signOutStudent();
  redirect("/login");
}
