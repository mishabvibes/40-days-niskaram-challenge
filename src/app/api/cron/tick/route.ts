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

/** shared: the phone also has a child in another class */
type Phone = Sub & { name: string; shared: boolean };

async function recipients(classId: number, e: PushEvent): Promise<Phone[]> {
  const sql = db();
  const shared = sql`exists(select 1 from push_subs q join students o on o.id = q.student_id and o.active
    where q.endpoint = p.endpoint and o.class_id <> ${classId}) as shared`;
  if (e.kind === "adhan") {
    return sql<Phone[]>`select endpoint, p256dh, p.auth, name, ${shared} from push_subs p join students s on s.id = student_id and active and class_id = ${classId} order by roll`;
  }
  const prayers = e.prayer ? [e.prayer] : [...PRAYERS];
  return sql<Phone[]>`
    select endpoint, p256dh, p.auth, name, ${shared} from push_subs p join students s on s.id = student_id and active and class_id = ${classId}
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

async function tick(classId: number, now: number) {
  const settings = await getSettings(classId);
  const done = [];
  for (const e of dueEvents(now, settings.startDate, settings)) {
    const end = e.prayer ? clock(prayerWindows(e.day, settings)[e.prayer].end) : "";
    const sample = compose(e, ["…"], end);
    // Claiming the key first makes overlapping or repeated ticks harmless.
    const claimed = await db()`
      insert into notif_log (class_id, key, title, body) values (${classId}, ${e.key}, ${sample.title}, ${sample.body})
      on conflict do nothing returning key`;
    if (!claimed.length) continue;
    const phones = await recipients(classId, e);
    const shared = new Set(phones.filter((p) => p.shared).map((p) => p.endpoint));
    const jobs = groupByPhone(phones).map(({ sub, names }) => {
      const tag = e.prayer ?? "report";
      // A reminder names the children, so one class's must not replace another's on the same phone
      const own = e.kind !== "adhan" && shared.has(sub.endpoint);
      return { sub, message: { ...compose(e, names, end), tag: own ? `${tag}:${classId}` : tag } };
    });
    const result = await sendAll(jobs, 20 * 60);
    await db()`update notif_log set sent = ${result.sent}, failed = ${result.failed} where class_id = ${classId} and key = ${e.key}`;
    done.push({ classId, key: e.key, ...result });
  }
  return done;
}

export async function POST(req: Request) {
  if (!authorized(req)) return new Response("Unauthorized", { status: 401 });
  const now = Date.now();
  const classes = await db()<{ id: number }[]>`select id from classes order by id`;
  // Side by side, so one class's trouble doesn't hold up the others
  const results = await Promise.allSettled(classes.map((c) => tick(c.id, now)));
  results.forEach((r, i) => { if (r.status === "rejected") console.error("tick failed for class", classes[i].id, r.reason); });
  return Response.json({ ok: results.every((r) => r.status === "fulfilled"), done: results.flatMap((r) => (r.status === "fulfilled" ? r.value : [])) });
}
