import { InstallPopup } from "@/components/install-popup";
import { BottomNav } from "@/components/nav";
import { requireStudent } from "@/lib/auth";
import { getSettings } from "@/lib/data";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const { me } = await requireStudent();
  const { showLeaderboard, classCode } = await getSettings(me.classId);
  return (
    <>
      <InstallPopup classCode={classCode} />
      <main className="mx-auto max-w-md pb-28">{children}</main>
      <BottomNav leaderboard={showLeaderboard} />
    </>
  );
}
