import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  Phone,
  FileText,
  CalendarClock,
  BarChart3,
  UserCog,
  Settings,
  Plug,
} from "lucide-react";
import { useAuth } from "../../stores/auth";

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/leads", label: "Leads", icon: Users },
  { to: "/dialer", label: "Dialer", icon: Phone },
  { to: "/scripts", label: "Scripts", icon: FileText },
  { to: "/callbacks", label: "Callbacks", icon: CalendarClock },
  { to: "/reports", label: "Reports", icon: BarChart3 },
  { to: "/agents", label: "Agents", icon: UserCog, roles: ["admin", "supervisor"] },
  { to: "/settings", label: "Settings", icon: Settings, roles: ["admin"] },
  { to: "/integrations", label: "Integrations", icon: Plug, roles: ["admin", "supervisor"] },
];

export default function Sidebar() {
  const user = useAuth((s) => s.user);

  return (
    <aside className="w-60 bg-sidebar text-slate-300 flex flex-col h-full shrink-0">
      <div className="flex items-center gap-3 px-5 py-6">
        <div className="w-9 h-9 rounded-lg bg-primary text-white flex items-center justify-center font-bold text-lg">
          C
        </div>
        <h1 className="text-white text-lg font-semibold m-0">Cassandra</h1>
      </div>

      <nav className="flex flex-col gap-1 px-3 flex-1">
        {navItems
          .filter((item) => !item.roles || item.roles.includes(user?.role || ""))
          .map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                  isActive
                    ? "bg-primary text-white"
                    : "text-slate-300 hover:bg-sidebar-hover"
                }`
              }
            >
              <item.icon size={18} />
              {item.label}
            </NavLink>
          ))}
      </nav>

      <div className="px-5 py-4 border-t border-slate-700">
        <div className="text-xs text-slate-500">v0.2.0 MVP</div>
      </div>
    </aside>
  );
}
