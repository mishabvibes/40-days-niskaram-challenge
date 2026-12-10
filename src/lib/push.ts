import "server-only";
import { WebPushError, sendNotification } from "web-push";
import { db } from "./db";

export type Sub = { endpoint: string; p256dh: string; auth: string };
export type Message = { title: string; body: string; url?: string; tag?: string };

// Subscriptions come from browsers, so only real push services may be called.
const HOSTS = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/];
export function isPushEndpoint(v: unknown): v is string {
  if (typeof v !== "string" || v.length > 1000) return false;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && !u.port && !u.username && HOSTS.some((h) => h.test(u.hostname));
  } catch {
    return false;
  }
}

/** Sends in small batches and forgets phones that have unsubscribed. */
export async function sendAll(jobs: { sub: Sub; message: Message }[], ttlSeconds: number) {
  const vapidDetails = {
    subject: process.env.VAPID_SUBJECT!,
    publicKey: process.env.NEXT_PUBLIC_VAPID_KEY!,
    privateKey: process.env.VAPID_PRIVATE_KEY!,
  };
  let sent = 0, failed = 0;
  const gone: string[] = [];
  for (let i = 0; i < jobs.length; i += 20) {
    await Promise.all(jobs.slice(i, i + 20).map(async ({ sub, message }) => {
      try {
        await sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify(message),
          { vapidDetails, TTL: ttlSeconds, urgency: "high", timeout: 10_000 },
        );
        sent++;
      } catch (e) {
        failed++;
        const code = e instanceof WebPushError ? e.statusCode : 0;
        if (code === 404 || code === 410) gone.push(sub.endpoint);
        else console.error("push failed", code, e instanceof Error ? e.message : e);
      }
    }));
  }
  if (gone.length) await db()`delete from push_subs where endpoint = any(${gone}::text[])`;
  return { sent, failed };
}

/** One entry per phone, with the names of every child on it. */
export function groupByPhone<T extends Sub & { name: string }>(rows: T[]) {
  const map = new Map<string, { sub: Sub; names: string[] }>();
  for (const r of rows) {
    const g = map.get(r.endpoint);
    if (g) g.names.push(r.name);
    else map.set(r.endpoint, { sub: r, names: [r.name] });
  }
  return [...map.values()];
}
