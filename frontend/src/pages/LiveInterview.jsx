import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Mic, Square, PhoneOff, Loader2, Volume2, Send, AlertTriangle,
  RotateCcw, Video, VideoOff, MessageSquare, Subtitles, Keyboard,
} from "lucide-react";
import { useAuth } from "../lib/auth.jsx";
import { useSetup } from "../lib/setup.jsx";
import { api } from "../lib/api.js";
import { INTERVIEWERS, ALL_PRACTICE, STAGES, stageAt } from "../lib/interviewConfig.js";
import { useRecognizer, useSpeaker, speechSupported } from "../lib/useSpeech.js";
import Avatar from "../components/Avatar.jsx";
import { Button, Card } from "../components/ui.jsx";

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
export const SESSION_KEY = "speakmate.lastSession";
const WAVE = [0.45, 0.9, 0.65, 1, 0.5];

export default function LiveInterview() {
  const { token } = useAuth();
  const { setup } = useSetup();
  const nav = useNavigate();
  const who = INTERVIEWERS.find((i) => i.id === setup.interviewer);
  const isPanel = setup.interviewer === "panel";
  const topic = ALL_PRACTICE.find((c) => c.id === setup.category);
  const isCoach = setup.mode === "coach" || (setup.category || "").startsWith("coach_");

  const recog = useRecognizer();
  const voice = useSpeaker(isPanel ? "female" : setup.interviewer);

  // phase: lobby | thinking | speaking | waiting (your turn) | listening | finished
  const [phase, setPhase] = useState("lobby");
  const [activeGender, setActiveGender] = useState(isPanel ? "female" : setup.interviewer || "female");
  const activeWho = INTERVIEWERS.find((i) => i.id === activeGender) || who;
  const [turns, setTurns] = useState([]);        // { role, content, words?, durationMs? }
  const [error, setError] = useState("");
  const [typed, setTyped] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [lastReply, setLastReply] = useState("");
  const [micNote, setMicNote] = useState("");
  const [camOn, setCamOn] = useState(false);
  const [camNote, setCamNote] = useState("");
  const [showCaptions, setShowCaptions] = useState(false);
  const [showTyped, setShowTyped] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const turnsRef = useRef([]);
  const elapsedRef = useRef(0);
  const lastStage = useRef(null);
  const wrapped = useRef(false);
  const endedRef = useRef(false);
  const total = setup.duration * 60;

  useEffect(() => {
    if (phase === "lobby" || phase === "finished") return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [phase]);

  useEffect(() => { elapsedRef.current = elapsed; }, [elapsed]);

  // Keep local webcam stream strictly in the browser; never recorded or uploaded.
  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCamOn(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCamNote("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamNote("Camera preview isn't supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      streamRef.current = stream;
      setCamOn(true);
    } catch {
      setCamNote("Camera is off or blocked. You can still practise with voice or text.");
      setCamOn(false);
    }
  }, []);

  useEffect(() => {
    if (camOn && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [camOn]);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const persist = useCallback((list) => {
    turnsRef.current = list; setTurns(list);
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify({ setup, turns: list, endedAt: Date.now() })); } catch { /* storage unavailable */ }
  }, [setup]);

  const speakText = useCallback(async (text, after = "waiting", genderOverride) => {
    if (!text) return;
    setPhase("speaking");
    try { await voice.speak(text, genderOverride); }
    finally {
      if (!endedRef.current) setPhase((p) => (p === "speaking" ? after : p));
    }
  }, [voice]);

  const interviewerTurn = useCallback(async (list, wrapUp = false) => {
    setPhase("thinking"); setError("");
    const assistantTurns = list.filter((t) => t.role === "assistant").length;
    const turnGender = isPanel ? (assistantTurns % 2 === 0 ? "female" : "male") : setup.interviewer;
    const turnWho = INTERVIEWERS.find((i) => i.id === turnGender) || who;
    setActiveGender(turnGender);
    const stage = setup.category === "daily15" ? stageAt(elapsedRef.current) : undefined;
    const coachMode = setup.mode === "coach" || (setup.category || "").startsWith("coach_");
    try {
      const { reply } = await api("/interview/turn", { method: "POST", token, body: {
        interviewer_name: turnWho.name, category: setup.category, level: setup.level, duration_minutes: setup.duration, wrap_up: wrapUp, stage, stage_start: !!stage && stage !== lastStage.current,
        mode: coachMode ? "coach" : "interview",
        messages: list.map(({ role, content }) => ({ role, content })),
      } });
      if (endedRef.current) return;
      lastStage.current = stage ?? null;
      setLastReply(reply);
      persist([...list, { role: "assistant", content: reply, speaker: turnWho.name }]);
      setPhase("speaking");
      await voice.speak(reply, turnGender);
      if (endedRef.current) return;
      setPhase(wrapUp ? "finished" : "waiting");
    } catch (e) {
      if (endedRef.current) return;
      setError(e.message); setPhase(list.length ? "waiting" : "lobby");
    }
  }, [who, isPanel, setup, token, persist, voice]);

  async function begin() {
    endedRef.current = false;
    setError(""); setMicNote("");
    try { sessionStorage.removeItem("speakmate.lastReport"); } catch { /* storage unavailable */ }
    if (speechSupported.recognition && navigator.mediaDevices?.getUserMedia) {
      try { (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach((t) => t.stop()); }
      catch (e) {
        if (e.name === "NotFoundError" || e.name === "DevicesNotFoundError") {
          setMicNote("No microphone was found. Plug one in and reload, or type your answers instead.");
        } else if (e.name === "NotReadableError" || e.name === "TrackStartError") {
          setMicNote("Your microphone is in use by another app or could not be started. Close other apps using the mic, then try again. You can type your answers meanwhile.");
        } else if (e.name === "NotAllowedError" || e.name === "SecurityError") {
          setMicNote("Microphone access is blocked. Click the lock icon next to the address bar and allow the microphone, then reload. On Windows, also check Settings → Privacy & security → Microphone. You can type your answers meanwhile.");
        } else {
          setMicNote("Chrome can't use your microphone. Check browser permission and Windows microphone privacy settings. You can type your answers meanwhile.");
        }
      }
    } else if (!speechSupported.recognition) {
      setMicNote("This browser does not support speech recognition. Use Chrome or Edge for voice, or type your answers.");
    }
    interviewerTurn([]);
  }

  async function submitAnswer(text, durationMs) {
    if (!text) { setError("I didn't catch anything. Try again, or type your answer below."); setPhase("waiting"); return; }
    const words = text.split(/\s+/).filter(Boolean).length;
    const list = [...turnsRef.current, { role: "user", content: text, words, durationMs }];
    persist(list);
    const timeUp = elapsed >= total && !wrapped.current;
    if (timeUp) wrapped.current = true;
    interviewerTurn(list, timeUp);
  }

  async function stopListening() { setPhase("thinking"); const { text, durationMs } = await recog.stop(); submitAnswer(text, durationMs); }
  function startListening() { voice.cancel(); setError(""); recog.start(); setPhase("listening"); }
  function sendTyped(e) { e.preventDefault(); const t = typed.trim(); if (t) { setTyped(""); submitAnswer(t, 0); } }
  function end() {
    endedRef.current = true;
    voice.cancel();
    stopCamera();
    try { recog.stop(); } catch { /* not listening */ }
    persist(turnsRef.current);
    setPhase("finished");
  }
  const showError = error || recog.error;

  if (!setup.interviewer || !setup.category) {
    return <Card className="p-6"><p>Choose a {isCoach ? "coach" : "interviewer"} and topic first.</p><Link to={isCoach ? "/app/coach" : "/app/interview"} className="btn-primary mt-4">{isCoach ? "Set up coaching" : "Set up interview"}</Link></Card>;
  }

  const status = {
    lobby: "Ready to meet you",
    thinking: `${activeWho?.name || who.name} is thinking…`,
    speaking: `${activeWho?.name || who.name} is speaking`,
    waiting: "Your turn to speak",
    listening: "Listening to you…",
    finished: isCoach ? "Practice complete" : "Interview complete",
  }[phase];
  const caption = phase === "listening"
    ? (recog.interim || "Speak naturally. Press \"I’ve finished\" when you're done.")
    : (phase === "lobby" ? (isCoach ? "Press Start to meet your coach face-to-face." : "Press Start to begin your face-to-face session.") : lastReply);
  const avatarState = showError && !["speaking", "listening", "thinking"].includes(phase) ? "error" : ["finished", "waiting"].includes(phase) ? "idle" : phase;
  const inMeeting = !["lobby", "finished"].includes(phase);

  // Full-screen distraction-free 1-on-1 meeting once the session starts
  if (inMeeting) {
    return (
      <div
        role="region"
        aria-label="Live face-to-face session"
        className="fixed inset-0 z-50 flex flex-col overflow-hidden"
        style={{ background: "linear-gradient(155deg, #FFF7F2 0%, #FFE6DC 58%, #FFD6C7 100%)" }}
      >
        {/* Full-screen AI interviewer (single or 2-person panel) */}
        {isPanel ? (
          <div className="absolute inset-0 grid grid-cols-1 gap-3 p-3 pb-28 pt-16 sm:grid-cols-2 sm:gap-4 sm:p-5 sm:pb-32 sm:pt-20">
            {[
              { id: "male", name: "Arjun", role: "Hiring Manager" },
              { id: "female", name: "Meera", role: "HR Lead" },
            ].map((p) => {
              const isActive = activeGender === p.id;
              const isSpeakingNow = isActive && phase === "speaking";
              return (
                <div
                  key={p.id}
                  className={`relative overflow-hidden rounded-[26px] border-2 bg-white/40 transition-all duration-300 ${
                    isSpeakingNow
                      ? "border-coral shadow-lift ring-4 ring-coral/35"
                      : isActive && phase === "thinking"
                        ? "border-peach shadow-card"
                        : "border-white/70 opacity-95"
                  }`}
                >
                  <Avatar
                    gender={p.id}
                    state={isActive ? avatarState : "idle"}
                    speaking={isSpeakingNow}
                    mouthOpen={isSpeakingNow ? voice.mouthOpen : 0}
                    fill
                  />
                  <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-charcoal shadow-card backdrop-blur-md">
                    <span className={`h-2 w-2 rounded-full ${isSpeakingNow ? "animate-pulse bg-coral" : "bg-green"}`} aria-hidden />
                    {p.name}
                    <span className="hidden font-normal text-charcoal-muted sm:inline">· {p.role}</span>
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="absolute inset-0">
            <Avatar gender={setup.interviewer} state={avatarState} speaking={phase === "speaking"} mouthOpen={voice.mouthOpen} fill />
          </div>
        )}

        {/* Minimal top bar: status dot + timer */}
        <div className="relative z-10 flex items-center justify-between p-4 sm:p-6">
          <div className="flex items-center gap-2.5 rounded-full border border-white/80 bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-charcoal shadow-card backdrop-blur-md" role="status" aria-live="polite">
            {phase === "thinking" && <Loader2 className="h-3.5 w-3.5 animate-spin text-coral" aria-hidden />}
            {phase === "speaking" && (
              <span className="flex h-3.5 items-end gap-[2px]" aria-hidden>
                {WAVE.map((h, i) => (
                  <span key={i} className="sm-wave-bar w-[2px] rounded-full bg-coral" style={{ height: `${Math.round(h * 14)}px`, animationDelay: `${i * 0.1}s` }} />
                ))}
              </span>
            )}
            {phase === "listening" && <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-green" aria-hidden />}
            {phase === "waiting" && <span className="h-2 w-2 rounded-full bg-green" aria-hidden />}
            <span>{status}</span>
          </div>

          <p className={`rounded-full px-3.5 py-1.5 text-xs font-semibold tabular-nums shadow-card backdrop-blur-md sm:text-sm ${elapsed >= total ? "bg-amber-tint/95 text-amber" : "border border-white/80 bg-white/85 text-charcoal"}`} aria-label="Time elapsed">
            {fmt(elapsed)} / {fmt(total)}
          </p>
        </div>

        {/* Subtle error toast only when something needs attention */}
        {(showError || micNote) && (
          <div className="relative z-10 mx-auto max-w-md px-4">
            <p role="alert" className="flex items-start gap-2 rounded-2xl border border-white/70 bg-white/95 px-4 py-2.5 text-xs text-rose shadow-card backdrop-blur-md">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>{showError || micNote}</span>
            </p>
          </div>
        )}

        {/* User self-view webcam PiP */}
        <div className="absolute bottom-24 right-4 z-10 h-28 w-40 overflow-hidden rounded-2xl border-2 border-white bg-charcoal/90 shadow-lift sm:bottom-28 sm:right-6 sm:h-36 sm:w-48">
          {camOn ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              aria-label="Your camera preview"
              className="h-full w-full -scale-x-100 object-cover"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-[linear-gradient(135deg,#1F2937,#374151)] px-2 text-center text-white/85">
              <VideoOff className="h-4 w-4 text-peach" aria-hidden />
              <span className="text-[11px] font-medium">Camera off</span>
            </div>
          )}
          <span className="absolute bottom-1.5 left-2 rounded-full bg-charcoal/70 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
            You
          </span>
        </div>

        {/* Bottom dock: optional captions + optional type input + minimal floating controls */}
        <div className="relative z-10 mt-auto flex flex-col items-center gap-3 px-4 pb-5 sm:pb-7">
          {showCaptions && (
            <p className="max-w-xl rounded-2xl border border-white/80 bg-white/90 px-4 py-2 text-center font-display text-base leading-snug text-charcoal shadow-card backdrop-blur-md">
              {caption}
            </p>
          )}

          {showTyped && phase === "waiting" && (
            <form onSubmit={sendTyped} className="flex w-full max-w-md gap-2 rounded-full border border-white/80 bg-white/95 p-1.5 shadow-lift backdrop-blur-md">
              <input
                className="flex-1 rounded-full bg-transparent px-3.5 text-sm text-charcoal placeholder:text-charcoal-muted focus:outline-none"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder="Type your answer…"
                maxLength={1500}
                aria-label="Type your answer"
                autoFocus
              />
              <Button type="submit" aria-label="Send answer" className="!px-3.5 !py-2">
                <Send className="h-4 w-4" aria-hidden />
              </Button>
            </form>
          )}

          <div className="flex items-center gap-2 rounded-full border border-white/80 bg-white/90 p-2 shadow-lift backdrop-blur-md">
            <button
              type="button"
              onClick={camOn ? stopCamera : startCamera}
              aria-pressed={camOn}
              aria-label={camOn ? "Turn off camera" : "Turn on camera"}
              title={camOn ? "Turn off camera" : "Turn on camera"}
              className={`grid h-11 w-11 place-items-center rounded-full transition-colors ${camOn ? "bg-emerald-tint text-emerald-deep" : "bg-ivory-sunk text-charcoal hover:bg-coral-tint"}`}
            >
              {camOn ? <Video className="h-4 w-4" aria-hidden /> : <VideoOff className="h-4 w-4" aria-hidden />}
            </button>

            {phase === "waiting" && (
              <Button onClick={startListening} disabled={!speechSupported.recognition} className="!h-11 !px-5">
                <Mic className="h-4 w-4" aria-hidden />Answer
              </Button>
            )}
            {phase === "listening" && (
              <Button onClick={stopListening} className="!h-11 !px-5">
                <Square className="h-4 w-4" aria-hidden />Done
              </Button>
            )}
            {phase === "speaking" && (
              <button
                type="button"
                onClick={() => voice.cancel()}
                aria-label="Skip to my turn"
                title="Skip to my turn"
                className="h-11 rounded-full bg-ivory-sunk px-4 text-xs font-semibold text-charcoal transition-colors hover:bg-coral-tint"
              >
                Skip
              </button>
            )}

            {phase === "waiting" && lastReply && (
              <button
                type="button"
                onClick={() => speakText(lastReply, "waiting", activeGender)}
                aria-label="Repeat question"
                title="Repeat question"
                className="grid h-11 w-11 place-items-center rounded-full bg-ivory-sunk text-charcoal transition-colors hover:bg-coral-tint"
              >
                <RotateCcw className="h-4 w-4" aria-hidden />
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowCaptions((v) => !v)}
              aria-pressed={showCaptions}
              aria-label="Toggle captions"
              title="Toggle captions"
              className={`grid h-11 w-11 place-items-center rounded-full transition-colors ${showCaptions ? "bg-coral-tint text-coral-deep" : "bg-ivory-sunk text-charcoal-soft hover:bg-coral-tint"}`}
            >
              <Subtitles className="h-4 w-4" aria-hidden />
            </button>

            {phase === "waiting" && (
              <button
                type="button"
                onClick={() => setShowTyped((v) => !v)}
                aria-pressed={showTyped}
                aria-label="Toggle typed answer"
                title="Type instead"
                className={`grid h-11 w-11 place-items-center rounded-full transition-colors ${showTyped ? "bg-coral-tint text-coral-deep" : "bg-ivory-sunk text-charcoal-soft hover:bg-coral-tint"}`}
              >
                <Keyboard className="h-4 w-4" aria-hidden />
              </button>
            )}

            <button
              type="button"
              onClick={end}
              aria-label={isCoach ? "End session" : "End interview"}
              title={isCoach ? "End session" : "End interview"}
              className="grid h-11 w-11 place-items-center rounded-full bg-rose text-white shadow-card transition-transform hover:scale-105"
            >
              <PhoneOff className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <section aria-label="Interview meeting room" className="flex flex-col">
        {/* Session header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold text-charcoal">{topic?.label || "Practice session"}</h1>
            <p className="mt-0.5 text-sm text-charcoal-soft">
              {isCoach ? "Coach" : "Interviewer"}: <span className="font-semibold text-charcoal">{who.name}</span> · {setup.level}
              {setup.category === "daily15" && phase !== "lobby" ? ` · ${STAGES[stageAt(elapsed)]}` : ""}
            </p>
          </div>
          <p className={`rounded-full px-4 py-1.5 text-sm font-semibold tabular-nums shadow-card ${elapsed >= total ? "bg-amber-tint text-amber" : "border border-line bg-white text-charcoal"}`} aria-label="Time elapsed">
            {fmt(elapsed)} / {fmt(total)}
          </p>
        </div>

        {/* Face-to-face video stage */}
        <div
          className={`relative mt-5 aspect-[16/10] min-h-[340px] w-full overflow-hidden rounded-[26px] border border-line shadow-lift transition-shadow duration-300 ${
            phase === "speaking" ? "ring-4 ring-coral/30" : phase === "listening" ? "ring-4 ring-green/35" : ""
          }`}
          style={{ background: "linear-gradient(155deg, #FFF7F2 0%, #FFE6DC 58%, #FFD6C7 100%)" }}
        >
          {/* Full-frame AI interviewer */}
          {isPanel ? (
            <div className="absolute inset-0 grid grid-cols-2 gap-2 p-2">
              {[{ id: "male", name: "Arjun" }, { id: "female", name: "Meera" }].map((p) => (
                <div key={p.id} className="relative overflow-hidden rounded-2xl border border-white/80">
                  <Avatar gender={p.id} state="idle" speaking={false} mouthOpen={0} fill />
                  <span className="absolute bottom-2 left-2 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-charcoal shadow-card">
                    {p.name}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <Avatar gender={setup.interviewer} state={avatarState} speaking={phase === "speaking"} mouthOpen={voice.mouthOpen} size={280} fill />
            </div>
          )}

          {/* Top-left live status pill */}
          <div className="absolute left-4 top-4 z-10 flex items-center gap-2 rounded-full border border-white/80 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-charcoal shadow-card backdrop-blur-md" role="status" aria-live="polite">
            {phase === "thinking" && <Loader2 className="h-3.5 w-3.5 animate-spin text-coral" aria-hidden />}
            {phase === "speaking" && (
              <span className="flex h-3.5 items-end gap-[2px]" aria-hidden>
                {WAVE.map((h, i) => (
                  <span key={i} className="sm-wave-bar w-[2px] rounded-full bg-coral" style={{ height: `${Math.round(h * 14)}px`, animationDelay: `${i * 0.1}s` }} />
                ))}
              </span>
            )}
            {phase === "listening" && <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-green" aria-hidden />}
            {["lobby", "waiting", "finished"].includes(phase) && <span className="h-2 w-2 rounded-full bg-green" aria-hidden />}
            <span>{status}</span>
          </div>

          {/* Top-right voice label */}
          {voice.voiceLabel && (
            <span className="absolute right-4 top-4 z-10 hidden rounded-full bg-white/80 px-3 py-1 text-[11px] font-medium text-charcoal-soft backdrop-blur-md sm:inline-flex">
              {voice.voiceLabel}
            </span>
          )}

          {/* User self-view webcam PiP (100% local in browser) */}
          <div className="absolute bottom-20 right-4 z-10 h-28 w-40 overflow-hidden rounded-2xl border-2 border-white bg-charcoal/90 shadow-lift sm:bottom-24 sm:h-32 sm:w-44">
            {camOn ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                aria-label="Your camera preview"
                className="h-full w-full -scale-x-100 object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-[linear-gradient(135deg,#1F2937,#374151)] px-2 text-center text-white/85">
                <VideoOff className="h-4 w-4 text-peach" aria-hidden />
                <span className="text-[11px] font-medium">Camera off</span>
              </div>
            )}
            <span className="absolute bottom-1.5 left-2 rounded-full bg-charcoal/70 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
              You
            </span>
          </div>

          {/* Floating live caption bar at bottom of video frame */}
          <div className="absolute inset-x-4 bottom-4 z-10">
            <p className="mx-auto max-w-2xl rounded-2xl border border-white/70 bg-white/90 px-4 py-2.5 text-center font-display text-base leading-snug text-charcoal shadow-card backdrop-blur-md sm:text-lg">
              {caption}
            </p>
          </div>
        </div>

        {/* Notices & errors */}
        {camNote && (
          <p role="status" className="mt-3 flex gap-2 rounded-xl bg-white/90 px-4 py-2.5 text-xs text-charcoal-soft shadow-card">
            <VideoOff className="mt-0.5 h-3.5 w-3.5 shrink-0 text-coral" aria-hidden />{camNote}
          </p>
        )}
        {micNote && (
          <p role="alert" className="mt-3 flex gap-2 rounded-xl bg-amber-tint px-4 py-3 text-sm text-amber"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{micNote}</p>
        )}
        {showError && (
          <p role="alert" className="mt-3 flex gap-2 rounded-xl bg-rose-tint px-4 py-3 text-sm text-rose"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{showError}</p>
        )}

        {/* Meeting control bar */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 rounded-full border border-line bg-white/95 px-4 py-3 shadow-card backdrop-blur-sm">
          <Button
            variant="quiet"
            onClick={camOn ? stopCamera : startCamera}
            aria-pressed={camOn}
            title="Local preview only — video is never recorded or uploaded"
          >
            {camOn ? <Video className="h-4 w-4 text-green-deep" aria-hidden /> : <VideoOff className="h-4 w-4" aria-hidden />}
            {camOn ? "Camera on" : "Turn on camera"}
          </Button>
          {phase === "lobby" && <Button onClick={begin}><Mic className="h-4 w-4" aria-hidden />{isCoach ? "Start coaching" : "Start interview"}</Button>}
          {phase === "lobby" && (
            <Button
              variant="quiet"
              onClick={async () => {
                if (isPanel) {
                  setPhase("speaking");
                  setActiveGender("female");
                  try {
                    await voice.speak("Hello, I'm Meera. I'll be joining your session today.", "female");
                    if (endedRef.current) return;
                    setActiveGender("male");
                    await voice.speak("And I'm Arjun. We'll take turns asking you questions.", "male");
                  } finally {
                    if (!endedRef.current) setPhase((p) => (p === "speaking" ? "lobby" : p));
                  }
                } else {
                  speakText(
                    isCoach
                      ? `Hello, I'm ${who.name}. I'll be your English coach today.`
                      : `Hello, I'm ${who.name}. I'll be your interviewer today.`,
                    "lobby",
                    setup.interviewer,
                  );
                }
              }}
            >
              <Volume2 className="h-4 w-4" aria-hidden />Hear {isPanel ? "panel" : who.name}
            </Button>
          )}
          {phase === "speaking" && <Button variant="quiet" onClick={() => { voice.cancel(); }}>Skip to my turn</Button>}
          {phase === "waiting" && <Button onClick={startListening} disabled={!speechSupported.recognition}><Mic className="h-4 w-4" aria-hidden />Answer</Button>}
          {phase === "waiting" && lastReply && <Button variant="quiet" onClick={() => speakText(lastReply, "waiting")}><RotateCcw className="h-4 w-4" aria-hidden />Repeat</Button>}
          {phase === "listening" && <Button onClick={stopListening}><Square className="h-4 w-4" aria-hidden />I’ve finished</Button>}
          {phase === "finished" && <Button onClick={() => nav("/app/interview/results")}>See my feedback</Button>}
          {!["lobby", "finished"].includes(phase) && <Button variant="quiet" onClick={end}><PhoneOff className="h-4 w-4 text-rose" aria-hidden />{isCoach ? "End session" : "End interview"}</Button>}
        </div>

        <p className="mt-2.5 text-center text-[11px] text-charcoal-muted">
          Privacy note: camera &amp; audio stay on your device — only text transcripts are analysed.
        </p>

        {phase === "waiting" && (
          <form onSubmit={sendTyped} className="mx-auto mt-4 flex w-full max-w-xl gap-2">
            <input className="field" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={speechSupported.recognition ? "Or type your answer" : "Type your answer (speech isn’t supported in this browser)"} maxLength={1500} aria-label="Type your answer" />
            <Button type="submit" variant="quiet" aria-label="Send answer"><Send className="h-4 w-4" aria-hidden /></Button>
          </form>
        )}
      </section>

      {/* Clean conversation transcript panel */}
      <aside aria-label="Conversation" className="card flex max-h-[32rem] flex-col p-5 xl:max-h-[calc(100vh-5rem)]">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-charcoal">
            <MessageSquare className="h-4 w-4 text-coral" aria-hidden />
            Conversation
          </h2>
          <span className="rounded-full bg-coral-tint px-2.5 py-0.5 text-xs font-semibold text-coral-deep tabular-nums">
            {turns.length}
          </span>
        </div>
        <ol className="mt-3 flex-1 space-y-3 overflow-y-auto pr-1 text-sm">
          {turns.length === 0 && (
            <li className="rounded-2xl bg-ivory-sunk/60 px-4 py-6 text-center text-charcoal-muted">
              Your live conversation with {who.name} will appear here once you start.
            </li>
          )}
          {turns.map((t, i) => (
            <li key={i} className={t.role === "user" ? "ml-6 rounded-2xl bg-coral-tint px-3.5 py-2.5 text-charcoal" : "mr-6 rounded-2xl border border-line bg-white px-3.5 py-2.5 text-charcoal"}>
              <span className="mb-0.5 block text-[11px] font-semibold uppercase tracking-wide text-charcoal-muted">
                {t.role === "user" ? "You" : (t.speaker || who.name)}
              </span>
              {t.content}
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
