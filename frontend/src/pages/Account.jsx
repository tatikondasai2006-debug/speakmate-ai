import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";
import { useSetup } from "../lib/setup.jsx";
import { getPrefs, setPrefs } from "../lib/prefs.js";
import { INTERVIEWERS } from "../lib/interviewConfig.js";
import { useGet } from "../lib/useApi.js";
import { Button, Card } from "../components/ui.jsx";

function Msg({ m }) { return m ? <p role="status" className={`text-sm ${m.ok ? "text-emerald-deep" : "text-rose"}`}>{m.text}</p> : null; }

export function Profile() {
  const { user, token, updateUser } = useAuth();
  const { data: p } = useGet("/progress");
  const [name, setName] = useState(user.name);
  const [pw, setPw] = useState({ current_password: "", new_password: "" });
  const [m1, setM1] = useState(null), [m2, setM2] = useState(null);

  async function saveName(e) { e.preventDefault(); try { const u = await api("/auth/me", { method: "PATCH", token, body: { name } }); updateUser(u); setM1({ ok: true, text: "Name saved." }); } catch (er) { setM1({ text: er.message }); } }
  async function savePw(e) { e.preventDefault(); try { await api("/auth/password", { method: "POST", token, body: pw }); setPw({ current_password: "", new_password: "" }); setM2({ ok: true, text: "Password changed." }); } catch (er) { setM2({ text: er.message }); } }

  return (
    <>
      <h1 className="text-4xl font-semibold">Profile</h1>
      <Card className="mt-6 p-6"><p className="text-sm text-charcoal-muted">Email</p><p className="font-semibold">{user.email}</p>
        {p && <p className="mt-3 text-sm text-charcoal-soft">{p.count} interview{p.count === 1 ? "" : "s"} completed{p.count > 0 ? `, average score ${p.average}` : ""}.</p>}</Card>
      <Card className="mt-6 p-6"><h2 className="text-xl font-semibold">Your name</h2>
        <form onSubmit={saveName} className="mt-3 flex max-w-md gap-2"><input className="field" value={name} onChange={(e) => setName(e.target.value)} minLength={2} required aria-label="Name" /><Button type="submit">Save</Button></form><div className="mt-2"><Msg m={m1} /></div></Card>
      <Card className="mt-6 p-6"><h2 className="text-xl font-semibold">Change password</h2>
        <form onSubmit={savePw} className="mt-3 max-w-md space-y-3">
          <input className="field" type="password" placeholder="Current password" autoComplete="current-password" required value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} aria-label="Current password" />
          <input className="field" type="password" placeholder="New password (8+ characters)" autoComplete="new-password" minLength={8} required value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} aria-label="New password" />
          <Button type="submit">Change password</Button><Msg m={m2} /></form></Card>
    </>
  );
}

export function SettingsPage() {
  const { token, logout } = useAuth();
  const { setup, update } = useSetup();
  const nav = useNavigate();
  const [rate, setRate] = useState(getPrefs().speechRate);
  const [pw, setPw] = useState(""), [confirm, setConfirm] = useState(false), [err, setErr] = useState("");

  async function del(e) { e.preventDefault(); setErr(""); try { await api("/auth/delete-account", { method: "POST", token, body: { password: pw } }); ["speakmate.setup", "speakmate.prefs"].forEach((k) => localStorage.removeItem(k)); logout(); nav("/"); } catch (er) { setErr(er.message); } }

  return (
    <>
      <h1 className="text-4xl font-semibold">Settings</h1>
      <Card className="mt-6 p-6"><h2 className="text-xl font-semibold">Default interviewer</h2>
        <div className="mt-3 flex flex-wrap gap-3">{INTERVIEWERS.map((i) => <Button key={i.id} variant={setup.interviewer === i.id ? "primary" : "quiet"} aria-pressed={setup.interviewer === i.id} onClick={() => update({ interviewer: i.id })}>{i.name}</Button>)}</div></Card>
      <Card className="mt-6 p-6"><h2 className="text-xl font-semibold">Interviewer speaking speed</h2>
        <label className="mt-3 flex max-w-md items-center gap-4 text-sm">Slower
          <input type="range" min="0.7" max="1.2" step="0.05" value={rate} className="flex-1 accent-coral" aria-label="Speaking speed" onChange={(e) => { setRate(+e.target.value); setPrefs({ speechRate: +e.target.value }); }} />Faster</label>
        <p className="mt-2 text-sm text-charcoal-soft">Beginners often prefer a slower pace. Applies from your next interview.</p></Card>
      <Card className="mt-6 border-rose/30 p-6"><h2 className="text-xl font-semibold">Delete account</h2>
        <p className="mt-1 text-sm text-charcoal-soft">Permanently removes your account and every interview report. This can’t be undone.</p>
        {!confirm ? <Button variant="quiet" className="mt-4" onClick={() => setConfirm(true)}>Delete my account</Button> : (
          <form onSubmit={del} className="mt-4 flex max-w-md flex-col gap-3"><input className="field" type="password" required placeholder="Enter your password to confirm" value={pw} onChange={(e) => setPw(e.target.value)} aria-label="Password" />
            {err && <p role="alert" className="text-sm text-rose">{err}</p>}<div className="flex gap-3"><Button type="submit">Permanently delete</Button><Button variant="quiet" onClick={() => setConfirm(false)}>Cancel</Button></div></form>)}</Card>
    </>
  );
}
