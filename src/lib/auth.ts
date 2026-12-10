import "server-only";
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";

const STUDENT = "nk_student";
const CLASS = "nk_class";
const ADMIN = "nk_admin";
const DAY = 86_400;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET is missing");
  return s;
}

const mac = (purpose: string, body: string) =>
  createHmac("sha256", secret()).update(`${purpose}:${body}`).digest();

function seal(purpose: string, data: object, maxAge: number) {
  const body = Buffer.from(JSON.stringify({ ...data, exp: Date.now() + maxAge * 1000 })).toString("base64url");
  return `${body}.${mac(purpose, body).toString("base64url")}`;
}
function open<T>(purpose: string, token: string | undefined): T | null {
  const [body, sig] = token?.split(".") ?? [];
  if (!body || !sig) return null;
  const given = Buffer.from(sig, "base64url");
  const want = mac(purpose, body);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return null;
  const data = JSON.parse(Buffer.from(body, "base64url").toString());
  return data.exp > Date.now() ? data : null;
}

async function setCookie(name: string, value: string, maxAge: number) {
  (await cookies()).set(name, value, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge,
  });
}

const derive = (text: string, salt: string) =>
  new Promise<Buffer>((ok, no) => scrypt(text + secret(), salt, 32, (e, k) => (e ? no(e) : ok(k))));

export async function hashSecret(text: string) {
  const salt = randomBytes(16).toString("base64url");
  return `${salt}.${(await derive(text, salt)).toString("base64url")}`;
}
export async function checkSecret(text: string, stored: string) {
  const [salt, hash] = stored.split(".");
  const want = Buffer.from(hash, "base64url");
  return timingSafeEqual(await derive(text, salt), want);
}

// ---- Rate limiting -------------------------------------------------------
export async function clientIp() {
  return (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "local";
}
/** Counts this attempt; false once `max` attempts were used in the 10-minute window. */
export async function allowAttempt(key: string, max: number) {
  const [row] = await db()`
    insert into rate_limits (key, fails, until) values (${key}, 1, now() + interval '10 minutes')
    on conflict (key) do update set
      fails = case when rate_limits.until < now() then 1 else rate_limits.fails + 1 end,
      until = case when rate_limits.until < now() then excluded.until else rate_limits.until end
    returning fails`;
  return row.fails <= max;
}
export const clearAttempts = (key: string) => db()`delete from rate_limits where key = ${key}`;

// ---- Class gate: the list of children's names is only shown after the code ---
export async function grantClass(code: string) {
  await setCookie(CLASS, seal("class", { code }, 120 * DAY), 120 * DAY);
}
export async function hasClassAccess() {
  const c = open<{ code: string }>("class", (await cookies()).get(CLASS)?.value);
  if (!c) return false;
  const [s] = await db()`select class_code from settings`;
  return s?.class_code === c.code;
}

// ---- Students: one phone can hold several children -----------------------
type StudentToken = { ids: [string, number][]; active: string };
export type Me = { id: string; name: string; roll: number; pinVersion: number };

export const getSession = cache(async (): Promise<{ me: Me; all: Me[] } | null> => {
  const t = open<StudentToken>("student", (await cookies()).get(STUDENT)?.value);
  if (!t?.ids.length) return null;
  const rows = await db()<Me[]>`
    select id, name, roll, pin_version as "pinVersion" from students
    where active and id = any(${t.ids.map((x) => x[0])}::uuid[]) order by roll`;
  const all = rows.filter((r) => t.ids.some(([id, v]) => id === r.id && v === r.pinVersion));
  const me = all.find((s) => s.id === t.active) ?? all[0];
  return me ? { me, all } : null;
});

async function saveStudents(all: Pick<Me, "id" | "pinVersion">[], active: string) {
  const data: StudentToken = { ids: all.map((s) => [s.id, s.pinVersion]), active };
  await setCookie(STUDENT, seal("student", data, 120 * DAY), 120 * DAY);
}
export async function signInStudent(s: Pick<Me, "id" | "pinVersion">) {
  const others = (await getSession())?.all.filter((x) => x.id !== s.id) ?? [];
  await saveStudents([...others.slice(-7), s], s.id);
}
export async function switchStudent(id: string) {
  const s = await getSession();
  if (s?.all.some((x) => x.id === id)) await saveStudents(s.all, id);
}
export async function signOutStudent() {
  const s = await getSession();
  const rest = s?.all.filter((x) => x.id !== s.me.id) ?? [];
  if (rest.length) await saveStudents(rest, rest[0].id);
  else (await cookies()).delete(STUDENT);
}
export async function requireStudent() {
  return (await getSession()) ?? redirect("/login");
}

// ---- Admin ---------------------------------------------------------------
export async function signInAdmin(version: number) {
  await setCookie(ADMIN, seal("admin", { v: version }, 30 * DAY), 30 * DAY);
}
export async function signOutAdmin() {
  (await cookies()).delete(ADMIN);
}
export const isAdmin = cache(async () => {
  const t = open<{ v: number }>("admin", (await cookies()).get(ADMIN)?.value);
  if (!t) return false;
  const [s] = await db()`select admin_version from settings`;
  return s?.admin_version === t.v;
});
export async function requireAdmin() {
  if (!(await isAdmin())) redirect("/admin/login");
}
