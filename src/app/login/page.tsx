import Image from "next/image";
import Link from "next/link";
import { InstallPopup } from "@/components/install-popup";
import { ClassCode, PickName } from "@/components/login";
import { grantedClass } from "@/lib/auth";
import { db } from "@/lib/db";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { c, change } = await searchParams;
  const code = typeof c === "string" && /^\d{6}$/.test(c) ? c : undefined;
  const granted = await grantedClass();
  // A link to another class asks for that class, even on a phone already used for one
  const allowed = granted && change === undefined && (!code || code === granted.code) ? granted : null;
  const students = allowed
    ? await db()<{ id: string; name: string; roll: number; hasPin: boolean }[]>`
        select id, name, roll, pin_hash is not null as "hasPin" from students where active and class_id = ${allowed.id} order by roll`
    : [];
  return (
    <main className="mx-auto max-w-md pb-10">
      {allowed && <InstallPopup classCode={allowed.code} />}
      <header className="bg-forest px-5 pb-6 pt-[max(1.5rem,env(safe-area-inset-top))] text-center text-white">
        <Image src="/icon-192.png" alt="" width={72} height={72} className="mx-auto rounded-2xl" priority />
        <h1 className="mt-2 text-3xl font-extrabold">40 ദിവസം നിസ്കാര ചലഞ്ച്</h1>
      </header>
      <div className="kasavu" />
      <div className="p-4 pt-6">{allowed ? <PickName students={students} /> : <ClassCode key={code} code={code} />}
        {allowed && <Link href="/login?change=1" className="btn mt-4 w-full text-soft">വേറെ ക്ലാസിലെ കുട്ടിയാണോ? കോഡ് മാറ്റൂ</Link>}
      </div>
    </main>
  );
}
