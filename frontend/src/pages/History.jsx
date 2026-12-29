import { Link, useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Trash2, ChevronRight } from "lucide-react";
import { useState } from "react";
import { api } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";
import { useGet, fmtDate } from "../lib/useApi.js";
import { categoryLabel } from "../lib/interviewConfig.js";
import { Card, Badge, Button } from "../components/ui.jsx";
import { Loading, ErrorBox } from "../components/States.jsx";
import ReportView from "../components/ReportView.jsx";

const label = categoryLabel;

export function HistoryList() {
  const { data, loading, error, reload } = useGet("/sessions");
  return (
    <>
      <h1 className="text-4xl font-semibold">Interview history</h1>
      {loading ? <Loading /> : error ? <div className="mt-6"><ErrorBox message={error} onRetry={reload} /></div> : data.length === 0 ? (
        <Card className="mt-6 p-6 text-sm text-charcoal-soft">Nothing here yet. <Link to="/app/interview" className="font-semibold text-coral hover:text-coral-deep">Start your first interview</Link>.</Card>
      ) : (
        <ul className="mt-6 space-y-3">{data.map((s) => (
          <li key={s.id}><Link to={`/app/history/${s.id}`} className="card flex items-center gap-4 p-4 transition-colors hover:bg-ivory-sunk">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-emerald-tint font-display text-xl font-semibold text-emerald-deep">{s.overall}</span>
            <span className="flex-1"><span className="block font-semibold">{label(s.category)}</span>
              <span className="text-sm text-charcoal-soft">{fmtDate(s.created_at)} · {s.interviewer} · {s.duration_minutes} min</span></span>
            <Badge tone="neutral">{s.level}</Badge><ChevronRight className="h-4 w-4 text-charcoal-muted" aria-hidden /></Link></li>))}</ul>
      )}
    </>
  );
}

export function HistoryDetail() {
  const { id } = useParams();
  const { token } = useAuth();
  const nav = useNavigate();
  const { data, loading, error, reload } = useGet(`/sessions/${id}`);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);

  async function remove() {
    setBusy(true);
    try { await api(`/sessions/${id}`, { method: "DELETE", token }); nav("/app/history"); } catch { setBusy(false); }
  }
  if (loading) return <Loading />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  return (
    <>
      <Link to="/app/history" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-charcoal-soft"><ArrowLeft className="h-4 w-4" aria-hidden />All interviews</Link>
      <p className="mb-1 text-sm text-charcoal-soft">{label(data.category)} · {fmtDate(data.created_at)} · {data.interviewer}</p>
      <ReportView report={data.report}>
        <div className="mt-8">
          {confirm ? <span className="flex items-center gap-3 text-sm">Delete this interview?<Button variant="quiet" onClick={remove} loading={busy}>Yes, delete</Button><Button variant="quiet" onClick={() => setConfirm(false)}>Keep it</Button></span>
            : <Button variant="quiet" onClick={() => setConfirm(true)}><Trash2 className="h-4 w-4" aria-hidden />Delete interview</Button>}
        </div>
      </ReportView>
    </>
  );
}
