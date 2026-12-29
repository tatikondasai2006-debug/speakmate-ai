import { useCallback, useEffect, useState } from "react";
import { api } from "./api.js";
import { useAuth } from "./auth.jsx";

/** GET helper with loading and error state. */
export function useGet(path) {
  const { token } = useAuth();
  const [state, setState] = useState({ data: null, loading: true, error: "" });
  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: "" }));
    try { setState({ data: await api(path, { token }), loading: false, error: "" }); }
    catch (e) { setState({ data: null, loading: false, error: e.message }); }
  }, [path, token]);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load };
}

export const fmtDate = (iso) => new Date(iso.endsWith("Z") || iso.includes("+") ? iso : iso + "Z").toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
