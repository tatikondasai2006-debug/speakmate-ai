import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, ArrowLeft, Play } from "lucide-react";
import { useSetup } from "../lib/setup.jsx";
import { INTERVIEWERS, CATEGORIES, LEVELS, DURATIONS } from "../lib/interviewConfig.js";
import Avatar from "../components/Avatar.jsx";
import { Button, Card, Badge } from "../components/ui.jsx";

const STEPS = ["Interviewer", "Topic", "Details"];

function Choice({ selected, onClick, children, className = "" }) {
  return (
    <button type="button" aria-pressed={selected} onClick={onClick}
      className={`relative rounded-card border p-5 text-left transition-all duration-200 hover:-translate-y-0.5 ${selected ? "border-coral bg-coral-tint shadow-card" : "border-line bg-white hover:border-peach hover:shadow-card"} ${className}`}>
      {selected && <Check className="absolute right-4 top-4 h-4 w-4 text-coral-deep" aria-hidden />}
      {children}
    </button>
  );
}

export default function InterviewSetup() {
  const { setup, update } = useSetup();
  const nav = useNavigate();
  const [step, setStep] = useState(0);
  const interviewer = INTERVIEWERS.find((i) => i.id === setup.interviewer);
  const category = CATEGORIES.find((c) => c.id === setup.category);
  const canNext = step === 0 ? !!setup.interviewer : step === 1 ? !!category : true;

  return (
    <>
      <h1 className="text-4xl font-semibold">New interview</h1>
      <ol className="mt-5 flex gap-2 text-sm font-semibold" aria-label="Progress">
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === step ? "step" : undefined}
            className={`rounded-full px-3.5 py-1.5 ${i === step ? "bg-charcoal text-ivory" : i < step ? "bg-emerald-tint text-emerald-deep" : "bg-ivory-sunk text-charcoal-muted"}`}>{s}</li>
        ))}
      </ol>

      <section className="mt-8">
        {step === 0 && (
          <>
            <h2 className="text-2xl font-semibold">Who would you like to practise with?</h2>
            <p className="mt-1 text-sm text-charcoal-soft">Your interviewer stays the same for the whole session. You can change them before the next one.</p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {INTERVIEWERS.map((i) => (
                <Choice key={i.id} selected={setup.interviewer === i.id} onClick={() => update({ interviewer: i.id, mode: "interview" })} className="flex flex-col gap-3">
                  {i.id === "panel" ? (
                    <div className="flex h-[84px] items-center gap-2">
                      <Avatar gender="male" size={68} />
                      <Avatar gender="female" size={68} />
                    </div>
                  ) : (
                    <Avatar gender={i.id} size={84} />
                  )}
                  <span><span className="block font-display text-2xl font-semibold">{i.name}</span>
                    <span className="block text-sm font-semibold text-coral-deep">{i.title}</span>
                    <span className="mt-2 block text-sm text-charcoal-soft">{i.blurb}</span></span>
                </Choice>
              ))}
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <h2 className="text-2xl font-semibold">What do you want to practise?</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {CATEGORIES.map(({ id, label, desc, icon: Icon, recommended }) => (
                <Choice key={id} selected={setup.category === id} className="flex gap-4"
                  onClick={() => update({ category: id, mode: "interview", ...(id === "daily15" ? { duration: 15 } : setup.category === "daily15" ? { duration: 10 } : {}) })}>
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-coral" aria-hidden />
                  <span><span className="flex items-center gap-2 font-semibold">{label}{recommended && <Badge>Recommended</Badge>}</span><span className="mt-1 block text-sm text-charcoal-soft">{desc}</span></span>
                </Choice>
              ))}
            </div>
          </>
        )}

        {step === 2 && (
          <div className="grid gap-8 lg:grid-cols-[1fr_280px]">
            <div className="space-y-8">
              <div>
                <h2 className="text-2xl font-semibold">Difficulty</h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  {LEVELS.map((l) => (
                    <Choice key={l.id} selected={setup.level === l.id} onClick={() => update({ level: l.id })}>
                      <span className="block font-semibold">{l.label}</span><span className="mt-1 block text-sm text-charcoal-soft">{l.desc}</span>
                    </Choice>
                  ))}
                </div>
              </div>
              <div>
                <h2 className="text-2xl font-semibold">Length</h2>
                {setup.category === "daily15" && <p className="mt-4 text-sm text-charcoal-soft">This session is always 15 minutes: 5 minutes of everyday conversation, 5 minutes of topic speaking, then 5 minutes where your interviewer goes through your mistakes with you.</p>}
                <div className={`mt-4 flex flex-wrap gap-3 ${setup.category === "daily15" ? "hidden" : ""}`}>
                  {DURATIONS.map((d) => (
                    <Choice key={d} selected={setup.duration === d} onClick={() => update({ duration: d })} className="!px-6 !py-3">
                      <span className="font-semibold">{d} minutes</span>
                    </Choice>
                  ))}
                </div>
              </div>
            </div>
            <Card className="h-fit p-5">
              <h2 className="text-lg font-semibold">Your session</h2>
              <dl className="mt-3 space-y-2 text-sm">
                {[["Interviewer", interviewer?.name], ["Topic", category?.label], ["Level", LEVELS.find((l) => l.id === setup.level).label], ["Length", `${setup.duration} minutes`]].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3"><dt className="text-charcoal-muted">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>
                ))}
              </dl>
              <p className="mt-4 text-xs text-charcoal-muted">You’ll need a microphone. Chrome or Edge gives the best speech recognition.</p>
            </Card>
          </div>
        )}
      </section>

      <div className="mt-10 flex justify-between">
        <Button variant="quiet" onClick={() => setStep(step - 1)} disabled={step === 0}><ArrowLeft className="h-4 w-4" aria-hidden />Back</Button>
        {step < 2
          ? <Button onClick={() => setStep(step + 1)} disabled={!canNext}>Continue</Button>
          : <Button onClick={() => { update({ mode: "interview" }); nav("/app/interview/live"); }}><Play className="h-4 w-4" aria-hidden />Start interview</Button>}
      </div>
    </>
  );
}
