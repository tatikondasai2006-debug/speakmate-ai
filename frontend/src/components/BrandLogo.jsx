export function LogoMark({ size = 38, className = "" }) {
  return (
    <span
      className={`sm-logo-badge relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[28%] bg-white/95 p-0.5 ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <img
        src="/mascot-icon.webp"
        alt=""
        width="192"
        height="192"
        className="h-full w-full select-none object-contain"
        draggable={false}
      />
    </span>
  );
}

export default function BrandLogo({ size = 38, textClass = "text-xl sm:text-2xl" }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <LogoMark size={size} />
      <span className={`sm-logo-text font-display font-semibold tracking-tight text-charcoal ${textClass}`}>
        SpeakMate{" "}
        <span className="sm-logo-ai text-coral">AI</span>
      </span>
    </span>
  );
}
