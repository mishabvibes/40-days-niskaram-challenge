import Image from "next/image";
import { InstallPopup } from "@/components/install-popup";
import { ClassCode, PickName } from "@/components/login";
import { hasClassAccess } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { db } from "@/lib/db";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { c } = await searchParams;
  const code = typeof c === "string" && /^\d{6}$/.test(c) ? c : undefined;
  const allowed = await hasClassAccess();
  const students = allowed
    ? await db()<{ id: string; name: string; roll: number; hasPin: boolean }[]>`
        select id, name, roll, pin_hash is not null as "hasPin" from students where active order by roll`
    : [];
  return (
    <main className="mx-auto max-w-md pb-10">
      <header className="bg-forest px-5 pb-6 pt-[max(1.5rem,env(safe-area-inset-top))] text-center text-white">
        <Image src="/icon-192.png" alt="" width={72} height={72} className="mx-auto rounded-2xl" priority />
        <h1 className="mt-2 text-3xl font-extrabold">40 ദിവസം നിസ്കാര ചലഞ്ച്</h1>
      </header>
      <div className="kasavu" />
      <div className="p-4 pt-6">{allowed ? <PickName students={students} /> : <ClassCode code={code} />}</div>
      {allowed && <InstallPopup classCode={(await getSettings()).classCode} />}
    </main>
  );
}
