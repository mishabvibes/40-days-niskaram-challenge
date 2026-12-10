"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Share } from "./icons";
import { isIos, isStandalone, runInstall, useInstallEvent } from "./pwa";

const LATER = "install-later";
const QUIET_MS = 12 * 3_600_000;
const FALLBACK_MS = 4_000;

type Mode = "wait" | "button" | "ios" | "menu" | "webview" | "done" | "hidden";

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

async function alreadyInstalled() {
  const nav = navigator as Navigator & { getInstalledRelatedApps?: () => Promise<unknown[]> };
  return ((await nav.getInstalledRelatedApps?.().catch(() => [])) ?? []).length > 0;
}

/** Offers to install the app as soon as the link is opened in a browser. */
export function InstallPopup({ classCode }: { classCode: string }) {
  const install = useInstallEvent();
  const ref = useRef<HTMLDialogElement>(null);
  const [base, setBase] = useState<Mode>("wait");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let gone = false;
    (async () => {
      if (isStandalone() || Date.now() - Number(read(LATER) ?? 0) < QUIET_MS) return setBase("hidden");
      if (isIos()) return setBase("ios");
      if (!/android/i.test(navigator.userAgent)) return; // computers: only when the browser offers it
      if (/; wv\)|FBAN|FBAV|Instagram/i.test(navigator.userAgent)) return setBase("webview");
      if (await alreadyInstalled()) return setBase("hidden");
      // Some browsers never make the offer; then show where the menu option is
      if (!gone) timer = setTimeout(() => setBase((m) => (m === "wait" ? "menu" : m)), FALLBACK_MS);
    })();
    return () => { gone = true; clearTimeout(timer); };
  }, []);

  const mode: Mode = install && (base === "wait" || base === "menu") ? "button" : base;
  const open = mode !== "wait" && mode !== "hidden";
  useEffect(() => {
    const d = ref.current;
    // Never cover another open sheet, such as the one for marking a prayer
    if (open && d && !d.open && !document.querySelector("dialog[open]")) d.showModal();
  }, [open]);
  if (!open) return null;

  const later = () => { write(LATER, String(Date.now())); setBase("hidden"); };
  const accept = async () => {
    if (!install) return;
    setBusy(true);
    try {
      if (await runInstall(install)) setBase("done"); else later();
    } catch { setBase("menu"); } finally { setBusy(false); }
  };

  return (
    <dialog ref={ref} className="sheet rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-ink" aria-labelledby="install-title" onClose={later}>
      <div className="mb-4 flex items-center gap-4">
        <Image src="/icon-192.png" alt="" width={64} height={64} className="rounded-2xl" />
        <div>
          <h2 id="install-title" className="text-2xl font-bold">{mode === "done" ? "ഇൻസ്റ്റാൾ ആകുന്നു" : "ഫോണിൽ ആപ്പ് ആക്കൂ"}</h2>
          <p className="text-soft">{mode === "done" ? "അൽപ്പം കഴിഞ്ഞ് ഹോം സ്ക്രീനിൽ കാണാം" : "നിസ്കാര സമയത്ത് അറിയിപ്പ് കിട്ടാൻ"}</p>
        </div>
      </div>
      {mode === "button" && <button className="btn-main min-h-14 w-full text-lg" disabled={busy} onClick={accept}>ഇൻസ്റ്റാൾ ചെയ്യൂ</button>}
      {mode === "done" && <p>ഇനി ഹോം സ്ക്രീനിലെ <b>നിസ്കാരം 40</b> ആപ്പ് തുറന്നാൽ മതി.</p>}
      {mode === "menu" && (
        <ol className="list-decimal space-y-2 pl-6">
          <li>Chrome-ൽ മുകളിലെ <b>⋮</b> മെനു തുറക്കൂ</li>
          <li><b>Install app</b> അല്ലെങ്കിൽ <b>Add to Home screen</b> അമർത്തൂ</li>
          <li>അത് കാണുന്നില്ലെങ്കിൽ ആദ്യം <b>Open in Chrome</b> അമർത്തൂ</li>
        </ol>
      )}
      {mode === "webview" && (
        <div className="space-y-3">
          <p>ഇൻസ്റ്റാൾ ചെയ്യാൻ ഈ ലിങ്ക് Chrome-ൽ തുറക്കണം.</p>
          <a className="btn-main min-h-14 w-full text-lg" href={`intent://${window.location.host}/login?c=${classCode}#Intent;scheme=https;package=com.android.chrome;end`}>Chrome-ൽ തുറക്കൂ</a>
        </div>
      )}
      {mode === "ios" && (
        <div className="space-y-3">
          <ol className="list-decimal space-y-2 pl-6">
            <li>Safari-യിലെ <Share className="inline size-5 align-text-bottom" /> <b>Share</b> ബട്ടൺ അമർത്തൂ</li>
            <li><b>Add to Home Screen</b> തിരഞ്ഞെടുക്കൂ</li>
            <li>ഹോം സ്ക്രീനിലെ <b>നിസ്കാരം 40</b> തുറക്കൂ</li>
          </ol>
          <p className="rounded-xl bg-kasavu-pale px-4 py-3">ആപ്പിൽ ക്ലാസ് കോഡ് ചോദിക്കും: <b className="text-xl tabular-nums">{classCode}</b></p>
        </div>
      )}
      <button className="btn mt-3 w-full text-soft" onClick={() => ref.current?.close()}>{mode === "done" ? "ശരി" : "പിന്നീട് മതി"}</button>
    </dialog>
  );
}
