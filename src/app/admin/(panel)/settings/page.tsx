import { PasswordForm, SettingsForm } from "@/components/admin-ui";
import { requireAdmin } from "@/lib/auth";
import { PRAYERS, PRAYER_ML } from "@/lib/challenge";
import { getSettings } from "@/lib/data";
import { PLACES, clock, istDay, prayerWindows } from "@/lib/times";

const requestTime = () => Date.now();

export default async function SettingsPage() {
  await requireAdmin(); // layouts can be skipped by a crafted request, pages cannot
  const s = await getSettings();
  const w = prayerWindows(istDay(requestTime()), s);
  const times = PRAYERS.map((p) => ({ key: p as (typeof PRAYERS)[number] | "sunrise", label: PRAYER_ML[p], time: clock(w[p].start) }));
  times.splice(1, 0, { key: "sunrise", label: "സൂര്യോദയം", time: clock(w.fajr.end) });
  return <div className="mx-auto max-w-2xl space-y-4"><SettingsForm s={s} places={PLACES.map((p) => p.name)} times={times} /><PasswordForm /></div>;
}
