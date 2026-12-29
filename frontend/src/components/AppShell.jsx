import { NavLink, Outlet, Navigate } from "react-router-dom";
import { LayoutDashboard, Mic, BookOpenCheck, History, UserRound, Settings, LogOut, Sparkles } from "lucide-react";
import { useAuth } from "../lib/auth.jsx";
import BrandLogo from "./BrandLogo.jsx";

const NAV = [
  { to: "/app", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/app/coach", label: "Coach", icon: Sparkles },
  { to: "/app/interview", label: "Interview", icon: Mic },
  { to: "/app/improve", label: "English centre", icon: BookOpenCheck },
  { to: "/app/history", label: "History", icon: History },
  { to: "/app/profile", label: "Profile", icon: UserRound },
  { to: "/app/settings", label: "Settings", icon: Settings },
];

export default function AppShell() {
  const { user, logout } = useAuth();
  if (!user) return <Navigate to="/login" replace />;

  const link = ({ isActive }) =>
    `flex items-center gap-3 rounded-full px-3.5 py-2.5 text-sm font-semibold transition-all duration-200 ${
      isActive ? "bg-[linear-gradient(90deg,#FF6F4E,#FF8A65)] text-white shadow-coral" : "text-charcoal-soft hover:bg-coral-tint hover:text-coral-deep"}`;

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="border-b border-line bg-white/85 p-4 backdrop-blur-sm lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r">
        <div className="px-2 py-2">
          <BrandLogo size={30} textClass="text-xl" />
        </div>
        <nav aria-label="Main" className="mt-2 flex gap-1 overflow-x-auto lg:flex-col">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={link}>
              <Icon className="h-4 w-4 shrink-0" aria-hidden />{label}
            </NavLink>
          ))}
        </nav>
        <button onClick={logout} className="mt-4 flex w-full items-center gap-3 rounded-full px-3.5 py-2.5 text-sm font-semibold text-charcoal-muted transition-colors hover:bg-coral-tint hover:text-coral-deep lg:absolute lg:bottom-4 lg:left-4 lg:w-[208px]">
          <LogOut className="h-4 w-4" aria-hidden />Log out
        </button>
      </aside>
      <main className="mx-auto w-full max-w-5xl p-6 lg:p-10"><Outlet /></main>
    </div>
  );
}
