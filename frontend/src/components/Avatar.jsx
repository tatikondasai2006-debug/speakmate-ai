// Avatar wrapper: tries real 3D GLB avatar (public/models/arjun.glb|meera.glb), falls back to SVG.
import { lazy, Suspense, useState } from "react";

const Avatar3D = lazy(() => import("./Avatar3D.jsx"));

const LOOK = {
  male:   { skin: "#D9A67E", hair: "#2B2420", jacket: "#1F2937", collar: "#FFF7F2", tie: "#FF6F4E", long: false },
  female: { skin: "#E3B48C", hair: "#2A1E1B", jacket: "#374151", collar: "#FFF7F2", tie: null, long: true },
};
function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

function AvatarSVG({ gender = "female", speaking = false, state, mouthOpen = 0, size = 160 }) {
  const c = LOOK[gender] || LOOK.female;
  const s = state || (speaking ? "speaking" : "idle");
  const isSpeaking = s === "speaking";
  const isListening = s === "listening";
  const isThinking = s === "thinking";
  const isError = s === "error";
  const open = isSpeaking ? clamp(mouthOpen, 0, 1) : 0;
  const mouthH = 1.5 + open * 5.5;
  const mouthW = 6.5 - open * 1.2;
  const headY = isListening ? 1.5 : isThinking ? -1 : 0;
  const headTilt = isThinking ? -2.5 : isListening ? 1.5 : 0;
  const eyeY = isThinking ? -1.2 : 0;
  const browLift = isListening ? -1.2 : isThinking ? -2 : isSpeaking ? -0.5 : 0;
  const smile = isListening ? 6 : isThinking ? 2.5 : 5;
  return (
    <svg width={size} height={size} viewBox="0 0 160 160" role="img" aria-label={`${gender} interviewer`} className="avatar-svg">
      <defs>
        <style>{`
          .avatar-svg .av-blink { transform-box: fill-box; transform-origin: center; animation: av-blink 4.8s infinite; }
          .avatar-svg .av-blink-r { animation-delay: .12s; }
          .avatar-svg .av-idle { transform-box: fill-box; transform-origin: 80px 120px; animation: av-breathe 3.6s ease-in-out infinite; }
          .avatar-svg .av-listen { transform-box: fill-box; transform-origin: 80px 120px; animation: av-nod 2.4s ease-in-out infinite; }
          .avatar-svg .av-think { transform-box: fill-box; transform-origin: 80px 120px; animation: av-think 2.8s ease-in-out infinite; }
          .avatar-svg .av-speak-glow { animation: av-glow 1.2s ease-in-out infinite; }
          @keyframes av-blink { 0%,46%,48%,100% { transform: scaleY(1); } 47% { transform: scaleY(0.08); } }
          @keyframes av-breathe { 0%,100% { transform: translateY(0px); } 50% { transform: translateY(-1.2px); } }
          @keyframes av-nod { 0%,100% { transform: translateY(0px) rotate(0deg); } 30% { transform: translateY(1px) rotate(0.4deg); } 60% { transform: translateY(0px) rotate(-0.2deg); } }
          @keyframes av-think { 0%,100% { transform: translateY(0px) rotate(0deg); } 50% { transform: translateY(-0.8px) rotate(-0.6deg); } }
          @keyframes av-glow { 0%,100% { opacity: .18; } 50% { opacity: .32; } }
          @media (prefers-reduced-motion: reduce) {
            .avatar-svg .av-blink, .avatar-svg .av-idle, .avatar-svg .av-listen, .avatar-svg .av-think, .avatar-svg .av-speak-glow { animation: none !important; }
          }
        `}</style>
        <radialGradient id={`bg-${gender}`} cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#FFF7F2" />
          <stop offset="100%" stopColor="#FFE0D6" />
        </radialGradient>
      </defs>
      <rect width="160" height="160" rx="28" fill={`url(#bg-${gender})`} />
      {isSpeaking && <circle className="av-speak-glow" cx="80" cy="78" r="52" fill="#FF6F4E" opacity="0.2" />}
      <g className={isListening ? "av-listen" : isThinking ? "av-think" : "av-idle"}>
        <g transform={`translate(0 ${headY}) rotate(${headTilt} 80 90)`}>
          {c.long && <path d="M42 70c0-34 76-34 76 0v52H42z" fill={c.hair} />}
          <path d="M26 160c4-30 28-40 54-40s50 10 54 40z" fill={c.jacket} />
          <path d="M64 122l16 18 16-18" fill={c.collar} />
          {c.tie && <path d="M76 132h8l3 22h-14z" fill={c.tie} />}
          <rect x="71" y="100" width="18" height="24" rx="8" fill={c.skin} />
          <ellipse cx="80" cy="74" rx="28" ry="32" fill={c.skin} />
          <path d={c.long ? "M51 70c0-26 58-26 58 0c-10-12-46-12-58 0z" : "M52 68c0-28 56-28 56 0c-8-10-48-10-56 0z"} fill={c.hair} />
          <path d={`M64 ${69 + browLift}q5-3 10 0`} stroke="#24272C" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <path d={`M86 ${69 + browLift}q5-3 10 0`} stroke="#24272C" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <g className="av-blink"><ellipse cx="69" cy={76 + eyeY} rx="2.8" ry="3" fill="#24272C" /><circle cx="70.1" cy={74.8 + eyeY} r="0.8" fill="#F6F4EE" /></g>
          <g className="av-blink av-blink-r"><ellipse cx="91" cy={76 + eyeY} rx="2.8" ry="3" fill="#24272C" /><circle cx="92.1" cy={74.8 + eyeY} r="0.8" fill="#F6F4EE" /></g>
          <path d="M79 79c0 4-2 6-1 8" stroke="#B07A5A" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          {isSpeaking ? (
            <g>
              <ellipse cx="80" cy="92" rx={mouthW} ry={mouthH} fill="#7A2E24" />
              <ellipse cx="80" cy={91.2 - open * 0.4} rx={Math.max(2, mouthW - 2)} ry={Math.max(0.8, mouthH * 0.35)} fill="#C96B5A" opacity="0.55" />
            </g>
          ) : (
            <path d={`M72 91q8 ${smile} 16 0`} stroke="#7A2E24" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          )}
          <circle cx="61" cy="84" r="3.2" fill="#D88C8C" opacity={isListening || isSpeaking ? 0.28 : 0.18} />
          <circle cx="99" cy="84" r="3.2" fill="#D88C8C" opacity={isListening || isSpeaking ? 0.28 : 0.18} />
          {isError && <path d="M68 98q12-2 24 0" stroke="#8A6A63" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.7" />}
        </g>
      </g>
    </svg>
  );
}

export default function Avatar(props) {
  const [mode, setMode] = useState("3d"); // "3d" | "svg"
  const fallback = <AvatarSVG {...props} />;
  if (mode === "svg") return fallback;
  return (
    <Suspense fallback={fallback}>
      <Avatar3D {...props} fallback={fallback} onError={() => setMode("svg")} />
    </Suspense>
  );
}
