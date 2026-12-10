// Creates tables, the first class with its super admin, and the per-minute push cron. Safe to run again.
//   node --env-file=.env.local scripts/setup-db.mjs [--start 2026-12-11] [--username admin] [--url https://app.example]
import { randomBytes, randomInt, scryptSync } from "node:crypto";
import { readFileSync } from "node:fs";
import postgres from "postgres";

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : undefined; };
const need = (n) => { if (!process.env[n]) throw new Error(`${n} is not set`); return process.env[n]; };

const u = new URL(need("POSTGRES_URL_NON_POOLING"));
u.search = "";
const sql = postgres(u.href, { ssl: "require", max: 1, onnotice: false });

await sql.unsafe(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
console.log("schema ok");

const [existing] = await sql`select count(*)::int as n from classes`;
if (!existing.n) {
  const tomorrow = new Date(Date.now() + 5.5 * 3.6e6 + 864e5).toISOString().slice(0, 10);
  const start = arg("start") ?? tomorrow;
  const username = arg("username") ?? "admin";
  const code = String(randomInt(100000, 1000000));
  const password = randomBytes(9).toString("base64url");
  const salt = randomBytes(16).toString("base64url");
  const hash = `${salt}.${scryptSync(password + need("SESSION_SECRET"), salt, 32).toString("base64url")}`;
  await sql.begin(async (tx) => {
    const [t] = await tx`insert into teachers (username, name, password_hash, is_super) values (${username}, 'ഉസ്താദ്', ${hash}, true) returning id`;
    await tx`insert into classes (teacher_id, class_code, start_date) values (${t.id}, ${code}, ${start})`;
  });
  console.log(`start date:     ${start}\nclass code:     ${code}\nusername:       ${username}\nadmin password: ${password}\n(the password is shown only once)`);
} else {
  const supers = await sql`select username from teachers where is_super`;
  console.log(`${existing.n} class(es) already exist, left unchanged. Super admin: ${supers.map((t) => t.username).join(", ")}`);
}

const url = arg("url");
if (url) {
  await sql`create extension if not exists pg_cron with schema pg_catalog`;
  await sql`create extension if not exists pg_net`;
  for (const [name, value] of [["app_url", url.replace(/\/$/, "")], ["cron_secret", need("CRON_SECRET")]]) {
    const [s] = await sql`select id from vault.secrets where name = ${name}`;
    if (s) await sql`select vault.update_secret(${s.id}, ${value})`;
    else await sql`select vault.create_secret(${value}, ${name})`;
  }
  await sql.unsafe(`select cron.schedule('niskaram-tick', '* * * * *', $$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'app_url') || '/api/cron/tick',
      headers := jsonb_build_object('content-type', 'application/json', 'authorization',
        'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
      body := '{}'::jsonb,
      timeout_milliseconds := 30000)
  $$)`);
  await sql.unsafe(`select cron.schedule('niskaram-cleanup', '30 20 * * *', $$
    delete from cron.job_run_details where end_time < now() - interval '2 days';
    delete from rate_limits where until < now()
  $$)`);
  console.log(`push cron -> ${url}`);
}
await sql.end();
