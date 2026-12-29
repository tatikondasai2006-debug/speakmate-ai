import { Link } from "react-router-dom";
import { useGet, fmtDate } from "../lib/useApi.js";
import { Card, Badge } from "../components/ui.jsx";
import { Loading, ErrorBox } from "../components/States.jsx";

export default function Improve() {
  const { data: d, loading, error, reload } = useGet("/improve");
  if (loading) return <Loading />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const empty = d.corrections.length === 0 && d.exercises.length === 0;
  return (
    <>
      <h1 className="text-4xl font-semibold">English Improvement Centre</h1>
      <p className="mt-2 text-charcoal-soft">Built from your own interviews: the mistakes you actually made, the words to try, and exercises to do next.</p>
      {empty ? <Card className="mt-6 p-6 text-sm text-charcoal-soft">Nothing to practise yet. <Link to="/app/interview" className="font-semibold text-coral hover:text-coral-deep">Complete an interview</Link> and your corrections will collect here.</Card> : (
        <>
          {d.weaknesses.length > 0 && <Card className="mt-6 p-6"><h2 className="text-xl font-semibold">Patterns that keep coming up</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm">{d.weaknesses.map((w) => <li key={w}>{w}</li>)}</ul></Card>}
          <section className="mt-8"><h2 className="text-2xl font-semibold">Sentences to remember</h2>
            <div className="mt-4 space-y-4">{d.corrections.map((c, i) => (
              <Card key={i} className="p-5">
                {c.type && <Badge tone="amber">{String(c.type).replace(/_/g, " ")}</Badge>}
                <p className={`${c.type ? "mt-2" : ""} text-charcoal-muted line-through decoration-rose/60`}>{c.original}</p>
                <p className="mt-2 font-display text-xl">{c.corrected}</p><p className="mt-2 text-sm text-charcoal-soft">{c.explanation}</p>
                {c.example && <p className="mt-2 text-sm"><span className="font-semibold">Example: </span>{c.example}</p>}
                <Link to={`/app/history/${c.session_id}`} className="mt-2 inline-block text-xs font-semibold text-coral hover:text-coral-deep">From your session on {fmtDate(c.created_at)}</Link></Card>))}</div></section>
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {d.vocabulary.length > 0 && <Card className="p-6"><h2 className="text-xl font-semibold">Words to start using</h2><div className="mt-3 flex flex-wrap gap-2">{d.vocabulary.map((w) => <Badge key={w}>{w}</Badge>)}</div></Card>}
            {Object.keys(d.fillers).length > 0 && <Card className="p-6"><h2 className="text-xl font-semibold">Filler words to cut</h2><div className="mt-3 flex flex-wrap gap-2">{Object.entries(d.fillers).map(([w, n]) => <Badge key={w} tone="amber">“{w}” × {n}</Badge>)}</div>
              <p className="mt-3 text-sm text-charcoal-soft">Replace a filler with a short silent pause. It sounds more confident.</p></Card>}
          </div>
          {d.exercises.length > 0 && <Card className="mt-6 p-6"><h2 className="text-xl font-semibold">Practice exercises</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm">{d.exercises.map((e) => <li key={e}>{e}</li>)}</ul></Card>}
        </>)}
    </>
  );
}
