import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Mic, ArrowRight, CheckCircle2, MessageSquareText, GitBranch,
  LineChart, ShieldCheck, Gauge, BrainCircuit, Users,
} from "lucide-react";
import { ScoreRing } from "../components/ui.jsx";
import SplashIntro from "../components/SplashIntro.jsx";
import BrandLogo from "../components/BrandLogo.jsx";
import { CATEGORIES, COACH_MODES, INTERVIEWERS } from "../lib/interviewConfig.js";

const COLOR_STOPS = [
  [255, 111, 78],  // Coral (#FF6F4E)
  [255, 177, 153], // Peach (#FFB199)
  [46, 204, 113],  // Green (#2ECC71)
];

function lerpColor(t) {
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * (COLOR_STOPS.length - 1);
  const idx = Math.min(COLOR_STOPS.length - 2, Math.floor(scaled));
  const local = scaled - idx;
  const a = COLOR_STOPS[idx];
  const b = COLOR_STOPS[idx + 1];
  const r = Math.round(a[0] + (b[0] - a[0]) * local);
  const g = Math.round(a[1] + (b[1] - a[1]) * local);
  const bl = Math.round(a[2] + (b[2] - a[2]) * local);
  return `${r}, ${g}, ${bl}`;
}

const STEPS = [
  { num: "01", title: "Speak aloud", desc: "Answer a warm voice interviewer right in your browser." },
  { num: "02", title: "Fix real sentences", desc: "Get exact corrections, rules, and stronger words." },
  { num: "03", title: "Track fluency", desc: "Watch pace, fillers, and scores grow every session." },
];

const OUTCOMES = [
  {
    icon: MessageSquareText,
    title: "Real face-to-face feel",
    desc: "Step into a distraction-free 1-on-1 meeting room with voice conversation and optional local camera preview.",
  },
  {
    icon: GitBranch,
    title: "Deep follow-up questions",
    desc: "Your interviewer listens closely and digs into your actual answer — asking why, how, and for real examples.",
  },
  {
    icon: LineChart,
    title: "Actionable sentence fixes",
    desc: "Finish every session with side-by-side corrections, grammar rules, stronger words, and daily practice tasks.",
  },
];

const SAMPLES = [
  {
    tag: "Tense",
    said: "I am going to college yesterday.",
    better: "I went to college yesterday.",
    note: "Use the past tense for actions that happened yesterday.",
    scores: { grammar: 78, vocabulary: 71, relevance: 84 },
  },
  {
    tag: "Fillers",
    said: "Um, like, I basically know Python and stuff.",
    better: "I have hands-on experience building projects in Python.",
    note: "Drop filler words and name what you actually built.",
    scores: { grammar: 82, vocabulary: 86, relevance: 90 },
  },
  {
    tag: "Clarity",
    said: "My strength is I am working hard very much.",
    better: "One of my strengths is staying consistent under deadlines.",
    note: "Specific phrasing sounds more confident in interviews.",
    scores: { grammar: 80, vocabulary: 84, relevance: 88 },
  },
];

const WAVE_BARS = [0.45, 0.9, 0.6, 1, 0.5, 0.8, 0.4, 0.75, 0.55];

const TRUST_ITEMS = [
  {
    icon: Gauge,
    badge: "Measured",
    badgeClass: "bg-emerald-tint text-emerald-deep",
    title: "Real speaking stats",
    desc: "Speaking pace (WPM), filler words, repeated words, and answer length are calculated directly from your timings and transcript.",
  },
  {
    icon: BrainCircuit,
    badge: "AI Estimate",
    badgeClass: "bg-coral-tint text-coral-deep",
    title: "Transparent scoring",
    desc: "Grammar, vocabulary, fluency, and relevance are clearly labelled as AI estimates. No fake pronunciation score.",
  },
  {
    icon: ShieldCheck,
    badge: "Private",
    badgeClass: "bg-emerald-tint text-emerald-deep",
    title: "No audio or video stored",
    desc: "Speech recognition and your optional camera stay in your browser. Only text transcripts are analysed for feedback.",
  },
];

// Curated mix of real interview + coach modes (no duplicate labels, no invented modes).
const FEATURED_MODES = [
  CATEGORIES[0], // Daily English - 15 minutes
  CATEGORIES[2], // HR mock interview
  CATEGORIES[3], // Technical interview
  CATEGORIES[4], // Self-introduction
  CATEGORIES[5], // Group discussion
  CATEGORIES[7], // Campus placement
  COACH_MODES[6], // Storytelling
  COACH_MODES[7], // Professional communication
];

function CornerAccent({ position }) {
  const styles = {
    tl: "left-0 top-0 rounded-tl-[24px] border-l-2 border-t-2",
    tr: "right-0 top-0 rounded-tr-[24px] border-r-2 border-t-2",
    bl: "bottom-0 left-0 rounded-bl-[24px] border-b-2 border-l-2",
    br: "bottom-0 right-0 rounded-br-[24px] border-b-2 border-r-2",
  }[position];
  return (
    <span
      aria-hidden="true"
      className={`absolute h-8 w-8 border-coral/50 sm:h-10 sm:w-10 ${styles}`}
    />
  );
}

function WarmBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 select-none overflow-hidden"
      style={{ background: "linear-gradient(110deg, #FFF7F2, #FFE0D6)" }}
    >
      {/* Subtle architectural grid (very light, never heavy black) */}
      <div className="sm-subtle-grid absolute inset-0" />

      {/* Soft decorative peach/coral ambient orbs */}
      <div
        className="sm-drift-warm absolute -right-24 -top-28 h-[28rem] w-[28rem] rounded-full opacity-25 blur-3xl"
        style={{ background: "linear-gradient(135deg, #FFB199, #FF6F4E)" }}
      />
      <div
        className="sm-float-soft absolute -bottom-32 -left-24 h-[26rem] w-[26rem] rounded-full opacity-20 blur-3xl"
        style={{ background: "linear-gradient(135deg, #FFE0D6, #FFB199)" }}
      />

      {/* Cursor-reactive subtle color-shifting lens & illuminated grid */}
      <div
        className="hidden transition-opacity duration-300 lg:block"
        style={{ opacity: "var(--spot-opacity, 0)" }}
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(320px circle at var(--mx, 50%) var(--my, 50%), rgba(var(--accent-rgb, 255, 111, 78), 0.16), rgba(var(--accent-rgb, 255, 111, 78), 0.04) 45%, transparent 72%)",
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(var(--accent-rgb, 255, 111, 78), 0.34) 1px, transparent 1px), linear-gradient(to bottom, rgba(var(--accent-rgb, 255, 111, 78), 0.34) 1px, transparent 1px)",
            backgroundSize: "36px 36px",
            WebkitMaskImage:
              "radial-gradient(220px circle at var(--mx, 50%) var(--my, 50%), #000 0%, transparent 100%)",
            maskImage:
              "radial-gradient(220px circle at var(--mx, 50%) var(--my, 50%), #000 0%, transparent 100%)",
          }}
        />
      </div>

      {/* Glowing moving four-sided inset frame (transparent center preserves grid & spotlight) */}
      <div className="pointer-events-none absolute inset-3 sm:inset-5">
        <div
          aria-hidden="true"
          className="sm-glow-ring-mask absolute -inset-[2px] overflow-hidden rounded-[26px] p-[5px] opacity-55 blur-[6px]"
        >
          <div
            className="sm-border-spin absolute left-1/2 top-1/2 h-[160vmax] w-[160vmax]"
            style={{
              background:
                "conic-gradient(from 0deg, #FFD2C2 0deg, #FF9470 55deg, #FF5A36 105deg, #FF7E57 145deg, #FFF0E6 190deg, #27E076 250deg, #6FF0A6 290deg, #FFD2C2 360deg)",
            }}
          />
        </div>

        <div
          aria-hidden="true"
          className="sm-glow-ring-mask absolute inset-0 overflow-hidden rounded-[24px] p-[3px]"
        >
          <div
            className="sm-border-spin absolute left-1/2 top-1/2 h-[160vmax] w-[160vmax]"
            style={{
              background:
                "conic-gradient(from 0deg, #FFD2C2 0deg, #FF9470 55deg, #FF5A36 105deg, #FF7E57 145deg, #FFF0E6 190deg, #27E076 250deg, #6FF0A6 290deg, #FFD2C2 360deg)",
              filter: "saturate(1.2) brightness(1.06)",
            }}
          />
        </div>

        <CornerAccent position="tl" />
        <CornerAccent position="tr" />
        <CornerAccent position="bl" />
        <CornerAccent position="br" />
      </div>
    </div>
  );
}

function HeroIllustration() {
  return (
    <div className="relative mx-auto flex w-full max-w-[600px] items-center justify-center lg:max-w-none">
      <div
        aria-hidden="true"
        className="absolute inset-x-8 inset-y-6 rounded-full opacity-35 blur-3xl"
        style={{ background: "linear-gradient(135deg, #FFB199, #FF6F4E)" }}
      />
      <div
        aria-hidden="true"
        className="absolute bottom-2 left-1/2 h-6 w-[78%] -translate-x-1/2 rounded-full bg-charcoal/10 blur-md"
      />
      <img
        src="/hero-interview.webp"
        alt="Student practising a mock interview with a friendly AI interviewer"
        width="1536"
        height="1024"
        className="sm-float-soft relative z-10 h-auto w-full select-none object-contain drop-shadow-[0_18px_32px_rgba(31,41,55,0.12)] transition-transform duration-300 hover:scale-[1.015]"
        draggable={false}
      />
    </div>
  );
}

function InterviewerPortrait({ id, name }) {
  if (id === "panel") {
    return (
      <div className="relative flex h-44 items-end justify-center gap-3 overflow-hidden rounded-t-card border-b border-line bg-[linear-gradient(145deg,#FFF7F2,#FFE0D6)] px-4 pt-4">
        <img
          src="/arjun-portrait.webp"
          alt="Arjun"
          width="512"
          height="512"
          className="h-36 w-36 rounded-2xl border-2 border-white object-cover object-top shadow-card transition-transform duration-300 group-hover:-translate-y-0.5"
          loading="lazy"
          draggable={false}
        />
        <img
          src="/meera-portrait.webp"
          alt="Meera"
          width="512"
          height="512"
          className="h-36 w-36 rounded-2xl border-2 border-white object-cover object-top shadow-card transition-transform duration-300 group-hover:-translate-y-0.5"
          loading="lazy"
          draggable={false}
        />
      </div>
    );
  }
  const src = id === "male" ? "/arjun-portrait.webp" : "/meera-portrait.webp";
  return (
    <div className="relative h-44 overflow-hidden rounded-t-card border-b border-line bg-[linear-gradient(145deg,#FFF7F2,#FFE0D6)]">
      <img
        src={src}
        alt={`${name} portrait`}
        width="512"
        height="512"
        className="h-full w-full object-cover object-[50%_22%] transition-transform duration-300 group-hover:scale-[1.03]"
        loading="lazy"
        draggable={false}
      />
    </div>
  );
}

function SampleReportPreview() {
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;
    const timer = setInterval(() => setIdx((i) => (i + 1) % SAMPLES.length), 4600);
    return () => clearInterval(timer);
  }, [paused]);

  const sample = SAMPLES[idx];

  return (
    <div
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative overflow-hidden rounded-panel border border-line bg-white p-6 shadow-lift sm:p-8">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1.5"
          style={{ background: "linear-gradient(135deg, #FFB199, #FF6F4E)" }}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div className="flex items-center gap-2" role="tablist" aria-label="Sample corrections">
            {SAMPLES.map((s, i) => (
              <button
                key={s.tag}
                type="button"
                role="tab"
                aria-selected={i === idx}
                onClick={() => setIdx(i)}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-all ${
                  i === idx
                    ? "bg-coral text-white shadow-card"
                    : "bg-ivory-sunk text-charcoal-soft hover:bg-peach/40"
                }`}
              >
                {s.tag}
              </button>
            ))}
          </div>

          <div className="flex h-4 items-end gap-[3px]" aria-hidden="true">
            {WAVE_BARS.map((h, i) => (
              <span
                key={i}
                className="sm-wave-bar w-[2.5px] rounded-full bg-green"
                style={{ height: `${Math.round(h * 16)}px`, animationDelay: `${i * 0.12}s` }}
              />
            ))}
          </div>
        </div>

        <div className="grid gap-6 pt-6 md:grid-cols-[1fr_auto] md:items-center md:gap-10">
          <div key={idx} className="sm-fade-in">
            <p className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">You said</p>
            <p className="mt-1 text-base text-charcoal-soft line-through decoration-rose/70">{sample.said}</p>

            <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-green-deep">
              <CheckCircle2 className="h-3.5 w-3.5 text-green" aria-hidden />
              Better
            </p>
            <p className="mt-1 font-display text-2xl leading-snug text-charcoal sm:text-3xl">{sample.better}</p>
            <p className="mt-2.5 text-sm text-charcoal-soft">{sample.note}</p>
          </div>

          <div className="flex justify-around gap-4 border-t border-line pt-5 md:border-l md:border-t-0 md:pl-8 md:pt-0">
            <ScoreRing value={sample.scores.grammar} label="Grammar" size={84} />
            <ScoreRing value={sample.scores.vocabulary} label="Vocabulary" size={84} />
            <ScoreRing value={sample.scores.relevance} label="Relevance" size={84} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  const rootRef = useRef(null);
  const [ready, setReady] = useState(false);
  const reveal = useCallback(() => setReady(true), []);

  function handleMouseMove(e) {
    const el = rootRef.current;
    if (!el) return;
    const t = e.clientX / (window.innerWidth || 1);
    el.style.setProperty("--mx", `${e.clientX}px`);
    el.style.setProperty("--my", `${e.clientY}px`);
    el.style.setProperty("--accent-rgb", lerpColor(t));
    el.style.setProperty("--spot-opacity", "1");
  }

  function handleMouseLeave() {
    rootRef.current?.style.setProperty("--spot-opacity", "0");
  }

  return (
    <div
      ref={rootRef}
      className="relative min-h-screen overflow-x-hidden"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <SplashIntro onReveal={reveal} />
      <WarmBackground />

      <div className="relative z-10 mx-auto max-w-6xl px-7 sm:px-12">
        {/* Above-the-fold Hero */}
        <div className="flex min-h-screen flex-col py-8 sm:py-10">
          <header className="flex items-center justify-between">
            <Link to="/" className="transition-opacity hover:opacity-90">
              <BrandLogo size={34} />
            </Link>
            <Link to="/login" className="btn-quiet px-5 py-2">
              Log in
            </Link>
          </header>

          <main className="my-auto grid items-center gap-10 py-10 sm:gap-12 sm:py-14 lg:grid-cols-[0.95fr_1.15fr] lg:gap-10">
            <section className="max-w-xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-peach/60 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-charcoal-soft shadow-card">
                <span className="h-2 w-2 animate-pulse rounded-full bg-green" aria-hidden="true" />
                Warm AI speaking &amp; interview coach
              </span>
              <h1 className={`${ready ? "sm-hero-rise sm-hero-heading" : "opacity-0"} mt-5 text-4xl font-semibold leading-[1.08] text-charcoal sm:text-5xl lg:text-6xl`}>
                Practise the <span className="text-coral">interview</span> before it{" "}
                <span className="text-coral">counts.</span>
              </h1>
              <p className={`${ready ? "sm-hero-rise sm-hero-desc" : "opacity-0"} mt-5 max-w-md text-base leading-relaxed text-charcoal-soft sm:text-lg`}>
                Speak with an AI interviewer, then see exactly which sentences to fix and how — with calm, honest feedback.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <span className={`${ready ? "sm-hero-rise sm-hero-btn-primary" : "opacity-0"} inline-flex`}>
                  <Link to="/register" className="btn-primary sm-cta-start px-6 py-3 text-base hover:translate-y-0">
                    <Mic className="h-4 w-4" aria-hidden />
                    Start practising
                    <ArrowRight className="sm-cta-arrow h-4 w-4" aria-hidden />
                  </Link>
                </span>
                <span className={`${ready ? "sm-hero-rise sm-hero-btn-secondary" : "opacity-0"} inline-flex`}>
                  <Link to="/login" className="btn-quiet px-6 py-3 text-base">
                    Log in
                  </Link>
                </span>
              </div>
              <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-charcoal-muted">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-green" aria-hidden />
                  Free to practise
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-green" aria-hidden />
                  No audio stored
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-green" aria-hidden />
                  Chrome &amp; Edge
                </span>
              </p>
            </section>

            <HeroIllustration />
          </main>

          <div className="grid gap-3 pt-4 sm:grid-cols-3 sm:gap-4">
            {STEPS.map((s) => (
              <div
                key={s.num}
                className="rounded-card border border-line bg-white/95 px-5 py-4 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-peach hover:shadow-lift"
              >
                <p className="text-xs font-bold tracking-wider text-coral">
                  {s.num} · {s.title.toUpperCase()}
                </p>
                <p className="mt-1 text-sm text-charcoal-soft">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Section 1: Problem -> Outcome */}
        <section aria-labelledby="why-heading" className="py-16 sm:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-coral">Why SpeakMate AI</p>
            <h2 id="why-heading" className="mt-3 text-3xl font-semibold text-charcoal sm:text-4xl">
              Good at thinking, nervous when <span className="text-coral">speaking aloud?</span>
            </h2>
            <p className="mt-3 text-base text-charcoal-soft">
              Reading tips never builds speaking confidence. Practising out loud with realistic follow-ups does.
            </p>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {OUTCOMES.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="card p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-peach hover:shadow-lift">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-coral-tint text-coral">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <h3 className="mt-4 text-xl font-semibold text-charcoal">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-charcoal-soft">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 2: Meet your interviewers (Arjun, Meera, 2-person panel) */}
        <section aria-labelledby="panel-heading" className="py-14 sm:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-coral">Meet your interviewers</p>
            <h2 id="panel-heading" className="mt-3 text-3xl font-semibold text-charcoal sm:text-4xl">
              Choose 1-on-1 or a <span className="text-coral">2-person panel</span>
            </h2>
            <p className="mt-3 text-base text-charcoal-soft">
              Practise with a male voice, a female voice, or both interviewers taking turns in the same meeting room.
            </p>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {INTERVIEWERS.map((person) => (
              <div
                key={person.id}
                className="group card flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-peach hover:shadow-lift"
              >
                <InterviewerPortrait id={person.id} name={person.name} />
                <div className="flex flex-1 flex-col p-6">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-2xl font-semibold text-charcoal">{person.name}</h3>
                    {person.id === "panel" ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-coral-tint px-2.5 py-1 text-[11px] font-semibold text-coral-deep">
                        <Users className="h-3 w-3" aria-hidden />
                        Both voices
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-full bg-emerald-tint px-2.5 py-1 text-[11px] font-semibold text-emerald-deep">
                        {person.id === "male" ? "Male voice" : "Female voice"}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-sm font-semibold text-coral-deep">{person.title}</p>
                  <p className="mt-2.5 text-sm leading-relaxed text-charcoal-soft">{person.blurb}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Section 3: Interactive Sample Feedback */}
        <section aria-labelledby="sample-heading" className="py-14 sm:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-coral">Instant feedback</p>
            <h2 id="sample-heading" className="mt-3 text-3xl font-semibold text-charcoal sm:text-4xl">
              See exactly <span className="text-coral">which sentences</span> to fix
            </h2>
            <p className="mt-3 text-base text-charcoal-soft">
              Tap a category below to preview the kind of clear, encouraging report you get after every session.
            </p>
          </div>
          <div className="mt-10">
            <SampleReportPreview />
          </div>
        </section>

        {/* Section 4: Practice Modes showcase */}
        <section aria-labelledby="modes-heading" className="py-14 sm:py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-coral">Practice library</p>
              <h2 id="modes-heading" className="mt-3 text-3xl font-semibold text-charcoal sm:text-4xl">
                Built for college, daily English &amp; <span className="text-coral">job interviews</span>
              </h2>
            </div>
            <Link to="/register" className="btn-quiet px-5 py-2.5">
              Explore all modes
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURED_MODES.map(({ id, label, desc, icon: Icon, recommended }) => (
              <div
                key={id}
                className="card flex flex-col p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-peach hover:shadow-lift"
              >
                <div className="flex items-center justify-between">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-coral-tint text-coral">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  {recommended && (
                    <span className="rounded-full bg-emerald-tint px-2 py-0.5 text-[11px] font-semibold text-emerald-deep">
                      Popular
                    </span>
                  )}
                </div>
                <h3 className="mt-4 text-base font-semibold text-charcoal">{label}</h3>
                <p className="mt-1 text-xs leading-relaxed text-charcoal-soft">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 5: Honest Transparency & Privacy */}
        <section aria-labelledby="trust-heading" className="py-14 sm:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-coral">Honest by design</p>
            <h2 id="trust-heading" className="mt-3 text-3xl font-semibold text-charcoal sm:text-4xl">
              Clear about what we measure — <span className="text-coral">and what we don&apos;t</span>
            </h2>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {TRUST_ITEMS.map(({ icon: Icon, badge, badgeClass, title, desc }) => (
              <div key={title} className="card p-6">
                <div className="flex items-center justify-between">
                  <Icon className="h-5 w-5 text-charcoal" aria-hidden />
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeClass}`}>
                    {badge}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-semibold text-charcoal">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-charcoal-soft">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 6: Final Coral CTA Banner & minimal footer */}
        <section aria-labelledby="cta-heading" className="pb-12 pt-10 sm:pb-16">
          <div
            className="relative overflow-hidden rounded-[28px] px-7 py-12 text-center text-white shadow-lift sm:px-12 sm:py-16"
            style={{ background: "linear-gradient(115deg, #FF6F4E 0%, #FF8A65 55%, #FFB199 100%)" }}
          >
            <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-60 w-60 rounded-full bg-white/15 blur-2xl" />
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 -left-16 h-64 w-64 rounded-full bg-white/15 blur-2xl" />
            <h2 id="cta-heading" className="relative z-10 mx-auto max-w-xl text-3xl font-semibold sm:text-4xl">
              Practise before your real interview counts.
            </h2>
            <p className="relative z-10 mx-auto mt-3 max-w-md text-sm text-white/95 sm:text-base">
              Start a free 5–20 minute session with Arjun, Meera, or both — and see your progress after every answer.
            </p>
            <div className="relative z-10 mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/register"
                className="sm-cta-start inline-flex items-center gap-2 rounded-full bg-white px-7 py-3 text-base font-semibold text-coral-deep shadow-card hover:bg-cream"
              >
                <Mic className="h-4 w-4" aria-hidden />
                Start practising free
                <ArrowRight className="sm-cta-arrow h-4 w-4" aria-hidden />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center rounded-full border border-white/60 bg-white/15 px-6 py-3 text-base font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/25"
              >
                Log in
              </Link>
            </div>
          </div>

          <footer className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-peach/60 pt-6 text-xs text-charcoal-muted">
            <div className="flex items-center gap-3">
              <BrandLogo size={24} textClass="text-base" />
              <span className="hidden sm:inline">· English Speaking &amp; Interview Coach</span>
            </div>
            <div className="flex items-center gap-5">
              <span>Chrome &amp; Edge recommended</span>
              <Link to="/login" className="font-semibold text-charcoal-soft hover:text-coral">Log in</Link>
              <Link to="/register" className="font-semibold text-coral hover:text-coral-deep">Create account</Link>
            </div>
          </footer>
        </section>
      </div>
    </div>
  );
}
