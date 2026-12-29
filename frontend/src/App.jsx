import { Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./lib/auth.jsx";
import AppShell from "./components/AppShell.jsx";
import Landing from "./pages/Landing.jsx";
import AuthPage from "./pages/AuthPage.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Improve from "./pages/Improve.jsx";
import { HistoryList, HistoryDetail } from "./pages/History.jsx";
import { Profile, SettingsPage } from "./pages/Account.jsx";
import Results from "./pages/Results.jsx";
import LiveInterview from "./pages/LiveInterview.jsx";
import InterviewSetup from "./pages/InterviewSetup.jsx";
import CoachSetup from "./pages/CoachSetup.jsx";
import { SetupProvider } from "./lib/setup.jsx";
import AmbientFrame from "./components/AmbientFrame.jsx";

export default function App() {
  return (
    <AuthProvider>
      <SetupProvider>
      <AmbientFrame />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
        <Route path="/app" element={<AppShell />}>
          <Route index element={<Dashboard />} />
          <Route path="interview" element={<InterviewSetup />} />
          <Route path="coach" element={<CoachSetup />} />
          <Route path="interview/results" element={<Results />} />
          <Route path="interview/live" element={<LiveInterview />} />
          <Route path="improve" element={<Improve />} />
          <Route path="history" element={<HistoryList />} />
          <Route path="history/:id" element={<HistoryDetail />} />
          <Route path="profile" element={<Profile />} />
          <Route path="account" element={<Navigate to="/app/profile" replace />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/app" replace />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </SetupProvider>
    </AuthProvider>
  );
}
