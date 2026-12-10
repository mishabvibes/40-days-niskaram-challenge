"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { enterClass, signIn } from "@/app/actions/student";
import { Chevron } from "./icons";

const Alert = ({ text }: { text: string }) => text ? <p role="alert" className="rounded-xl bg-missed px-4 py-3 text-center font-semibold text-white">{text}</p> : null;

export function ClassCode({ code }: { code?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(code ?? "");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const tried = useRef(false);
  const submit = (v: string) => start(async () => {
    try {
      const r = await enterClass(v);
      if (r.ok) router.replace("/login"); else setError(r.error);
    } catch { setError("ഇന്റർനെറ്റ് നോക്കി വീണ്ടും ശ്രമിക്കൂ."); }
  });
  useEffect(() => {
    if (code && !tried.current) { tried.current = true; submit(code); }
    // runs once, for a code that came in the shared link
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <form className="card space-y-4" onSubmit={(e) => { e.preventDefault(); submit(value); }}>
      <label className="block space-y-2">
        <span className="font-head text-xl font-bold">ക്ലാസ് കോഡ്</span>
        <span className="block text-soft">ക്ലാസ് ഗ്രൂപ്പിൽ ഉസ്താദ് അയച്ച 6 അക്ക നമ്പർ</span>
        <input className="field text-center text-3xl font-bold tracking-[0.3em] tabular-nums" inputMode="numeric" autoComplete="off" maxLength={6} value={value}
          onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))} />
      </label>
      <Alert text={error} />
      <button className="btn-main w-full text-lg" disabled={busy || value.length !== 6}>{busy ? "കാത്തിരിക്കൂ…" : "തുടരൂ"}</button>
    </form>
  );
}

type Item = { id: string; name: string; roll: number; hasPin: boolean };

export function PickName({ students }: { students: Item[] }) {
  const [who, setWho] = useState<Item | null>(null);
  if (who) return <Pin who={who} back={() => setWho(null)} />;
  return (
    <section>
      <h2 className="mb-3 text-center text-2xl font-bold">നിങ്ങളുടെ പേര് തൊടൂ</h2>
      {students.length === 0 && <p className="card text-center">പേരുകൾ ചേർത്തിട്ടില്ല. ഉസ്താദിനോട് പറയൂ.</p>}
      <ul className="space-y-2">
        {students.map((s) => (
          <li key={s.id}>
            <button onClick={() => setWho(s)} className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-white px-4 py-2 text-left active:bg-kasavu-pale">
              <span className="w-8 shrink-0 text-center font-semibold text-soft tabular-nums">{s.roll}</span>
              <span className="flex-1 text-lg font-semibold">{s.name}</span>
              <Chevron className="size-5 text-soft" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Pin({ who, back }: { who: Item; back: () => void }) {
  const creating = !who.hasPin;
  const [pin, setPin] = useState("");
  const [first, setFirst] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();

  function press(d: string) {
    if (busy || pin.length === 4) return;
    setError("");
    const next = pin + d;
    setPin(next);
    if (next.length < 4) return;
    if (creating && first === null) { setTimeout(() => { setFirst(next); setPin(""); }, 180); return; }
    if (creating && first !== next) { setError("രണ്ടും ഒരുപോലെയല്ല. ആദ്യം മുതൽ ഇടൂ."); setFirst(null); setPin(""); return; }
    start(async () => {
      try {
        const r = await signIn(who.id, next, creating);
        // A full load, so the previous child's screens can't linger in memory
        if (r.ok) window.location.replace("/"); else { setError(r.error); setPin(""); setFirst(null); }
      } catch { setError("ഇന്റർനെറ്റ് നോക്കി വീണ്ടും ശ്രമിക്കൂ."); setPin(""); }
    });
  }
  const erase = () => setPin((p) => p.slice(0, -1));
  return (
    <section className="space-y-5 text-center" onKeyDown={(e) => { if (/^\d$/.test(e.key)) press(e.key); if (e.key === "Backspace") erase(); }}>
      <div>
        <h2 className="text-2xl font-bold">{who.name}</h2>
        <p className="mt-1 text-lg">{!creating ? "നിങ്ങളുടെ PIN ഇടൂ" : first === null ? "ഓർമ്മയിൽ നിൽക്കുന്ന 4 അക്കം ഇടൂ. ഇതാണ് നിങ്ങളുടെ PIN." : "അതേ PIN ഒന്നുകൂടി ഇടൂ"}</p>
      </div>
      <div className="flex justify-center gap-4" role="status" aria-label={`${pin.length} അക്കം ഇട്ടു`}>
        {[0, 1, 2, 3].map((i) => <span key={i} className={`size-5 rounded-full border-2 border-leaf ${i < pin.length ? "bg-leaf" : ""}`} />)}
      </div>
      <Alert text={error} />
      <div className="mx-auto grid max-w-72 grid-cols-3 gap-3">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => <button key={d} autoFocus={d === "1"} disabled={busy} onClick={() => press(d)} className="h-16 rounded-2xl bg-white font-head text-3xl font-bold active:bg-kasavu-pale">{d}</button>)}
        <button onClick={back} className="text-sm font-semibold">പേര് മാറ്റൂ</button>
        <button disabled={busy} onClick={() => press("0")} className="h-16 rounded-2xl bg-white font-head text-3xl font-bold active:bg-kasavu-pale">0</button>
        <button onClick={erase} className="text-sm font-semibold">മായ്ക്കൂ</button>
      </div>
      <p className="text-soft">{busy ? "തുറക്കുന്നു…" : creating ? "" : "PIN മറന്നോ? ഉസ്താദിനോട് പറഞ്ഞാൽ പുതിയത് ഇടാം."}</p>
    </section>
  );
}
