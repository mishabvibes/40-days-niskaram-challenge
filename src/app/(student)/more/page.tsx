import Link from "next/link";
import { switchTo } from "@/app/actions/student";
import { Header } from "@/components/header";
import { ChangePin, SignOut } from "@/components/more";
import { SetupCard } from "@/components/pwa";
import { requireStudent } from "@/lib/auth";
import { getSettings } from "@/lib/data";

const RULES = [
  "എല്ലാ ദിവസവും അഞ്ച് നേരത്തെ നിസ്കാരങ്ങളും നിർബന്ധമായും നിർവഹിക്കണം.",
  "ഓരോ നിസ്കാരവും അതിന്റെ സമയത്തിനുള്ളിൽ തന്നെ നിർവഹിക്കാൻ ശ്രദ്ധിക്കണം.",
  "നിസ്കരിച്ച ശേഷം ഈ ആപ്പിൽ അടയാളപ്പെടുത്തണം.",
  "ഒരു ദിവസത്തെ നിസ്കാരവും മനഃപൂർവം ഒഴിവാക്കാൻ പാടില്ല.",
  "ആത്മാർത്ഥതയോടെയും ഉത്തരവാദിത്തത്തോടെയും പങ്കെടുക്കണം.",
  "തെറ്റായ റിപ്പോർട്ട് നൽകരുത്. നമ്മുടെ പ്രവർത്തനങ്ങൾ അല്ലാഹുവിന് അറിയാം.",
  "തുടർച്ചയായ 40 ദിവസവും മികച്ച രീതിയിൽ പൂർത്തിയാക്കുന്നവരാണ് വിജയികൾ.",
];

export default async function MorePage() {
  const { me, all } = await requireStudent();
  const settings = await getSettings(me.classId);
  return (
    <>
      <Header title="കൂടുതൽ" sub={settings.className} />
      <div className="space-y-4 px-4">
        <SetupCard studentId={me.id} />
        <section className="card space-y-2">
          <h2 className="text-lg font-bold">ഈ ഫോണിലെ കുട്ടികൾ</h2>
          {all.map((s) => (
            <form key={s.id} action={switchTo.bind(null, s.id)}>
              <button disabled={s.id === me.id} className={`btn w-full justify-between border-2 disabled:opacity-100 ${s.id === me.id ? "border-leaf" : "border-line"}`}>{s.name}<span className="text-sm text-soft">{s.id === me.id ? "ഇപ്പോൾ" : "മാറ്റൂ"}</span></button>
            </form>
          ))}
          <Link href="/login" className="btn-plain w-full">വേറെ കുട്ടിയെ ചേർക്കൂ</Link>
        </section>
        <section className="card">
          <h2 className="text-lg font-bold">പോയിന്റ് എങ്ങനെ?</h2>
          <ul className="mt-2 space-y-1">
            <li>സമയത്ത് (അദാഅ്) നിസ്കരിച്ചാൽ <b>10</b></li>
            <li>ഖളാ വീട്ടിയാൽ <b>5</b></li>
            <li>അഞ്ചും സമയത്ത് ആയാൽ <b>10</b> കൂടുതൽ</li>
          </ul>
        </section>
        <section className="card">
          <h2 className="text-lg font-bold">ചലഞ്ചിന്റെ നിയമങ്ങൾ</h2>
          <ol className="mt-2 list-decimal space-y-2 pl-6">{RULES.map((r) => <li key={r}>{r}</li>)}</ol>
        </section>
        <ChangePin />
        <p className="text-center text-soft">ക്ലാസ് കോഡ്: <b className="tabular-nums text-ink">{settings.classCode}</b><br />നിസ്കാര സമയം: {settings.place}. നിങ്ങളുടെ പള്ളിയിലെ ബാങ്ക് ആണ് കൃത്യം.</p>
        <SignOut name={me.name} />
      </div>
    </>
  );
}
