import { RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer } from "recharts";
import { Check, TriangleAlert, Info } from "lucide-react";
import { Card, ScoreRing, Badge } from "./ui.jsx";

/** The full report layout, shared by the post-interview page and History. */
export default function ReportView({ report, children }) {
  const { scores, metrics: m } = report;
  const radar = [["Grammar", scores.grammar], ["Vocabulary", scores.vocabulary], ["Fluency", scores.fluency], ["Relevance", scores.relevance]].map(([k, v]) => ({ k, v }));
  const paceText = m.wpm == null ? "Not measured (typed answers)" : `${m.wpm} words/min · ${m.pace}`;

  return (
    <>
      <h1 className="text-4xl font-semibold">Your feedback</h1>
      <p className="mt-2 flex items-start gap-2 text-sm text-charcoal-muted"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />Grammar, vocabulary, fluency and relevance scores are AI estimates from the transcript. Pace and filler words are measured. Pronunciation isn’t scored because browser speech recognition can’t analyse it reliably.</p>

      <Card className="mt-6 grid gap-6 p-6 md:grid-cols-[auto_1fr_260px] md:items-center">
        <ScoreRing value={report.overall} label="Overall" size={132} />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {radar.map(({ k, v }) => <ScoreRing key={k} value={v} label={k} size={84} />)}
        </div>
        <div className="h-48" aria-hidden>
          <ResponsiveContainer><RadarChart data={radar} outerRadius="72%"><PolarGrid stroke="#F2DDD4" /><PolarAngleAxis dataKey="k" tick={{ fill: "#4B5563", fontSize: 12 }} />
            <Radar dataKey="v" stroke="#2ECC71" fill="#2ECC71" fillOpacity={0.22} /></RadarChart></ResponsiveContainer>
        </div>
      </Card>

      <Card className="mt-6 p-6">
        <h2 className="text-xl font-semibold">Speaking measurements</h2>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-4">
          {[["Speaking pace", paceText], ["Average answer", `${m.avg_answer_words} words`], ["Filler words", `${m.filler_per_100_words} per 100 words`], ["Hedging phrases", `${m.hedging_phrases} (e.g. “I think”)`]].map(([k, v]) => (
            <div key={k}><dt className="text-charcoal-muted">{k}</dt><dd className="mt-0.5 font-semibold">{v}</dd></div>))}
        </dl>
        {(Object.keys(m.fillers).length > 0 || Object.keys(m.repeated_words).length > 0) && (
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            {Object.entries(m.fillers).map(([w, n]) => <Badge key={w} tone="amber">“{w}” × {n}</Badge>)}
            {Object.entries(m.repeated_words).map(([w, n]) => <Badge key={`r${w}`} tone="rose">repeated “{w}” × {n}</Badge>)}
          </div>)}
      </Card>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <Card className="p-6"><h2 className="text-xl font-semibold">Strengths</h2>
          <ul className="mt-3 space-y-2 text-sm">{report.strengths.map((s) => <li key={s} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald" aria-hidden />{s}</li>)}</ul></Card>
        <Card className="p-6"><h2 className="text-xl font-semibold">To work on</h2>
          <ul className="mt-3 space-y-2 text-sm">{report.weaknesses.map((s) => <li key={s} className="flex gap-2"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber" aria-hidden />{s}</li>)}</ul></Card>
      </div>

      <section className="mt-8" aria-labelledby="fix">
        <h2 id="fix" className="text-2xl font-semibold">Sentences to fix</h2>
        {report.corrections.length === 0
          ? <Card className="mt-4 p-6 text-sm text-charcoal-soft">No clear mistakes found in your answers. Nice work.</Card>
          : <div className="mt-4 space-y-4">{report.corrections.map((c, i) => (
            <Card key={i} className="p-5">
              {c.type && <Badge tone="amber">{String(c.type).replace(/_/g, " ")}</Badge>}
              <p className={`${c.type ? "mt-2" : ""} text-charcoal-muted line-through decoration-rose/60`}>{c.original}</p>
              <p className="mt-2 font-display text-xl text-charcoal">{c.corrected}</p>
              <p className="mt-2 text-sm text-charcoal-soft">{c.explanation}</p>
              {c.example && <p className="mt-2 text-sm"><span className="font-semibold">Example: </span>{c.example}</p>}
              {c.better_vocabulary?.length > 0 && <p className="mt-2 text-sm"><span className="font-semibold">Stronger words: </span>{c.better_vocabulary.join(", ")}</p>}
              {c.alternative && <p className="mt-1 text-sm"><span className="font-semibold">Another way to say it: </span>{c.alternative}</p>}
            </Card>))}</div>}
      </section>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <Card className="p-6"><h2 className="text-xl font-semibold">How to improve</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm">{report.improvements.map((s) => <li key={s}>{s}</li>)}</ul></Card>
        <Card className="p-6"><h2 className="text-xl font-semibold">Practise today</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm">{report.exercises.map((s) => <li key={s}>{s}</li>)}</ul></Card>
      </div>
      {children}
    </>
  );
}
