"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Bell, Phone, Share } from "./icons";

type InstallEvent = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> };
let installEvent: InstallEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export function ServiceWorker() {
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(console.error);
    const ready = (e: Event) => { e.preventDefault(); installEvent = e as InstallEvent; notify(); };
    const done = () => { installEvent = null; notify(); };
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", ready);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  return null;
}

const useInstallEvent = () =>
  useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => installEvent, () => null);

const isStandalone = () =>
  matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

function keyBytes(base64: string) {
  const raw = atob((base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function save(sub: PushSubscription) {
  const res = await fetch("/api/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(sub) });
  if (!res.ok) throw new Error(`push save ${res.status}`);
}
export async function currentEndpoint() {
  if (!("serviceWorker" in navigator)) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager?.getSubscription())?.endpoint ?? null;
}

type PushState = "loading" | "unsupported" | "off" | "on" | "blocked";

/** Install and notification steps. `compact` hides itself once both are done. */
export function SetupCard({ compact = false, studentId }: { compact?: boolean; studentId: string }) {
  const install = useInstallEvent();
  const [state, setState] = useState<PushState>("loading");
  const [env, setEnv] = useState({ standalone: true, ios: false });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      setEnv({ standalone: isStandalone(), ios: isIos() });
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setState("unsupported");
      if (Notification.permission === "denied") return setState("blocked");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (!sub || Notification.permission !== "granted") return setState("off");
      setState("on");
      await save(sub); // keeps the server in step when another child signs in here
    })().catch(console.error);
  }, [studentId]);

  const enable = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") { setState(permission === "denied" ? "blocked" : "off"); return; }
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(process.env.NEXT_PUBLIC_VAPID_KEY!) }));
      await save(sub);
      setState("on");
    } catch (e) {
      console.error(e);
      setError("ഓൺ ആയില്ല. ഇന്റർനെറ്റ് നോക്കി വീണ്ടും ശ്രമിക്കൂ.");
    } finally {
      setBusy(false);
    }
  }, []);

  const disable = async () => {
    setBusy(true);
    try {
      const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        await sub.unsubscribe();
      }
      setState("off");
    } finally {
      setBusy(false);
    }
  };

  if (state === "loading") return null;
  const needInstall = !env.standalone;
  if (compact && state === "on" && !needInstall) return null;
  // iPhones only allow notifications inside the installed app
  const iosFirst = env.ios && needInstall;

  return (
    <section className="card space-y-4 border-kasavu bg-kasavu-pale">
      {needInstall && (
        <div className="space-y-2">
          <h2 className="flex items-center gap-2 text-lg font-bold"><Phone /> ഫോണിൽ ആപ്പ് ആക്കൂ</h2>
          {install ? (
            <button className="btn-main w-full" onClick={async () => { await install.prompt(); installEvent = null; notify(); }}>ഇൻസ്റ്റാൾ ചെയ്യൂ</button>
          ) : env.ios ? (
            <ol className="list-decimal space-y-1 pl-6">
              <li>Safari-യിൽ താഴെയുള്ള <Share className="inline size-5 align-text-bottom" /> <b>Share</b> അമർത്തൂ</li>
              <li><b>Add to Home Screen</b> തിരഞ്ഞെടുക്കൂ</li>
              <li>ഹോം സ്ക്രീനിൽ നിന്ന് ആപ്പ് തുറക്കൂ</li>
            </ol>
          ) : (
            <p>Chrome-ൽ മുകളിലെ <b>⋮</b> മെനു തുറന്ന് <b>Install app</b> അല്ലെങ്കിൽ <b>Add to Home screen</b> അമർത്തൂ.</p>
          )}
        </div>
      )}
      <div className="space-y-2">
        <h2 className="flex items-center gap-2 text-lg font-bold"><Bell /> നിസ്കാര സമയത്ത് അറിയിപ്പ്</h2>
        {state === "on" && (
          <div className="flex items-center justify-between gap-3">
            <p>ഓൺ ആണ്.</p>
            {!compact && <button className="btn-plain" disabled={busy} onClick={disable}>ഓഫ് ആക്കൂ</button>}
          </div>
        )}
        {state === "off" && <button className={`${needInstall ? "btn-plain" : "btn-main"} w-full`} disabled={busy} onClick={enable}>{busy ? "കാത്തിരിക്കൂ…" : "അറിയിപ്പ് ഓൺ ആക്കൂ"}</button>}
        {state === "blocked" && <p>ഫോണിൽ അറിയിപ്പ് തടഞ്ഞിരിക്കുകയാണ്. ഫോൺ Settings → Apps → ഈ ആപ്പ് (അല്ലെങ്കിൽ Chrome) → Notifications ഓൺ ആക്കൂ.</p>}
        {state === "unsupported" && <p>{iosFirst ? "ആദ്യം മുകളിലെ പോലെ ആപ്പ് ആക്കൂ. പിന്നെ ആപ്പിൽ നിന്ന് അറിയിപ്പ് ഓൺ ആക്കാം." : "ഈ ബ്രൗസറിൽ അറിയിപ്പ് കിട്ടില്ല. Chrome-ൽ തുറക്കൂ."}</p>}
        {error && <p role="alert" className="font-semibold text-missed">{error}</p>}
      </div>
    </section>
  );
}
