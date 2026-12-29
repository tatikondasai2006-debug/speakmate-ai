import { createContext, useContext, useState } from "react";
import { DEFAULT_SETUP } from "./interviewConfig.js";

const Ctx = createContext(null);
const KEY = "speakmate.setup";

function load() {
  try { return { ...DEFAULT_SETUP, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return DEFAULT_SETUP; }
}

// The chosen interviewer persists across sessions until the user changes it.
export function SetupProvider({ children }) {
  const [setup, setSetup] = useState(load);
  const update = (patch) => setSetup((prev) => {
    const next = { ...prev, ...patch };
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
    return next;
  });
  return <Ctx.Provider value={{ setup, update }}>{children}</Ctx.Provider>;
}
// eslint-disable-next-line react-refresh/only-export-components
export const useSetup = () => useContext(Ctx);
