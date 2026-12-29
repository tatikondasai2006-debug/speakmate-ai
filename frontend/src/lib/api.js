// Single place the frontend talks to the backend. Keys never live here.
export async function api(path, { method = "GET", body, token, timeoutMs = 45000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
  } catch (e) {
    if (e?.name === "AbortError") throw new Error("The server took too long to respond. Please try again.");
    throw new Error("Unable to connect to the server. Check that the backend is running and try again.");
  } finally {
    clearTimeout(timer);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) {
      try {
        localStorage.removeItem("speakmate.session");
        window.dispatchEvent(new Event("speakmate:session-expired"));
      } catch { /* ignore */ }
      throw new Error(data.detail || "Your session has expired. Please sign in again.");
    }
    throw new Error(data.detail || `Request failed (${res.status}). Please try again.`);
  }
  return data;
}
