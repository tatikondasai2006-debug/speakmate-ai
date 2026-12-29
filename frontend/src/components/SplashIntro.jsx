import { useEffect, useState } from "react";

const STORAGE_KEY = "speakmate.introSeen";

function shouldSkipIntro() {
  if (typeof window === "undefined") return true;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return true;
  try {
    return sessionStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export default function SplashIntro({ onReveal }) {
  const [phase, setPhase] = useState(() => (shouldSkipIntro() ? "done" : "play"));

  useEffect(() => {
    if (phase === "done") {
      onReveal?.();
      return;
    }
    try {
      sessionStorage.setItem(STORAGE_KEY, "1");
    } catch { /* storage unavailable */ }

    const tExit = setTimeout(() => {
      setPhase("exit");
      onReveal?.();
    }, 1250);
    const tDone = setTimeout(() => setPhase("done"), 1800);
    return () => {
      clearTimeout(tExit);
      clearTimeout(tDone);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function skip() {
    setPhase("done");
    onReveal?.();
  }

  if (phase === "done") return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading SpeakMate AI"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden px-6 ${
        phase === "exit" ? "sm-splash-exit pointer-events-none" : ""
      }`}
      style={{ background: "linear-gradient(110deg, #FFF7F2, #FFE0D6)" }}
    >
      <div aria-hidden="true" className="sm-subtle-grid absolute inset-0" />
      <div
        aria-hidden="true"
        className="absolute h-72 w-72 rounded-full opacity-35 blur-3xl"
        style={{ background: "linear-gradient(135deg, #FFB199, #FF6F4E)" }}
      />

      <div className="sm-splash-word relative z-10 flex flex-col items-center text-center">
        <img
          src="/brand-mascot.webp"
          alt="SpeakMate AI — Practice, Improve, Grow"
          width="1286"
          height="996"
          className="h-auto w-64 select-none drop-shadow-[0_14px_28px_rgba(31,41,55,0.14)] sm:w-80"
          draggable={false}
        />
      </div>

      <button
        type="button"
        onClick={skip}
        className="absolute bottom-6 right-6 rounded-full border border-line bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-charcoal-soft backdrop-blur-sm transition-colors hover:border-peach hover:text-coral-deep"
      >
        Skip
      </button>
    </div>
  );
}
