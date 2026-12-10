"use client";
import { useState, useTransition } from "react";
import { changePin, signOut } from "@/app/actions/student";
import { currentEndpoint } from "./pwa";

export function ChangePin() {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  return (
    <details className="card">
      <summary className="cursor-pointer font-head text-lg font-bold">PIN മാറ്റൂ</summary>
      <form className="mt-3 space-y-3" onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget, f = new FormData(form);
        start(async () => {
          try {
            const r = await changePin(String(f.get("a")), String(f.get("b")));
            setMsg(r.ok ? { ok: true, text: "PIN മാറ്റി." } : { ok: false, text: r.error });
            if (r.ok) form.reset();
          } catch { setMsg({ ok: false, text: "ഇന്റർനെറ്റ് നോക്കി വീണ്ടും ശ്രമിക്കൂ." }); }
        });
      }}>
        {[["a", "പഴയ PIN"], ["b", "പുതിയ PIN"]].map(([n, l]) => (
          <label key={n} className="block"><span>{l}</span><input name={n} className="field tabular-nums" type="password" inputMode="numeric" pattern="\d{4}" maxLength={4} required autoComplete="off" /></label>
        ))}
        {msg && <p role="status" className={`font-semibold ${msg.ok ? "text-leaf" : "text-missed"}`}>{msg.text}</p>}
        <button className="btn-main w-full" disabled={busy}>PIN മാറ്റൂ</button>
      </form>
    </details>
  );
}

export function SignOut({ name }: { name: string }) {
  const [busy, start] = useTransition();
  return (
    <button className="btn w-full text-missed" disabled={busy} onClick={() => start(async () => signOut(await currentEndpoint().catch(() => null)))}>
      {name} ലോഗൗട്ട് ചെയ്യൂ
    </button>
  );
}
