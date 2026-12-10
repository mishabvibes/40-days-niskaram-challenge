import { headers } from "next/headers";
import Link from "next/link";
import { AddStudents, ShareText } from "@/components/admin-ui";
import { requireAdmin } from "@/lib/auth";
import { Bell, Chevron, Lock } from "@/components/icons";
import { getClass } from "@/lib/data";

export default async function StudentsPage() {
  const { classId } = await requireAdmin(); // layouts can be skipped by a crafted request, pages cannot
  const { rows, settings } = await getClass(classId);
  const roster = [...rows].sort((a, b) => a.roll - b.roll);
  const host = (await headers()).get("host");
  const link = `https://${host}/login?c=${settings.classCode}`;
  const invite = ["🕌 *40 ദിവസം നിസ്കാര ചലഞ്ച്*", "", "ഈ ലിങ്ക് തുറന്ന് നിങ്ങളുടെ പേര് തിരഞ്ഞെടുത്ത് 4 അക്ക PIN ഇടൂ:", link, "", `ക്ലാസ് കോഡ്: ${settings.classCode}`, "", "📲 ആപ്പ് ആയി ഇൻസ്റ്റാൾ ചെയ്ത് അറിയിപ്പ് ഓൺ ആക്കാൻ മറക്കരുത്.", "iPhone: Safari → Share → Add to Home Screen"].join("\n");
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <AddStudents classId={classId} empty={!rows.length} />
      {rows.length > 0 && (
        <>
          <section className="card space-y-2"><h2 className="text-lg font-bold">രക്ഷിതാക്കൾക്ക് ലിങ്ക്</h2><p className="break-all rounded-xl bg-mist px-3 py-2">{link}</p><ShareText text={invite} label="WhatsApp-ൽ അയക്കൂ" /></section>
          <section className="card">
            <h2 className="text-lg font-bold">{rows.length} കുട്ടികൾ</h2>
            <ul className="divide-y divide-line">
              {roster.map((r) => (
                <li key={r.id}>
                  <Link href={`/admin/students/${r.id}`} className="flex min-h-14 items-center gap-3 py-2">
                    <span className="w-7 text-center text-soft tabular-nums">{r.roll}</span>
                    <span className="min-w-0 flex-1 leading-snug"><b>{r.name}</b><span className="block text-sm text-soft">{r.hasPin ? `${r.stats.keptDays} ദിവസം, ${r.stats.points} പോയിന്റ്` : "ആപ്പിൽ കയറിയിട്ടില്ല"}</span></span>
                    {r.hasPin && <span title="PIN ഇട്ടു" className="text-leaf"><Lock className="size-5" /><span className="sr-only">PIN ഇട്ടു</span></span>}
                    {r.hasPush && <span title="അറിയിപ്പ് ഓൺ" className="text-leaf"><Bell className="size-5" /><span className="sr-only">അറിയിപ്പ് ഓൺ</span></span>}
                    <Chevron className="size-5 text-soft" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
