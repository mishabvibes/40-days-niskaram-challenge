"use client";
import { useEffect, useRef } from "react";
import { PRAYER_ML, STATUSES, STATUS_ML, type Prayer, type Status } from "@/lib/challenge";
import { PrayerIcon, StatusDot } from "./icons";

export function StatusSheet({ prayer, subtitle, current, allowExcused, onPick, onClose }: {
  prayer: Prayer; subtitle: string; current?: Status; allowExcused: boolean;
  onPick: (s: Status | null) => void; onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} className="sheet rounded-t-3xl bg-mist p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-ink"
      onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }} aria-labelledby="sheet-title">
      <div className="mb-4 flex items-center gap-3">
        <PrayerIcon prayer={prayer} className="size-9 text-leaf" />
        <div><h2 id="sheet-title" className="text-2xl font-bold">{PRAYER_ML[prayer]}</h2><p className="text-soft">{subtitle}</p></div>
      </div>
      <div className="space-y-2">
        {STATUSES.filter((s) => s !== "excused" || allowExcused || current === "excused").map((s) => (
          <button key={s} onClick={() => onPick(s)} aria-pressed={current === s}
            className={`flex min-h-16 w-full items-center gap-4 rounded-2xl border-2 bg-white px-4 py-2 text-left active:scale-[0.99] ${current === s ? "border-leaf" : "border-transparent"}`}>
            <StatusDot status={s} className="size-10" />
            <span><span className="block text-lg font-semibold leading-snug">{STATUS_ML[s].label}</span><span className="block text-sm text-soft">{STATUS_ML[s].hint}</span></span>
          </button>
        ))}
      </div>
      <div className="mt-4 flex gap-2">
        {current && <button className="btn flex-1 text-missed" onClick={() => onPick(null)}>അടയാളം മായ്ക്കൂ</button>}
        <button className="btn-plain flex-1" onClick={() => ref.current?.close()}>അടയ്ക്കൂ</button>
      </div>
    </dialog>
  );
}
