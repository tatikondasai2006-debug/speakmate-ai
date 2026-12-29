import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "../lib/auth.jsx";
import { Button } from "../components/ui.jsx";
import BrandLogo from "../components/BrandLogo.jsx";

const HIGHLIGHTS = ["Daily English", "HR Mock", "Technical", "Self-Intro", "Campus"];

export default function AuthPage({ mode }) {
  const isRegister = mode === "register";
  const { login, register } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError(""); setBusy(true);
    try {
      isRegister ? await register(form.name, form.email, form.password) : await login(form.email, form.password);
      nav("/app");
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  }

  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-2">
      {/* Left warm brand panel (desktop & large tablets) */}
      <aside className="relative hidden p-4 lg:flex">
        <div
          className="relative flex w-full flex-col justify-between overflow-hidden rounded-[28px] p-8 shadow-lift"
          style={{ background: "linear-gradient(145deg, #FFF7F2, #FFE0D6)" }}
        >
          <div aria-hidden="true" className="sm-subtle-grid absolute inset-0" />

          <Link to="/" className="relative z-10 w-fit transition-opacity hover:opacity-90">
            <BrandLogo size={34} textClass="text-2xl" />
          </Link>

          <div className="relative z-10 my-auto flex flex-col items-center py-6">
            <div className="w-full max-w-[520px] overflow-hidden rounded-[24px] border border-line bg-[#FAF0DC] shadow-lift">
              <img
                src="/auth-study.webp"
                alt="Student learning and practising with a friendly AI coach"
                className="h-auto w-full select-none object-cover"
                draggable={false}
              />
            </div>
            <p className="mt-5 max-w-sm text-center font-display text-xl text-charcoal">
              Practise daily, learn naturally, speak with confidence.
            </p>
          </div>

          <div className="relative z-10 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-charcoal-muted">
              Practice modes included
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm font-semibold text-charcoal-soft">
              {HIGHLIGHTS.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
          </div>
        </div>
      </aside>

      {/* Right clean white form panel with luminous animated moving border */}
      <section className="flex min-h-screen p-4 lg:pl-0">
        <div className="relative flex w-full flex-col">
          {/* Soft glowing outer halo mirroring the rotating border colors */}
          <div aria-hidden="true" className="pointer-events-none absolute -inset-1 overflow-hidden rounded-[32px] opacity-65 blur-md">
            <div
              className="sm-border-spin absolute left-1/2 top-1/2 h-[140vmax] w-[140vmax]"
              style={{
                background:
                  "conic-gradient(from 0deg, #FFD2C2 0deg, #FF9470 55deg, #FF5A36 105deg, #FF7E57 145deg, #FFF0E6 190deg, #27E076 250deg, #6FF0A6 290deg, #FFD2C2 360deg)",
              }}
            />
          </div>

          <div className="relative flex w-full flex-1 flex-col overflow-hidden rounded-[28px] bg-[#FFE0D6] p-[5px] shadow-lift">
            {/* Brighter luminous rotating conic gradient on all 4 sides */}
            <div
              aria-hidden="true"
              className="sm-border-spin pointer-events-none absolute left-1/2 top-1/2 h-[140vmax] w-[140vmax]"
              style={{
                background:
                  "conic-gradient(from 0deg, #FFD2C2 0deg, #FF9470 55deg, #FF5A36 105deg, #FF7E57 145deg, #FFF0E6 190deg, #27E076 250deg, #6FF0A6 290deg, #FFD2C2 360deg)",
                filter: "saturate(1.25) brightness(1.06)",
              }}
            />

            <div className="relative z-10 flex w-full flex-1 flex-col items-center justify-center rounded-[23px] bg-white px-6 py-12 sm:px-10">
              <div className="w-full max-w-[400px]">
              {/* Mobile wordmark */}
              <Link to="/" className="mb-8 inline-flex lg:hidden">
                <BrandLogo size={30} textClass="text-xl" />
              </Link>

          <div className="text-center">
            <h1 className="text-4xl font-semibold tracking-tight text-charcoal">
              {isRegister ? "Create your account" : "Welcome Back!"}
            </h1>
            <p className="mt-2 text-sm text-charcoal-muted">
              {isRegister ? "Start practising spoken English in minutes" : "Enter your email and password"}
            </p>
          </div>

          <form onSubmit={submit} className="mt-8 space-y-5">
            {isRegister && (
              <label className="block text-sm font-medium text-charcoal-soft">
                Full name
                <input
                  className="field mt-1.5 rounded-xl border-line py-3 font-normal text-charcoal"
                  placeholder="Enter your full name"
                  required
                  minLength={2}
                  value={form.name}
                  onChange={set("name")}
                  autoComplete="name"
                />
              </label>
            )}

            <label className="block text-sm font-medium text-charcoal-soft">
              Email
              <input
                className="field mt-1.5 rounded-xl border-line py-3 font-normal text-charcoal"
                type="email"
                placeholder="Enter your email"
                required
                value={form.email}
                onChange={set("email")}
                autoComplete="email"
              />
            </label>

            <label className="block text-sm font-medium text-charcoal-soft">
              Password
              <span className="relative mt-1.5 block">
                <input
                  className="field rounded-xl border-line py-3 pr-11 font-normal text-charcoal"
                  type={showPw ? "text" : "password"}
                  placeholder="Enter your password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={set("password")}
                  autoComplete={isRegister ? "new-password" : "current-password"}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  aria-label={showPw ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-charcoal-muted transition-colors hover:text-charcoal"
                >
                  {showPw ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
                </button>
              </span>
              {isRegister && (
                <span className="mt-1.5 block text-xs font-normal text-charcoal-muted">
                  At least 8 characters.
                </span>
              )}
            </label>

            {error && (
              <p role="alert" className="rounded-xl bg-rose-tint px-3.5 py-2.5 text-sm text-rose">
                {error}
              </p>
            )}

            <Button type="submit" loading={busy} className="w-full rounded-xl py-3 text-[15px]">
              {isRegister ? "Sign Up" : "Sign In"}
            </Button>
          </form>

          <p className="mt-7 text-center text-sm text-charcoal-muted">
            {isRegister ? (
              <>
                Already have an account?{" "}
                <Link className="font-semibold text-coral transition-colors hover:text-coral-deep" to="/login">
                  Sign In
                </Link>
              </>
            ) : (
              <>
                Don&apos;t have an account yet?{" "}
                <Link className="font-semibold text-coral transition-colors hover:text-coral-deep" to="/register">
                  Sign Up
                </Link>
              </>
            )}
          </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
