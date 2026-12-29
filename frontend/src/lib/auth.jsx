import { createContext, useContext, useState, useCallback, useEffect } from "react";
import { api } from "./api.js";

const Ctx = createContext(null);
const KEY = "speakmate.session";

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(load);

  const save = (s) => {
    try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
    setSession(s);
  };
  const login = useCallback(async (email, password) => save(await api("/auth/login", { method: "POST", body: { email, password } })), []);
  const register = useCallback(async (name, email, password) => save(await api("/auth/register", { method: "POST", body: { name, email, password } })), []);
  const logout = useCallback(() => save(null), []);
  const updateUser = (user) => save({ ...session, user });

  useEffect(() => {
    const onExpired = () => setSession(null);
    window.addEventListener("speakmate:session-expired", onExpired);
    return () => window.removeEventListener("speakmate:session-expired", onExpired);
  }, []);

  return <Ctx.Provider value={{ user: session?.user, token: session?.token, login, register, logout, updateUser }}>{children}</Ctx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(Ctx);
