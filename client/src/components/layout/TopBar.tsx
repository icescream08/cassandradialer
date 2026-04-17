import { LogOut, Circle } from "lucide-react";
import { useAuth } from "../../stores/auth";

const statusColors: Record<string, string> = {
  available: "text-success",
  on_call: "text-warning",
  break: "text-muted",
  offline: "text-danger",
};

const statusLabels: Record<string, string> = {
  available: "Available",
  on_call: "On Call",
  break: "Break",
  offline: "Offline",
};

export default function TopBar() {
  const { user, logout } = useAuth();

  if (!user) return null;

  return (
    <header className="h-14 bg-white border-b border-slate-200 flex items-center justify-between px-6 shrink-0">
      <div />
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 text-sm">
          <Circle
            size={10}
            className={`fill-current ${statusColors[user.status] || "text-muted"}`}
          />
          <span className="text-muted">{statusLabels[user.status] || user.status}</span>
        </div>
        <div className="h-5 w-px bg-slate-200" />
        <div className="text-sm">
          <span className="font-medium">{user.fullName}</span>
          <span className="text-muted ml-2 capitalize">{user.role}</span>
        </div>
        <button
          onClick={logout}
          className="p-2 rounded-lg hover:bg-slate-100 text-muted transition-colors"
          title="Logout"
        >
          <LogOut size={18} />
        </button>
      </div>
    </header>
  );
}
