import { Link } from "react-router-dom";
import { Mic, TrendingUp, TrendingDown, Sparkles, Award } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { useAuth } from "../lib/auth.jsx";
import { useGet, fmtDate } from "../lib/useApi.js";
import { categoryLabel } from "../lib/interviewConfig.js";
import { Card, ScoreRing } from "../components/ui.jsx";
import { Loading, ErrorBox } from "../components/States.jsx";

const LINES = [["overall", "Overall", "#2ECC71"], ["grammar", "Grammar", "#FF6F4E"], ["fluency", "Fluency", "#1F2937"]];

export default function Dashboard() {
  const { user } = useAuth();
  const { data: p, loading, error, reload } = useGet("/progress");
  const { data: plan } = useGet("/coach/plan");

  return (
    <>
      <h1 className="text-4xl font-semibold">Hello, {user.name.split(" ")[0]}</h1>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Card className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div><h2 className="text-2xl font-semibold">Daily English Coach</h2><p className="mt-1 text-sm text-charcoal-soft">Practice speaking with a friendly AI teacher and get corrections.</p></div>
          <Link to="/app/coach" className="btn-primary"><Sparkles className="h-4 w-4" aria-hidden />Start coaching</Link>
        </Card>
        <Card className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div><h2 className="text-2xl font-semibold">Mock Interview</h2><p className="mt-1 text-sm text-charcoal-soft">Practice a formal interview with realistic questions.</p></div>
          <Link to="/app/interview" className="btn-quiet"><Mic className="h-4 w-4" aria-hidden />New interview</Link>
        </Card>
      </div>

      {plan && (
        <Card className="mt-6 p-6">
          <h2 className="text-xl font-semibold">Today&apos;s practice plan</h2>
          <p className="mt-2 text-sm text-charcoal-soft">{plan.summary}</p>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm">{(plan.daily_tasks || []).map((t) => <li key={t}>{t}</li>)}</ul>
        </Card>
      )}

      {loading ? <Loading /> : error ? <div className="mt-6"><ErrorBox message={error} onRetry={reload} /></div> : p.count === 0 ? (
        <Card className="sm-average-card mt-6 p-6"><div className="flex items-center gap-3"><Award className="h-6 w-6 text-coral" aria-hidden /><h2 className="text-xl font-semibold">Your progress</h2></div><p className="mt-2 text-sm text-charcoal-soft">No sessions yet. Finish one coaching or interview session with at least two answers and your scores will appear here.</p></Card>
      ) : (
        <>
          <div className="mt-6 grid gap-6 sm:grid-cols-3">
            <Card className="flex items-center gap-4 p-5"><ScoreRing value={p.latest.overall} label="Latest" size={84} /><div className="text-sm text-charcoal-soft">{fmtDate(p.latest.created_at)}</div></Card>
            <Card className="sm-average-card p-5"><div className="flex items-center gap-2"><Award className="h-4 w-4 text-coral" aria-hidden /><p className="text-sm text-charcoal-muted">Average / best</p></div><p className="mt-1 font-display text-3xl font-semibold">{p.average} / {p.best}</p><p className="text-sm text-charcoal-soft">across {p.count} session{p.count > 1 ? "s" : ""}</p></Card>
            <Card className="p-5"><p className="text-sm text-charcoal-muted">Change since you started</p>
              {p.change == null ? <p className="mt-1 text-sm text-charcoal-soft">Complete two sessions to see this.</p> : (
                <p className={`mt-1 flex items-center gap-2 font-display text-3xl font-semibold ${p.change >= 0 ? "text-emerald-deep" : "text-amber"}`}>
                  {p.change >= 0 ? <TrendingUp className="h-6 w-6" aria-hidden /> : <TrendingDown className="h-6 w-6" aria-hidden />}{p.change > 0 ? "+" : ""}{p.change}</p>)}
              <p className="text-sm text-charcoal-soft">latest vs first sessions</p></Card>
          </div>

          <Card className="mt-6 p-6">
            <h2 className="text-xl font-semibold">Score over time</h2>
            {p.trend.length < 2 ? <p className="mt-2 text-sm text-charcoal-soft">A second session will draw your trend line.</p> : (
              <div className="mt-4 h-64" role="img" aria-label="Line chart of overall, grammar and fluency scores across your sessions">
                <ResponsiveContainer><LineChart data={p.trend.map((t, i) => ({ ...t, n: `#${i + 1}` }))}>
                  <CartesianGrid stroke="#F2DDD4" vertical={false} /><XAxis dataKey="n" tick={{ fontSize: 12 }} /><YAxis domain={[0, 100]} tick={{ fontSize: 12 }} width={32} />
                  <Tooltip /><Legend />
                  {LINES.map(([k, name, color]) => <Line key={k} type="monotone" dataKey={k} name={name} stroke={color} strokeWidth={k === "overall" ? 3 : 1.5} dot={{ r: 3 }} />)}
                </LineChart></ResponsiveContainer></div>)}
          </Card>

          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <Card className="p-6"><h2 className="text-xl font-semibold">Average by topic</h2>
              <ul className="mt-3 space-y-3">{Object.entries(p.by_category || {}).map(([c, v]) => (
                <li key={c} className="text-sm"><div className="flex justify-between"><span>{categoryLabel(c)}</span><span className="font-semibold">{v}</span></div>
                  <div className="mt-1 h-2 rounded-full bg-ivory-sunk"><div className="h-2 rounded-full bg-emerald" style={{ width: `${v}%` }} /></div></li>))}</ul></Card>
            <Card className="p-6"><h2 className="text-xl font-semibold">Weekly activity</h2>
              {(p.weekly || []).length === 0 ? <p className="mt-2 text-sm text-charcoal-soft">Your weekly practice will appear here.</p> : (
                <ul className="mt-3 space-y-3">{p.weekly.map((w) => (
                  <li key={w.week} className="text-sm flex items-center justify-between gap-3"><span className="text-charcoal-soft">{w.week}</span><span className="font-semibold">{w.sessions} session{w.sessions>1?"s":""} · {w.minutes} min · avg {w.avg_overall}</span></li>
                ))}</ul>)}
              {p.practice_minutes ? <p className="mt-4 text-xs text-charcoal-muted">Total practice time: {p.practice_minutes} minutes.</p> : null}
            </Card>
          </div>
        </>
      )}
    </>
  );
}
