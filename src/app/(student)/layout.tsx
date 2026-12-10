import { BottomNav } from "@/components/nav";
import { requireStudent } from "@/lib/auth";
import { getSettings } from "@/lib/data";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  await requireStudent();
  const { showLeaderboard } = await getSettings();
  return (
    <>
      <main className="mx-auto max-w-md pb-28">{children}</main>
      <BottomNav leaderboard={showLeaderboard} />
    </>
  );
}
