import { Loader2 } from "lucide-react";

export function Button({ variant = "primary", loading, children, className = "", ...props }) {
  const base = variant === "primary" ? "btn-primary" : "btn-quiet";
  return (
    <button className={`${base} ${className}`} disabled={loading || props.disabled} {...props}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function Card({ className = "", children, ...props }) {
  return <div className={`card ${className}`} {...props}>{children}</div>;
}

export function Badge({ tone = "emerald", children }) {
  const tones = {
    emerald: "bg-emerald-tint text-emerald-deep",
    coral: "bg-coral-tint text-coral-deep",
    amber: "bg-amber-tint text-amber",
    rose: "bg-rose-tint text-rose",
    neutral: "bg-ivory-sunk text-charcoal-soft",
  };
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${tones[tone] || tones.neutral}`}>{children}</span>;
}

export function ScoreRing({ value, label, size = 96 }) {
  const r = 38, c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value ?? 0));
  return (
    <figure className="flex flex-col items-center gap-2">
      <svg width={size} height={size} viewBox="0 0 96 96" role="img" aria-label={`${label}: ${pct} out of 100`}>
        <circle cx="48" cy="48" r={r} fill="none" stroke="#F2DDD4" strokeWidth="9" />
        <circle cx="48" cy="48" r={r} fill="none" stroke="#2ECC71" strokeWidth="9" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} transform="rotate(-90 48 48)"
          style={{ transition: "stroke-dashoffset .6s ease" }} />
        <text x="48" y="54" textAnchor="middle" className="fill-charcoal font-display" fontSize="22" fontWeight="600">{value == null ? "–" : pct}</text>
      </svg>
      <figcaption className="text-xs font-semibold text-charcoal-soft">{label}</figcaption>
    </figure>
  );
}
