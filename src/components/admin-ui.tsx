"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useActionState, useState, useTransition } from "react";
import { addStudents, adminLogin, adminMark, broadcast, changeAdminPassword, editStudent, removeStudent, resetPin, saveSettings, type Result } from "@/app/actions/admin";
import { PRAYERS, PRAYER_ML, STATUS_ML, type Prayer, type Records, type Status } from "@/lib/challenge";
import { shortDate, type Offsets } from "@/lib/times";
import { Beads, Gear, Send, StatusDot, Trophy, Users } from "./icons";
import { StatusSheet } from "./status-sheet";

export function AdminNav() {
  const path = usePathname();
  const items = [
    { href: "/admin", label: "ഇന്ന്", Icon: Beads },
    { href: "/admin/students", label: "കുട്ടികൾ", Icon: Users },
    { href: "/admin/results", label: "ഫലം", Icon: Trophy },
    { href: "/admin/notify", label: "അറിയിപ്പ്", Icon: Send },
    { href: "/admin/settings", label: "സെറ്റിങ്സ്", Icon: Gear },
  ];
  return (
    <nav className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:static lg:border-0 lg:bg-transparent lg:p-0">
      <ul className="mx-auto flex max-w-xl lg:mx-0 lg:gap-1">
        {items.map(({ href, label, Icon }) => {
          const on = href === "/admin" ? path === href : path.startsWith(href);
          return (
            <li key={href} className="min-w-0 flex-1 lg:flex-none">
              <Link href={href} aria-current={on ? "page" : undefined} className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold lg:min-h-11 lg:flex-row lg:gap-2 lg:rounded-xl lg:px-4 lg:text-base ${on ? "text-leaf lg:bg-white/15 lg:text-white" : "text-soft lg:text-kasavu-pale"}`}><Icon />{label}</Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export const Note = ({ r }: { r: Result | null }) => r && <p role="status" className={`rounded-xl px-4 py-3 font-semibold ${r.ok ? "bg-leaf text-white" : "bg-missed text-white"}`}>{r.message}</p>;

export function LoginForm() {
  const [r, action, busy] = useActionState(adminLogin, null);
  return (
    <form action={action} className="card space-y-4">
      <label className="block"><span className="font-semibold">യൂസർനെയിം</span><input name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={30} required className="field mt-1" /></label>
      <label className="block"><span className="font-semibold">പാസ്‌വേഡ്</span><input name="password" type="password" autoComplete="current-password" required className="field mt-1" /></label>
      <Note r={r} />
      <button className="btn-main w-full" disabled={busy}>ലോഗിൻ ചെയ്യൂ</button>
    </form>
  );
}

export function AddStudents({ classId, empty }: { classId: number; empty: boolean }) {
  const [r, action, busy] = useActionState(addStudents, null);
  return (
    <details className="card" open={empty}>
      <summary className="cursor-pointer font-head text-lg font-bold">കുട്ടികളെ ചേർക്കൂ</summary>
      <form action={action} className="mt-3 space-y-3">
        <input type="hidden" name="classId" value={classId} />
        <label className="block"><span>ഒരു വരിയിൽ ഒരു പേര്. WhatsApp-ൽ നിന്ന് ലിസ്റ്റ് മുഴുവനായി പേസ്റ്റ് ചെയ്യാം.</span>
          <textarea name="names" rows={8} required className="field mt-2" placeholder={"1. മുഹമ്മദ് ...\n2. ഫാത്തിമ ..."} /></label>
        <Note r={r} />
        <button className="btn-main w-full" disabled={busy}>പേരുകൾ ചേർക്കൂ</button>
      </form>
    </details>
  );
}

export function StudentEditor({ id, name, roll, hasPin }: { id: string; name: string; roll: number; hasPin: boolean }) {
  const [r, setR] = useState<Result | null>(null);
  const [ask, setAsk] = useState<"pin" | "remove" | null>(null);
  const [busy, start] = useTransition();
  return (
    <details className="card">
      <summary className="cursor-pointer font-head text-lg font-bold">പേര്, PIN</summary>
      <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        start(async () => setR(await editStudent(id, String(f.get("name")), Number(f.get("roll")))));
      }}>
        <label className="w-20">നമ്പർ<input name="roll" type="number" min={1} max={999} defaultValue={roll} required className="field" /></label>
        <label className="min-w-48 flex-1">പേര്<input name="name" defaultValue={name} maxLength={60} required className="field" /></label>
        <button className="btn-main" disabled={busy}>സേവ് ചെയ്യൂ</button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="btn-plain" disabled={!hasPin || busy} onClick={() => setAsk("pin")}>{hasPin ? "PIN മായ്ക്കൂ" : "PIN ഇട്ടിട്ടില്ല"}</button>
        <button className="btn text-missed" disabled={busy} onClick={() => setAsk("remove")}>കുട്ടിയെ ഒഴിവാക്കൂ</button>
      </div>
      {ask && (
        <div role="alert" className="mt-3 rounded-xl border-2 border-missed p-3">
          <p className="font-semibold">{ask === "pin" ? `${name}: PIN മായ്ക്കട്ടെ? കുട്ടി എല്ലാ ഫോണിലും വീണ്ടും ലോഗിൻ ചെയ്യണം.` : `${name}: പേരും എല്ലാ ദിവസത്തെ റിപ്പോർട്ടും എന്നെന്നേക്കുമായി മായും.`}</p>
          <div className="mt-2 flex gap-2">
            <button className="btn bg-missed text-white" disabled={busy} onClick={() => start(async () => { setR(await (ask === "pin" ? resetPin(id) : removeStudent(id))); setAsk(null); })}>{ask === "pin" ? "PIN മായ്ക്കൂ" : "ഒഴിവാക്കൂ"}</button>
            <button className="btn-plain" onClick={() => setAsk(null)}>വേണ്ട</button>
          </div>
        </div>
      )}
      <div className="mt-3"><Note r={r} /></div>
    </details>
  );
}

type MarkRow = { id: string; label: string; href?: string; note?: string; records: Records };

/** Rows of five tappable marks. Used for the class on one day, and for one student over many days. */
export function MarkTable({ rows, open }: { rows: (MarkRow & { day: string; student: string })[]; open: Record<string, Prayer[]> }) {
  const [edit, setEdit] = useState<{ row: (typeof rows)[number]; prayer: Prayer } | null>(null);
  const [r, setR] = useState<Result | null>(null);
  const [busy, start] = useTransition();
  return (
    <div className={busy ? "opacity-60" : ""}>
      {r && !r.ok && <div className="mb-2"><Note r={r} /></div>}
      <table className="w-full table-fixed text-sm [overflow-wrap:normal]">
        <thead><tr className="text-soft"><th className="w-[30%] py-2 text-left font-semibold sm:w-[40%]"><span className="sr-only">പേര്</span></th>{PRAYERS.map((p) => <th key={p} className="py-2 text-[0.66rem] font-semibold sm:text-sm">{PRAYER_ML[p]}</th>)}</tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t border-line">
              <th scope="row" className="py-1.5 pr-2 text-left font-semibold leading-snug">{row.href ? <Link href={row.href} className="underline decoration-line underline-offset-4">{row.label}</Link> : row.label}{row.note && <span className="block text-xs font-normal text-soft">{row.note}</span>}</th>
              {PRAYERS.map((p) => {
                const s = row.records[row.day]?.[p];
                const can = open[row.day]?.includes(p);
                return (
                  <td key={p} className="p-0 text-center">
                    <button disabled={!can} onClick={() => { setR(null); setEdit({ row, prayer: p }); }} className="inline-grid size-11 place-items-center disabled:opacity-40"
                      aria-label={`${row.label}, ${PRAYER_ML[p]}: ${s ? STATUS_ML[s].label : "അടയാളപ്പെടുത്തിയിട്ടില്ല"}`}><StatusDot status={s} /></button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {edit && (
        <StatusSheet prayer={edit.prayer} subtitle={`${edit.row.label}, ${shortDate(edit.row.day)}`} current={edit.row.records[edit.row.day]?.[edit.prayer]} allowExcused
          onClose={() => setEdit(null)}
          onPick={(s: Status | null) => { const { row, prayer } = edit; setEdit(null); start(async () => setR(await adminMark(row.student, row.day, prayer, s))); }} />
      )}
    </div>
  );
}

export function BroadcastForm({ classId }: { classId: number }) {
  const [r, action, busy] = useActionState(broadcast, null);
  return (
    <form action={action} className="card space-y-3">
      <input type="hidden" name="classId" value={classId} />
      <label className="block">തലക്കെട്ട്<input name="title" required maxLength={80} className="field mt-1" /></label>
      <label className="block">സന്ദേശം<textarea name="body" required maxLength={300} rows={4} className="field mt-1" /></label>
      <fieldset className="space-y-1">
        <legend className="mb-1">ആർക്ക്?</legend>
        <label className="flex min-h-11 items-center gap-3"><input type="radio" name="to" value="all" defaultChecked className="size-5 accent-leaf" />എല്ലാവർക്കും</label>
        <label className="flex min-h-11 items-center gap-3"><input type="radio" name="to" value="pending" className="size-5 accent-leaf" />ഇന്ന് അടയാളപ്പെടുത്താൻ ബാക്കിയുള്ളവർക്ക് മാത്രം</label>
      </fieldset>
      <Note r={r} />
      <button className="btn-main w-full" disabled={busy}>{busy ? "അയക്കുന്നു…" : "അറിയിപ്പ് അയക്കൂ"}</button>
    </form>
  );
}

export function SettingsForm({ s, places, times }: {
  s: { classId: number; className: string; classCode: string; startDate: string; place: string; offsets: Offsets; editDays: number; showLeaderboard: boolean; allowExcused: boolean };
  places: string[]; times: { key: Prayer | "sunrise"; label: string; time: string }[];
}) {
  const [r, action, busy] = useActionState(saveSettings, null);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="classId" value={s.classId} />
      {/* Remount after a save: React resets selects to their first default otherwise */}
      <Fragment key={JSON.stringify(s)}>
      <section className="card space-y-3">
        <label className="block">ക്ലാസിന്റെ പേര്<input name="className" defaultValue={s.className} required maxLength={60} className="field mt-1" /></label>
        <label className="block">ക്ലാസ് കോഡ് (6 അക്കം)<input name="classCode" defaultValue={s.classCode} required pattern="\d{6}" inputMode="numeric" className="field mt-1 tabular-nums" /></label>
        <label className="block">ചലഞ്ച് തുടങ്ങുന്ന ദിവസം<input name="startDate" type="date" defaultValue={s.startDate} required className="field mt-1" /></label>
        <label className="block">കുട്ടികൾക്ക് എത്ര ദിവസം മുമ്പ് വരെ തിരുത്താം?
          <select name="editDays" defaultValue={Math.min(3, s.editDays)} className="field mt-1"><option value="0">ഇന്ന് മാത്രം</option><option value="1">ഇന്നലെ വരെ</option><option value="2">2 ദിവസം</option><option value="3">3 ദിവസം</option></select></label>
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="showLeaderboard" defaultChecked={s.showLeaderboard} className="size-5 accent-leaf" />മുന്നിൽ നിൽക്കുന്നവരുടെ ലിസ്റ്റ് കുട്ടികൾക്ക് കാണിക്കുക</label>
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="allowExcused" defaultChecked={s.allowExcused} className="size-5 accent-leaf" />“ഇളവ്” അടയാളപ്പെടുത്താൻ അനുവദിക്കുക</label>
      </section>
      <section className="card space-y-3">
        <h2 className="text-lg font-bold">നിസ്കാര സമയം</h2>
        <label className="block">ജില്ല<select name="place" defaultValue={s.place} className="field mt-1">{places.map((p) => <option key={p}>{p}</option>)}</select></label>
        <p className="text-soft">നിങ്ങളുടെ പള്ളിയിലെ സമയവുമായി ഒത്തുനോക്കൂ. വ്യത്യാസം ഉണ്ടെങ്കിൽ മിനിറ്റ് കൂട്ടുകയോ (3) കുറയ്ക്കുകയോ (-3) ചെയ്യാം.</p>
        <ul className="divide-y divide-line">
          {times.map((t) => (
            <li key={t.key}><label className="flex items-center gap-3 py-2"><span className="flex-1">{t.label}</span><b className="tabular-nums">{t.time}</b><input name={`offset_${t.key}`} type="number" min={-30} max={30} defaultValue={s.offsets[t.key] ?? 0} className="field w-20 text-center" aria-label={`${t.label}: മിനിറ്റ് വ്യത്യാസം`} /></label></li>
          ))}
        </ul>
      </section>
      </Fragment>
      <Note r={r} />
      <button className="btn-main w-full" disabled={busy}>സെറ്റിങ്സ് സേവ് ചെയ്യൂ</button>
    </form>
  );
}

export function PasswordForm({ username }: { username: string }) {
  const [r, action, busy] = useActionState(changeAdminPassword, null);
  return (
    <form action={action} className="card space-y-3">
      <h2 className="text-lg font-bold">നിങ്ങളുടെ പാസ്‌വേഡ് മാറ്റൂ</h2>
      <p className="text-soft">യൂസർനെയിം: <b className="text-ink">{username}</b></p>
      <label className="block">ഇപ്പോഴത്തെ പാസ്‌വേഡ്<input name="current" type="password" autoComplete="current-password" required className="field mt-1" /></label>
      <label className="block">പുതിയ പാസ്‌വേഡ്<input name="next" type="password" autoComplete="new-password" minLength={8} required className="field mt-1" /></label>
      <Note r={r} />
      <button className="btn-plain w-full" disabled={busy}>പാസ്‌വേഡ് മാറ്റൂ</button>
    </form>
  );
}

export function ShareText({ text, label }: { text: string; label: string }) {
  return <a className="btn-plain" target="_blank" rel="noopener" href={`https://wa.me/?text=${encodeURIComponent(text)}`}><Send className="size-5 text-leaf" />{label}</a>;
}

export const PrintButton = () => <button className="btn-main" onClick={() => window.print()}>പ്രിന്റ് ചെയ്യൂ</button>;
