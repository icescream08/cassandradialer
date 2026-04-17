import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Phone, Check, X, AlertTriangle, Calendar } from "lucide-react";
import { api } from "../lib/api";

interface Callback {
  id: number;
  leadId: number;
  agentId: string;
  campaignId: number;
  scheduledAt: string;
  reason: string | null;
  status: string;
  leadName: string | null;
  leadPhone: string | null;
  leadEmail: string | null;
}

const statusStyles: Record<string, string> = {
  pending: "bg-orange-100 text-orange-700",
  completed: "bg-green-100 text-green-700",
  missed: "bg-red-100 text-red-700",
  cancelled: "bg-slate-100 text-slate-700",
};

const FILTERS = [
  { key: "today", label: "Today" },
  { key: "week", label: "This Week" },
  { key: "overdue", label: "Overdue" },
  { key: "all", label: "All" },
];

export default function Callbacks() {
  const [callbacks, setCallbacks] = useState<Callback[]>([]);
  const [filter, setFilter] = useState("week");
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const fetchCallbacks = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (filter !== "all") params.set("range", filter);
    if (filter !== "all" && filter !== "overdue") params.set("status", "pending");

    api
      .get<{ callbacks: Callback[] }>(`/callbacks?${params}`)
      .then((res) => {
        setCallbacks(res.callbacks);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [filter]);

  useEffect(() => {
    fetchCallbacks();
  }, [fetchCallbacks]);

  const handleComplete = async (id: number) => {
    await api.put(`/callbacks/${id}`, { status: "completed" });
    fetchCallbacks();
  };

  const handleCancel = async (id: number) => {
    await api.put(`/callbacks/${id}`, { status: "cancelled" });
    fetchCallbacks();
  };

  const handleCallNow = (cb: Callback) => {
    // Navigate to dialer — in future we'll deep-link to specific lead
    navigate("/dialer");
  };

  const formatScheduled = (iso: string) => {
    const d = new Date(iso);
    const now = new Date();
    const diff = d.getTime() - now.getTime();
    const mins = Math.round(diff / 60000);
    const hours = Math.round(diff / 3600000);
    const days = Math.round(diff / 86400000);

    const timeStr = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const dateStr = d.toLocaleDateString([], { month: "short", day: "numeric" });

    let rel = "";
    if (diff < 0) rel = "overdue";
    else if (mins < 60) rel = `in ${mins}m`;
    else if (hours < 24) rel = `in ${hours}h`;
    else rel = `in ${days}d`;

    return { main: `${dateStr} at ${timeStr}`, rel };
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Callback Queue</h2>
          <p className="text-sm text-muted mt-1">
            {callbacks.length} callback{callbacks.length !== 1 ? "s" : ""}
          </p>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 mb-4 border-b border-slate-200">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`px-4 py-2.5 text-sm font-medium transition-colors ${
              filter === f.key
                ? "text-primary border-b-2 border-primary -mb-px"
                : "text-muted hover:text-slate-900"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50">
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                Lead
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                Scheduled
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                Reason
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                Status
              </th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {callbacks.map((cb) => {
              const sched = formatScheduled(cb.scheduledAt);
              const isOverdue =
                cb.status === "pending" && new Date(cb.scheduledAt) < new Date();
              return (
                <tr key={cb.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="text-sm font-medium text-slate-900">
                      {cb.leadName || "Unknown"}
                    </div>
                    <div className="text-xs text-muted">{cb.leadPhone}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Calendar size={14} className="text-muted" />
                      <span className="text-sm text-slate-700">{sched.main}</span>
                    </div>
                    <div className={`text-xs mt-0.5 ${isOverdue ? "text-red-600 font-medium" : "text-muted"}`}>
                      {isOverdue && <AlertTriangle size={12} className="inline mr-1" />}
                      {sched.rel}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-600">
                    {cb.reason || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                        statusStyles[cb.status] || "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {cb.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1 justify-end">
                      {cb.status === "pending" && (
                        <>
                          <button
                            onClick={() => handleCallNow(cb)}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-white rounded-lg text-xs font-medium hover:bg-primary-dark"
                          >
                            <Phone size={12} /> Call
                          </button>
                          <button
                            onClick={() => handleComplete(cb.id)}
                            className="p-1.5 rounded-lg hover:bg-green-50 text-green-600"
                            title="Mark complete"
                          >
                            <Check size={16} />
                          </button>
                          <button
                            onClick={() => handleCancel(cb.id)}
                            className="p-1.5 rounded-lg hover:bg-red-50 text-red-600"
                            title="Cancel callback"
                          >
                            <X size={16} />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {callbacks.length === 0 && !loading && (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center">
                  <Calendar size={32} className="mx-auto text-slate-300 mb-2" />
                  <p className="text-sm text-muted">
                    No callbacks in this range. Schedule callbacks from the Dialer.
                  </p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
