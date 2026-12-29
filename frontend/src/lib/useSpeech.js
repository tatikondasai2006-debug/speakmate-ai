import { useCallback, useEffect, useRef, useState } from "react";
import { getPrefs } from "./prefs.js";
import { useAuth } from "./auth.jsx";

const SR = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
export const speechSupported = { recognition: !!SR, synthesis: typeof window !== "undefined" && "speechSynthesis" in window };

const ERRORS = {
  "not-allowed": "Microphone access is blocked. Click the lock icon in the address bar, allow the microphone, then try again.",
  "service-not-allowed": "Speech recognition is blocked in this browser. Try Chrome or Edge.",
  "audio-capture": "No microphone was found, or it is already in use by another app. Close other apps using the mic and try again.",
  network: "Speech recognition needs an internet connection. You can type your answer instead.",
  "no-speech": "No speech was detected. Please try again or type your answer.",
};

/** Browser speech-to-text. Collects the transcript plus real timing data (for pace metrics).
 *  Chrome ends a session after long silence or ~1 minute, so we quietly restart it and keep the words
 *  collected so far until the user presses stop. */
export function useRecognizer() {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const rec = useRef(null);
  const finalText = useRef("");
  const startedAt = useRef(0);
  const want = useRef(false);     // the user still wants to be listened to
  const running = useRef(false);  // a recognizer session is currently open
  const fatal = useRef(false);    // a real error happened; don't restart
  const resolver = useRef(null);

  const finish = useCallback(() => {
    setListening(false); setInterim("");
    resolver.current?.({ text: finalText.current.trim(), durationMs: Date.now() - startedAt.current });
    resolver.current = null;
  }, []);

  const spawn = useCallback(() => {
    const r = new SR();
    r.lang = "en-IN"; r.continuous = true; r.interimResults = true;
    r.onresult = (e) => {
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText.current += t + " "; else live += t;
      }
      setInterim(live);
    };
    r.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      fatal.current = true;
      setError(ERRORS[e.error] || "Speech recognition stopped unexpectedly. Try again, or type your answer.");
    };
    r.onend = () => {
      running.current = false; setInterim("");
      if (want.current && !fatal.current) {
        setTimeout(() => { if (want.current) spawn(); }, 150);   // Chrome closed the session: reopen it
      } else finish();
    };
    rec.current = r;
    try { r.start(); running.current = true; }
    catch { running.current = false; fatal.current = true; setError("Couldn't start the microphone. Try again."); finish(); }
  }, [finish]);

  const start = useCallback(() => {
    if (!SR) return setError("This browser can't recognise speech. Use Chrome or Edge, or type your answer.");
    setError(""); setInterim(""); finalText.current = ""; startedAt.current = Date.now();
    want.current = true; fatal.current = false; setListening(true);
    spawn();
  }, [spawn]);

  /** Stops listening and resolves with { text, durationMs } once the last words are processed. */
  const stop = useCallback(() => new Promise((resolve) => {
    want.current = false; resolver.current = resolve;
    if (running.current) { try { rec.current.stop(); } catch { finish(); } } else finish();
    setTimeout(() => { if (resolver.current) finish(); }, 2000);   // safety net if onend never fires
  }), [finish]);

  useEffect(() => () => { want.current = false; try { rec.current?.abort(); } catch { /* already stopped */ } }, []);
  return { listening, interim, error, start, stop, clearError: () => setError("") };
}

const FEMALE = /female|zira|samantha|susan|heera|veena|aria|jenny|karen|moira|tessa|neerja|hazel|libby|sonia|emma|ava|swara|kalpana|lekha/i;
const MALE = /david|mark|ravi|alex|daniel|guy|james|rishi|prabhat|george|ryan|brian|thomas|eric|liam|fred|hemant|\bmale\b/i;

/** Picks a device voice for the gender. If names don't reveal gender, splits the voice list so the
 *  two interviewers never share a voice, and exaggerates pitch as a last resort. */
function pickVoice(gender) {
  const all = window.speechSynthesis.getVoices().filter((v) => v.lang.startsWith("en"));
  const rank = (v) => (v.localService ? 0 : 3) + (v.lang === "en-IN" ? 0 : v.lang === "en-GB" ? 1 : 2);
  const sorted = [...all].sort((a, b) => rank(a) - rank(b));
  const match = sorted.find((v) => (gender === "female" ? FEMALE.test(v.name) : MALE.test(v.name) && !FEMALE.test(v.name)));
  if (match) return { voice: match, exact: true };
  const other = sorted.find((v) => (gender === "female" ? MALE.test(v.name) : FEMALE.test(v.name)));
  const rest = sorted.filter((v) => v !== other);
  if (rest.length > 1) return { voice: gender === "female" ? rest[0] : rest[rest.length - 1], exact: false };
  return { voice: rest[0] || null, exact: false };
}

/** Speaks as the chosen interviewer. Tries the server's neural male/female voice first, then falls back
 *  to a browser voice. Exposes `voiceLabel` so the user can see which voice is in use.
 *  Exposes `mouthOpen` (0..1) for avatar lip-sync: audio-analyzed for server TTS, simulated for browser TTS. */
const ACTIVE_UTTERANCES = new Set(); // Chrome can garbage-collect an utterance mid-speech and never fire onend

export function useSpeaker(gender) {
  const { token } = useAuth();
  const [speaking, setSpeaking] = useState(false);
  const [voiceLabel, setVoiceLabel] = useState("");
  const [mouthOpen, setMouthOpen] = useState(0);
  const audio = useRef(null);
  const finish = useRef(null);
  const serverOk = useRef(true);
  const raf = useRef(0);
  const ctxRef = useRef(null);
  const sourceRef = useRef(null);
  const analyserRef = useRef(null);
  const speakId = useRef(0);

  const stopMouth = useCallback(() => {
    if (raf.current) { cancelAnimationFrame(raf.current); raf.current = 0; }
    setMouthOpen(0);
  }, []);

  useEffect(() => {
    if (!speechSupported.synthesis) return;
    const warm = () => window.speechSynthesis.getVoices();
    warm(); window.speechSynthesis.addEventListener("voiceschanged", warm);
    return () => { window.speechSynthesis.removeEventListener("voiceschanged", warm); window.speechSynthesis.cancel(); audio.current?.pause(); };
  }, []);

  useEffect(() => () => {
    stopMouth();
    try { sourceRef.current?.disconnect(); } catch { /* ignore */ }
    try { analyserRef.current?.disconnect(); } catch { /* ignore */ }
    try { ctxRef.current?.close?.(); } catch { /* ignore */ }
  }, [stopMouth]);

  const cancel = useCallback(() => {
    speakId.current += 1;
    if (speechSupported.synthesis) window.speechSynthesis.cancel();
    if (audio.current) { audio.current.pause(); audio.current = null; }
    stopMouth();
    setSpeaking(false); finish.current?.(); finish.current = null;
  }, [stopMouth]);

  const startSimulatedMouth = useCallback((id) => {
    let last = 0;
    const tick = (t) => {
      if (id !== speakId.current) return;
      if (t - last > 70) {
        // Natural-ish syllable pulse without real audio access.
        const base = 0.25 + 0.35 * Math.abs(Math.sin(t / 120));
        const jitter = 0.15 * Math.abs(Math.sin(t / 53));
        const level = Math.max(0.1, Math.min(1, base + jitter));
        setMouthOpen(level);
        last = t;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }, []);

  const startAnalyser = useCallback(async (el, id) => {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) { startSimulatedMouth(id); return; }
    try {
      if (!ctxRef.current) ctxRef.current = new Ctx();
      const ctx = ctxRef.current;
      if (ctx.state === "suspended") await ctx.resume().catch(() => {});
      if (sourceRef.current) { try { sourceRef.current.disconnect(); } catch { /* ignore */ } }
      const source = ctx.createMediaElementSource(el);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.6;
      source.connect(analyser);
      analyser.connect(ctx.destination);
      sourceRef.current = source;
      analyserRef.current = analyser;
      const data = new Uint8Array(analyser.fftSize);
      let last = 0;
      const tick = (t) => {
        if (id !== speakId.current) return;
        if (t - last > 50) {
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) { const v = (data[i] - 128) / 128; sum += v * v; }
          const rms = Math.sqrt(sum / data.length);
          const level = Math.max(0, Math.min(1, (rms - 0.01) * 6));
          setMouthOpen((prev) => (Math.abs(prev - level) > 0.02 ? level : prev));
          last = t;
        }
        raf.current = requestAnimationFrame(tick);
      };
      raf.current = requestAnimationFrame(tick);
    } catch {
      // If Web Audio analysis fails (e.g. CORS/source issue), fall back to simulated movement.
      startSimulatedMouth(id);
    }
  }, [startSimulatedMouth]);

  const speakServer = useCallback(async (text, id, activeGender) => {
    const g = activeGender || gender;
    const res = await fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ text, gender: g, rate: getPrefs().speechRate }) });
    if (!res.ok) throw new Error("server voice unavailable");
    const url = URL.createObjectURL(await res.blob());
    if (id !== speakId.current) { URL.revokeObjectURL(url); return; }
    try {
      await new Promise((resolve, reject) => {
        const a = new Audio(url);
        audio.current = a; finish.current = resolve;
        a.onplay = () => { if (id !== speakId.current) return; setSpeaking(true); startAnalyser(a, id); };
        a.onended = () => resolve();
        a.onerror = () => reject(new Error("playback failed"));
        a.play().catch(reject);
      });
    } finally {
      URL.revokeObjectURL(url);
    }
    setVoiceLabel(g === "female" ? "Neural female voice" : "Neural male voice");
  }, [gender, token, startAnalyser]);

  const speakBrowser = useCallback((text, id, activeGender) => new Promise((resolve) => {
    const g = activeGender || gender;
    if (!speechSupported.synthesis) return resolve();
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const { voice, exact } = pickVoice(g);
    if (voice) { u.voice = voice; u.lang = voice.lang; }
    u.rate = getPrefs().speechRate;
    u.pitch = exact ? (g === "female" ? 1.05 : 0.9) : g === "female" ? 1.3 : 0.75;
    ACTIVE_UTTERANCES.add(u);
    const done = () => { clearTimeout(guard); ACTIVE_UTTERANCES.delete(u); if (id === speakId.current) { setSpeaking(false); stopMouth(); } finish.current = null; resolve(); };
    // Safety net: if the browser never reports the end of speech, move on after a reasonable time.
    const guard = setTimeout(() => { window.speechSynthesis.cancel(); done(); }, Math.max(8000, (text.split(/\s+/).length * 600) / u.rate + 5000));
    u.onstart = () => { if (id !== speakId.current) return; setSpeaking(true); startSimulatedMouth(id); };
    u.onend = u.onerror = done;
    finish.current = done;
    setVoiceLabel(`${voice ? voice.name : "Device default"} (device voice)`);
    window.speechSynthesis.speak(u);
  }), [gender, startSimulatedMouth, stopMouth]);

  const speak = useCallback(async (text, overrideGender) => {
    cancel();
    const id = ++speakId.current;
    const g = overrideGender === "male" || overrideGender === "female" ? overrideGender : (gender === "male" ? "male" : "female");
    if (serverOk.current) {
      try {
        await speakServer(text, id, g);
        if (id === speakId.current) { setSpeaking(false); stopMouth(); }
        return;
      } catch {
        // Ignore aborts caused by the user skipping/interrupting or switching speakers.
        if (id !== speakId.current) return;
        serverOk.current = false;
        cancel();
      }
    }
    const id2 = ++speakId.current;
    await speakBrowser(text, id2, g);
  }, [cancel, speakServer, speakBrowser, stopMouth, gender]);

  return { speak, cancel, speaking, voiceLabel, mouthOpen };
}
