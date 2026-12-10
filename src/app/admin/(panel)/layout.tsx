import Link from "next/link";
import { adminLogout } from "@/app/actions/admin";
import { AdminNav } from "@/components/admin-ui";
import { requireAdmin } from "@/lib/auth";
import { TOTAL_DAYS, dayNumber } from "@/lib/challenge";
import { getSettings } from "@/lib/data";
import { currentDay } from "@/lib/times";

const requestTime = () => Date.now();

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { classId, classes, isSuper } = await requireAdmin();
  const here = classes.find((c) => c.id === classId);
  const s = await getSettings(classId);
  const n = dayNumber(s.startDate, currentDay(requestTime(), s));
  return (
    <>
      <header className="no-print bg-forest pt-[env(safe-area-inset-top)] text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3">
          <div><h1 className="text-xl font-extrabold">{s.className}</h1><p className="text-sm text-kasavu-pale">{here && !here.mine && `${here.teacher}, `}{n < 1 ? `തുടങ്ങാൻ ${1 - n} ദിവസം` : n > TOTAL_DAYS ? "ചലഞ്ച് കഴിഞ്ഞു" : `ദിവസം ${n} / 40`}</p></div>
          <AdminNav />
          <div className="flex items-center">
            {(isSuper || classes.length > 1) && <Link href="/admin/classes" className="btn px-2 text-kasavu-pale">ക്ലാസുകൾ</Link>}
            <form action={adminLogout}><button className="btn px-2 text-kasavu-pale">ലോഗൗട്ട്</button></form>
          </div>
        </div>
      </header>
      <div className="kasavu no-print" />
      <main className="mx-auto max-w-6xl p-4 pb-28 lg:pb-10">{children}</main>
    </>
  );
}
