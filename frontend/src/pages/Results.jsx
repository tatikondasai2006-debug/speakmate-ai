import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, ArrowRight, RefreshCw } from "lucide-react";
import { useAuth } from "../lib/auth.jsx";
import { api } from "../lib/api.js";
import { Button, Card } from "../components/ui.jsx";
import ReportView from "../components/ReportView.jsx";
import { SESSION_KEY } from "./LiveInterview.jsx";

const REPORT_KEY = "speakmate.lastReport";
const load = (k) => { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } };

export default function Results() {
  const { token } = useAuth();
  const [report, setReport] = useState(() => load(REPORT_KEY)?.report ?? null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(!report);

  const run = useCallback(async () => {
    const s = load(SESSION_KEY);
    if (!s) { setError("There's no finished interview to review yet."); setBusy(false); return; }
    setBusy(true); setError("");
    try {
      const names = { male: "Arjun", female: "Meera", panel: "Arjun & Meera" };
      const res = await api("/interview/analyze", { method: "POST", token, body: {
        interviewer_name: names[s.setup.interviewer] || "Meera", category: s.setup.category, level: s.setup.level, duration_minutes: s.setup.duration,
        mode: s.setup.mode || ((s.setup.category || "").startsWith("coach_") ? "coach" : "interview"),
        turns: s.turns.map((t) => ({ role: t.role, content: t.content, words: t.words || 0, duration_ms: t.durationMs || 0 })),
      } });
      sessionStorage.setItem(REPORT_KEY, JSON.stringify(res));
      setReport(res.report);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }, [token]);

  useEffect(() => { if (!report) run(); }, [report, run]);

  if (busy) return <p className="mt-20 flex items-center justify-center gap-2 text-charcoal-soft" role="status"><Loader2 className="h-5 w-5 animate-spin" aria-hidden />Your coach is reviewing the conversation…</p>;
  if (error || !report) return (
    <Card className="p-6"><p role="alert" className="text-rose">{error}</p>
      <div className="mt-4 flex gap-3"><Button onClick={run}><RefreshCw className="h-4 w-4" aria-hidden />Try again</Button><Link to={(load(SESSION_KEY)?.setup?.mode === "coach" || (load(SESSION_KEY)?.setup?.category||"").startsWith("coach_")) ? "/app/coach" : "/app/interview"} className="btn-quiet">New session</Link></div></Card>
  );

  const s = load(SESSION_KEY);
  const coach = report?.mode === "coach" || s?.setup?.mode === "coach" || (s?.setup?.category || "").startsWith("coach_");
  return (
    <ReportView report={report}>
      <div className="mt-8 flex gap-3">
        <Link to={coach ? "/app/coach" : "/app/interview"} onClick={() => { sessionStorage.removeItem(REPORT_KEY); sessionStorage.removeItem(SESSION_KEY); }} className="btn-primary">Practise again<ArrowRight className="h-4 w-4" aria-hidden /></Link>
        <Link to="/app" className="btn-quiet">Back to dashboard</Link>
      </div>
    </ReportView>
  );
}
