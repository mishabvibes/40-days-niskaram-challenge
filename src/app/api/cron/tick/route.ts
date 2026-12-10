import { timingSafeEqual } from "node:crypto";
import { PRAYERS, PRAYER_ML } from "@/lib/challenge";
import { getSettings } from "@/lib/data";
import { db } from "@/lib/db";
import { groupByPhone, sendAll, type Sub } from "@/lib/push";
import { REMIND_BEFORE_MIN, clock, dueEvents, prayerWindows, type PushEvent } from "@/lib/times";

export const maxDuration = 60;

function authorized(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return given.length === want.length && timingSafeEqual(given, want);
}

type Phone = Sub & { name: string };

async function recipients(e: PushEvent): Promise<Phone[]> {
  const sql = db();
  if (e.kind === "adhan") {
    return sql<Phone[]>`select endpoint, p256dh, p.auth, name from push_subs p join students s on s.id = student_id and active order by roll`;
  }
  const prayers = e.prayer ? [e.prayer] : [...PRAYERS];
  return sql<Phone[]>`
    select endpoint, p256dh, p.auth, name from push_subs p join students s on s.id = student_id and active
    where (select count(*) from records r where r.student_id = s.id and r.day = ${e.day}::date
      and r.prayer = any(${prayers}::text[])) < ${prayers.length} order by roll`;
}

function compose(e: PushEvent, names: string[], endClock: string) {
  const who = names.join(", ");
  if (e.kind === "report") {
    return { title: "📋 ഇന്നത്തെ റിപ്പോർട്ട് ബാക്കിയുണ്ട്", body: `${who} — ഇന്നത്തെ അഞ്ച് നിസ്കാരവും അടയാളപ്പെടുത്തൂ.`, url: "/" };
  }
  const p = PRAYER_ML[e.prayer!];
  return e.kind === "adhan"
    ? { title: `🕌 ${p} നിസ്കാര സമയമായി`, body: `${endClock} വരെ സമയമുണ്ട്. നിസ്കരിച്ച ശേഷം അടയാളപ്പെടുത്തൂ.`, url: `/?p=${e.prayer}` }
    : { title: `⏳ ${p} സമയം തീരാറായി`, body: `${who} — നിസ്കരിച്ചോ? ഇനി ${REMIND_BEFORE_MIN} മിനിറ്റിൽ താഴെ മാത്രം.`, url: `/?p=${e.prayer}` };
}

export async function POST(req: Request) {
  if (!authorized(req)) return new Response("Unauthorized", { status: 401 });
  const settings = await getSettings();
  const done = [];
  for (const e of dueEvents(Date.now(), settings.startDate, settings)) {
    const end = e.prayer ? clock(prayerWindows(e.day, settings)[e.prayer].end) : "";
    const sample = compose(e, ["…"], end);
    // Claiming the key first makes overlapping or repeated ticks harmless.
    const claimed = await db()`
      insert into notif_log (key, title, body) values (${e.key}, ${sample.title}, ${sample.body})
      on conflict do nothing returning key`;
    if (!claimed.length) continue;
    const jobs = groupByPhone(await recipients(e)).map(({ sub, names }) => ({
      sub, message: { ...compose(e, names, end), tag: e.prayer ?? "report" },
    }));
    const result = await sendAll(jobs, 20 * 60);
    await db()`update notif_log set sent = ${result.sent}, failed = ${result.failed} where key = ${e.key}`;
    done.push({ key: e.key, ...result });
  }
  return Response.json({ ok: true, done });
}
