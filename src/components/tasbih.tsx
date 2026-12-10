"use client";
import { useState } from "react";
import { PRAYERS, PRAYER_ML, STATUS_ML, dayNumber, dayState, type DayState, type Records } from "@/lib/challenge";
import { shortDate } from "@/lib/times";
import { Chevron, StatusDot } from "./icons";

const FILL: Record<DayState, { fill: string; text: string; label: string }> = {
  perfect: { fill: "var(--color-ontime)", text: "#fff", label: "അഞ്ചും സമയത്ത്" },
  complete: { fill: "#9fd3b8", text: "#07402f", label: "ഖളാ വീട്ടി പൂർത്തിയാക്കി" },
  partial: { fill: "#f0c873", text: "#14302a", label: "മുഴുവൻ അടയാളപ്പെടുത്തിയില്ല" },
  missed: { fill: "var(--color-missed)", text: "#fff", label: "നിസ്കാരം വിട്ടുപോയി" },
  empty: { fill: "#fff", text: "#53685f", label: "റിപ്പോർട്ട് ഇല്ല" },
};
const W = 340, H = 400, PAD = 22, R = 110;

/** Position of bead i of 40 along a rounded rectangle, starting at top centre. */
function bead(i: number) {
  const w = W - PAD * 2, h = H - PAD * 2, sx = w - 2 * R, sy = h - 2 * R, arc = (Math.PI * R) / 2;
  const total = 2 * (sx + sy) + 4 * arc;
  let t = (((i + 0.5) / 40) * total + sx / 2) % total;
  const corner = (cx: number, cy: number, from: number) => {
    const a = from + (t / arc) * (Math.PI / 2);
    return [PAD + cx + R * Math.cos(a), PAD + cy + R * Math.sin(a)];
  };
  if (t < sx) return [PAD + R + t, PAD];
  if ((t -= sx) < arc) return corner(w - R, R, -Math.PI / 2);
  if ((t -= arc) < sy) return [PAD + w, PAD + R + t];
  if ((t -= sy) < arc) return corner(w - R, h - R, 0);
  if ((t -= arc) < sx) return [PAD + w - R - t, PAD + h];
  if ((t -= sx) < arc) return corner(R, h - R, Math.PI / 2);
  if ((t -= arc) < sy) return [PAD, PAD + h - R - t];
  t -= sy;
  return corner(R, R, Math.PI);
}
const BEADS = Array.from({ length: 40 }, (_, i) => bead(i).map((n) => Math.round(n * 10) / 10));

export function Tasbih({ days, records, start, today, kept }: {
  days: string[]; records: Records; start: string; today: string; kept: number;
}) {
  const now = dayNumber(start, today);
  const last = Math.max(1, Math.min(40, now));
  const [sel, setSel] = useState(last);
  const day = days[sel - 1];
  const rec = records[day];
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto w-full max-w-sm select-none" role="group" aria-label="40 ദിവസത്തെ തസ്ബീഹ്">
        <rect x={PAD} y={PAD} width={W - PAD * 2} height={H - PAD * 2} rx={R} fill="none" stroke="var(--color-kasavu)" strokeWidth="3" />
        <text x={W / 2} y={H / 2 - 4} textAnchor="middle" className="font-head" fontSize="76" fontWeight="800" fill="var(--color-forest)">{kept}</text>
        <text x={W / 2} y={H / 2 + 30} textAnchor="middle" fontSize="17" fill="var(--color-soft)">40-ൽ പൂർത്തിയായ ദിവസം</text>
        {BEADS.map(([x, y], i) => {
          const n = i + 1, future = n > now;
          const s = FILL[dayState(records[days[i]])];
          return (
            <g key={n} role="button" tabIndex={future ? -1 : 0} aria-label={`ദിവസം ${n}: ${future ? "ആയിട്ടില്ല" : s.label}`} aria-pressed={sel === n}
              onClick={() => !future && setSel(n)} onKeyDown={(e) => { if (!future && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setSel(n); } }}
              className={future ? "" : "cursor-pointer"}>
              <circle cx={x} cy={y} r="17" fill="transparent" />
              {sel === n && !future && <circle cx={x} cy={y} r="17" fill="none" stroke="var(--color-forest)" strokeWidth="2.5" />}
              <circle cx={x} cy={y} r="13" fill={future ? "#dfe8e0" : s.fill} stroke={future ? "#dfe8e0" : "var(--color-forest)"} strokeWidth={future ? 0 : 1} />
              <text x={x} y={y + 4} textAnchor="middle" fontSize="11.5" fontWeight="600" fill={future ? "#6b7f75" : s.text}>{n}</text>
            </g>
          );
        })}
      </svg>
      <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm">
        {(["perfect", "complete", "partial", "missed"] as const).map((k) => (
          <li key={k} className="flex items-center gap-1.5"><span className="size-3.5 rounded-full border border-forest" style={{ background: FILL[k].fill }} />{FILL[k].label}</li>
        ))}
      </ul>
      {now >= 1 && (
        <div className="card mt-4">
          <div className="mb-3 flex items-center justify-between">
            <button className="btn rotate-180 px-2" aria-label="മുമ്പത്തെ ദിവസം" disabled={sel <= 1} onClick={() => setSel(sel - 1)}><Chevron /></button>
            <p className="text-center"><b className="block font-head text-xl">ദിവസം {sel}</b><span className="text-sm text-soft">{shortDate(day)} · {FILL[dayState(rec)].label}</span></p>
            <button className="btn px-2" aria-label="അടുത്ത ദിവസം" disabled={sel >= last} onClick={() => setSel(sel + 1)}><Chevron /></button>
          </div>
          <ul className="-mx-2 grid grid-cols-5 text-center text-sm [overflow-wrap:normal]">
            {PRAYERS.map((p) => (
              <li key={p} className="flex flex-col items-center gap-1"><StatusDot status={rec?.[p]} className="size-9" /><b>{PRAYER_ML[p]}</b><span className="text-xs text-soft">{rec?.[p] ? STATUS_ML[rec[p]].short : "–"}</span></li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
