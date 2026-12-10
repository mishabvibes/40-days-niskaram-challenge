import { BroadcastForm } from "@/components/admin-ui";
import { requireAdmin } from "@/lib/auth";
import { getClass } from "@/lib/data";
import { db } from "@/lib/db";
import { clock, istDay, shortDate } from "@/lib/times";

export default async function NotifyPage() {
  const { classId } = await requireAdmin(); // layouts can be skipped by a crafted request, pages cannot
  const [{ rows }, log] = await Promise.all([
    getClass(classId),
    db()<{ key: string; title: string; sent: number | null; failed: number | null; at: Date }[]>`
      select key, title, sent, failed, created_at as at from notif_log where class_id = ${classId} order by created_at desc limit 25`,
  ]);
  const off = rows.filter((r) => !r.hasPush).sort((a, b) => a.roll - b.roll);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <BroadcastForm classId={classId} />
      <section className="card">
        <h2 className="text-lg font-bold">തനിയെ പോകുന്ന അറിയിപ്പുകൾ</h2>
        <ul className="mt-1 list-disc space-y-1 pl-5"><li>ഓരോ നിസ്കാര സമയമാകുമ്പോഴും, എല്ലാവർക്കും</li><li>സമയം തീരുന്നതിന് 25 മിനിറ്റ് മുമ്പ്, അടയാളപ്പെടുത്താത്തവർക്ക് (ഇശാ ഒഴികെ)</li><li>രാത്രി 9:15-ന്, അന്നത്തെ റിപ്പോർട്ട് ബാക്കിയുള്ളവർക്ക്</li></ul>
      </section>
      {off.length > 0 && <section className="card"><h2 className="text-lg font-bold">അറിയിപ്പ് ഓൺ ആക്കാത്തവർ ({off.length})</h2><p>{off.map((r) => r.name).join(", ")}</p></section>}
      <section className="card">
        <h2 className="text-lg font-bold">അവസാനം അയച്ചവ</h2>
        {!log.length && <p className="text-soft">ഇതുവരെ ഒന്നും അയച്ചിട്ടില്ല.</p>}
        <ul className="divide-y divide-line">
          {log.map((l) => (
            <li key={l.key} className="flex items-baseline justify-between gap-3 py-2"><span>{l.title}<span className="block text-sm text-soft">{shortDate(istDay(l.at.getTime()))}, {clock(l.at.getTime())}</span></span><span className="shrink-0 text-right text-sm tabular-nums">{l.sent ?? "–"} എത്തി{l.failed ? <span className="block text-missed">{l.failed} പരാജയം</span> : null}</span></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
