import { useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./stores/auth";
import AppLayout from "./components/layout/AppLayout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Leads from "./pages/Leads";
import Dialer from "./pages/Dialer";
import Scripts from "./pages/Scripts";
import Callbacks from "./pages/Callbacks";
import Reports from "./pages/Reports";
import Agents from "./pages/Agents";
import SettingsPage from "./pages/Settings";
import Integrations from "./pages/Integrations";

function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 rounded-lg bg-primary text-white flex items-center justify-center font-bold text-lg mx-auto mb-3 animate-pulse">
            C
          </div>
          <p className="text-sm text-muted">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

export default function App() {
  const checkAuth = useAuth((s) => s.checkAuth);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        element={
          <AuthGuard>
            <AppLayout />
          </AuthGuard>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/leads" element={<Leads />} />
        <Route path="/dialer" element={<Dialer />} />
        <Route path="/scripts" element={<Scripts />} />
        <Route path="/callbacks" element={<Callbacks />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/agents" element={<Agents />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/integrations" element={<Integrations />} />
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
