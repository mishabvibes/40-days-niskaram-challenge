import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { isPushEndpoint } from "@/lib/push";

const key = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max && /^[\w+/=-]+$/.test(v);

// One phone's subscription covers every child signed in on it.
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });
  const body = await req.json().catch(() => null);
  const { endpoint, keys, old } = body ?? {};
  if (!isPushEndpoint(endpoint) || !key(keys?.p256dh, 200) || !key(keys?.auth, 100)) {
    return new Response("Bad request", { status: 400 });
  }
  const ids = session.all.map((s) => s.id);
  await db().begin(async (tx) => {
    await tx`delete from push_subs where endpoint = ${endpoint}`;
    if (typeof old === "string") await tx`delete from push_subs where endpoint = ${old} and student_id = any(${ids}::uuid[])`;
    await tx`insert into push_subs (endpoint, student_id, p256dh, auth)
      select ${endpoint}, unnest(${ids}::uuid[]), ${keys.p256dh}, ${keys.auth}`;
  });
  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  const body = await req.json().catch(() => null);
  if (typeof body?.endpoint !== "string") return new Response("Bad request", { status: 400 });
  // Knowing the unguessable endpoint proves it is this phone.
  await db()`delete from push_subs where endpoint = ${body.endpoint}`;
  return Response.json({ ok: true });
}
