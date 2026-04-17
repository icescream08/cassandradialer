import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Phone,
  Users,
  TrendingUp,
  PhoneOff,
  ArrowRight,
  CalendarClock,
} from "lucide-react";
import { api } from "../lib/api";

interface Stats {
  totalLeads: number;
  totalCalls: number;
  sold: number;
  noAnswer: number;
  contactRate: number;
  conversionRate: number;
}

interface ActivityRow {
  id: number;
  createdAt: string;
  durationSeconds: number | null;
  status: string;
  leadName: string | null;
  agentName: string | null;
  outcome: string | null;
}

interface Callback {
  id: number;
  scheduledAt: string;
  leadName: string | null;
  leadPhone: string | null;
  reason: string | null;
}

const outcomeStyles: Record<string, string> = {
  sold: "bg-green-100 text-green-700",
  contacted: "bg-blue-100 text-blue-700",
  callback: "bg-orange-100 text-orange-700",
  no_answer: "bg-yellow-100 text-yellow-700",
  not_interested: "bg-red-100 text-red-700",
};

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  color,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: any;
  color: string;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm text-muted">{label}</span>
        <div className={`w-9 h-9 rounded-lg ${color} flex items-center justify-center`}>
          <Icon size={18} className="text-white" />
        </div>
      </div>
      <div className="text-3xl font-bold text-slate-900">{value}</div>
      {sub && <div className="text-xs text-muted mt-1">{sub}</div>}
    </div>
  );
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(diff / 3600000);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(diff / 86400000);
  return `${days}d ago`;
}

export default function Dashboard() {
  const [stats, setStats] = useState<Stats>({
    totalLeads: 0,
    totalCalls: 0,
    sold: 0,
    noAnswer: 0,
    contactRate: 0,
    conversionRate: 0,
  });
  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [callbacks, setCallbacks] = useState<Callback[]>([]);

  useEffect(() => {
    api
      .get<Stats>("/reports/dashboard?range=all")
      .then(setStats)
      .catch(() => {});
    api
      .get<{ activity: ActivityRow[] }>("/reports/activity?limit=8")
      .then((res) => setActivity(res.activity))
      .catch(() => {});
    api
      .get<{ callbacks: Callback[] }>("/callbacks?range=week&status=pending")
      .then((res) => setCallbacks(res.callbacks.slice(0, 5)))
      .catch(() => {});
  }, []);

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-900">Dashboard</h2>
        <p className="text-sm text-muted mt-1">
          Overview of your dialer performance
        </p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          label="Total Leads"
          value={stats.totalLeads}
          icon={Users}
          color="bg-primary"
        />
        <StatCard
          label="Calls Made"
          value={stats.totalCalls}
          icon={Phone}
          color="bg-accent"
        />
        <StatCard
          label="Sales"
          value={stats.sold}
          sub={`${(stats.conversionRate * 100).toFixed(1)}% conversion`}
          icon={TrendingUp}
          color="bg-green-500"
        />
        <StatCard
          label="No Answer"
          value={stats.noAnswer}
          sub={`${((1 - stats.contactRate) * 100).toFixed(1)}% rate`}
          icon={PhoneOff}
          color="bg-amber-500"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-4">
        {/* Recent Activity */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
            <h3 className="font-semibold text-slate-900">Recent Activity</h3>
            <Link
              to="/reports"
              className="text-xs text-primary font-medium hover:underline flex items-center gap-1"
            >
              View all <ArrowRight size={12} />
            </Link>
          </div>
          {activity.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted">
              No activity yet. Start a campaign to see results here.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {activity.map((a) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between px-5 py-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-muted">
                      <Phone size={14} />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-slate-900">
                        {a.leadName || "Unknown lead"}
                      </div>
                      <div className="text-xs text-muted">
                        {a.agentName || "—"} · {timeAgo(a.createdAt)}
                      </div>
                    </div>
                  </div>
                  {a.outcome && (
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                        outcomeStyles[a.outcome] || "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {a.outcome.replace("_", " ")}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Upcoming Callbacks */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
            <h3 className="font-semibold text-slate-900">Upcoming Callbacks</h3>
            <Link
              to="/callbacks"
              className="text-xs text-primary font-medium hover:underline flex items-center gap-1"
            >
              View all <ArrowRight size={12} />
            </Link>
          </div>
          {callbacks.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted">
              <CalendarClock
                size={32}
                className="mx-auto text-slate-300 mb-2"
              />
              No pending callbacks. They will appear here when scheduled.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {callbacks.map((cb) => {
                const d = new Date(cb.scheduledAt);
                return (
                  <li key={cb.id} className="px-5 py-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-medium text-slate-900">
                          {cb.leadName || "Unknown"}
                        </div>
                        <div className="text-xs text-muted">
                          {cb.leadPhone} · {cb.reason || "No reason"}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs font-medium text-slate-900">
                          {d.toLocaleDateString([], {
                            month: "short",
                            day: "numeric",
                          })}
                        </div>
                        <div className="text-xs text-muted">
                          {d.toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
