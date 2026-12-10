"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Beads, Home, More, Trophy } from "./icons";

export function BottomNav({ leaderboard }: { leaderboard: boolean }) {
  const path = usePathname();
  const items = [
    { href: "/", label: "ഇന്ന്", Icon: Home },
    { href: "/progress", label: "40 ദിവസം", Icon: Beads },
    ...(leaderboard ? [{ href: "/leaderboard", label: "മുന്നിൽ", Icon: Trophy }] : []),
    { href: "/more", label: "കൂടുതൽ", Icon: More },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex max-w-md">
        {items.map(({ href, label, Icon }) => {
          const on = path === href;
          return (
            <li key={href} className="flex-1">
              <Link href={href} aria-current={on ? "page" : undefined} className={`flex min-h-16 flex-col items-center justify-center text-sm font-semibold ${on ? "text-leaf" : "text-soft"}`}>
                <span className={`rounded-full px-4 py-0.5 ${on ? "bg-kasavu-pale" : ""}`}><Icon /></span>{label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
