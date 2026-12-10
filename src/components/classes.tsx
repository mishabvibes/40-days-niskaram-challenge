"use client";
import { useActionState, useState, useTransition } from "react";
import { addClass, resetTeacherPassword, type Created } from "@/app/actions/admin";
import { Note, ShareText } from "./admin-ui";

/** The password exists in readable form only here, until the page is left. */
function Login({ r }: { r: Created | null }) {
  if (!r?.login) return null;
  const { name, username, password } = r.login;
  const text = ["🕌 *40 ദിവസം നിസ്കാര ചലഞ്ച്*", "", `${name}, നിങ്ങളുടെ ക്ലാസിന്റെ ഡാഷ്ബോർഡ്:`, `${window.location.origin}/admin`, "", `യൂസർനെയിം: ${username}`, `പാസ്‌വേഡ്: ${password}`, "", "കയറിയ ശേഷം സെറ്റിങ്സിൽ പാസ്‌വേഡ് മാറ്റുക."].join("\n");
  return (
    <div className="space-y-2 rounded-xl border-2 border-kasavu bg-kasavu-pale p-3">
      <p>യൂസർനെയിം: <b>{username}</b><br />പാസ്‌വേഡ്: <b className="break-all">{password}</b></p>
      <p className="text-sm">ഈ പാസ്‌വേഡ് ഇനി കാണില്ല. ഇപ്പോൾ തന്നെ ഉസ്താദിന് മാത്രം അയക്കൂ.</p>
      <ShareText text={text} label="ഉസ്താദിന് അയക്കൂ" />
    </div>
  );
}

export function AddClass({ teachers, places, today }: { teachers: { id: string; name: string; username: string }[]; places: string[]; today: string }) {
  const [r, action, busy] = useActionState(addClass, null);
  const [teacher, setTeacher] = useState("new");
  return (
    <details className="card">
      <summary className="cursor-pointer font-head text-lg font-bold">പുതിയ ക്ലാസ് ചേർക്കൂ</summary>
      <form className="mt-3 space-y-3" action={action}>
        <label className="block">ക്ലാസിന്റെ പേര്<input name="className" required maxLength={60} className="field mt-1" /></label>
        <label className="block">ഉസ്താദ്
          <select name="teacher" value={teacher} onChange={(e) => setTeacher(e.target.value)} className="field mt-1">
            <option value="new">പുതിയ ഉസ്താദ്</option>
            {teachers.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.username})</option>)}
          </select></label>
        {teacher === "new" && (
          <>
            <label className="block">ഉസ്താദിന്റെ പേര്<input name="name" required maxLength={60} autoComplete="off" className="field mt-1" /></label>
            <label className="block">യൂസർനെയിം (ഇംഗ്ലീഷിൽ)<input name="username" required minLength={3} maxLength={30} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} className="field mt-1" /></label>
          </>
        )}
        <label className="block">ചലഞ്ച് തുടങ്ങുന്ന ദിവസം<input name="startDate" type="date" min={today} required className="field mt-1" /></label>
        <label className="block">ജില്ല<select name="place" defaultValue="മലപ്പുറം" className="field mt-1">{places.map((p) => <option key={p}>{p}</option>)}</select></label>
        <button className="btn-main w-full" disabled={busy}>ക്ലാസ് ചേർക്കൂ</button>
      </form>
      <div className="mt-3 space-y-3"><Note r={r} /><Login r={r} /></div>
    </details>
  );
}

export function ResetTeacher({ id, name, username }: { id: string; name: string; username: string }) {
  const [r, setR] = useState<Created | null>(null);
  const [ask, setAsk] = useState(false);
  const [busy, start] = useTransition();
  return (
    <li className="space-y-2 py-2">
      <div className="flex items-center justify-between gap-3">
        <span className="min-w-0"><b>{name}</b><span className="block text-sm text-soft">{username}</span></span>
        <button className="btn-plain shrink-0" disabled={busy} onClick={() => setAsk(true)}>പുതിയ പാസ്‌വേഡ്</button>
      </div>
      {ask && (
        <div role="alert" className="rounded-xl border-2 border-missed p-3">
          <p className="font-semibold">{name}: പഴയ പാസ്‌വേഡ് പിന്നെ പ്രവർത്തിക്കില്ല. എല്ലാ ഫോണിലും വീണ്ടും ലോഗിൻ ചെയ്യണം.</p>
          <div className="mt-2 flex gap-2">
            <button className="btn bg-missed text-white" disabled={busy} onClick={() => start(async () => { setR(await resetTeacherPassword(id)); setAsk(false); })}>പാസ്‌വേഡ് മാറ്റൂ</button>
            <button className="btn-plain" onClick={() => setAsk(false)}>വേണ്ട</button>
          </div>
        </div>
      )}
      <Note r={r} /><Login r={r} />
    </li>
  );
}
