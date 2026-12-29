const KEY = "speakmate.prefs";
const DEFAULTS = { speechRate: 0.95 };
export function getPrefs() { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return DEFAULTS; } }
export function setPrefs(p) { try { localStorage.setItem(KEY, JSON.stringify({ ...getPrefs(), ...p })); } catch { /* storage unavailable */ } }
