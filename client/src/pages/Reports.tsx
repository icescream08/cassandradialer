import { useEffect, useState } from "react";
import { Phone, TrendingUp, PhoneOff, Users, Clock } from "lucide-react";
import { api } from "../lib/api";
import CampaignSelect from "../components/CampaignSelect";

interface DashboardStats {
  totalLeads: number;
  totalCalls: number;
  sold: number;
  contacted: number;
  noAnswer: number;
  callback: number;
  notInterested: number;
  contactRate: number;
  conversionRate: number;
  avgDurationSeconds: number;
  dispositions: Record<string, number>;
}

interface LeaderRow {
  agentId: string;
  fullName: string;
  role: string;
  totalCalls: number;
  sold: number;
  conversionRate: number;
  avgDuration: number;
}

const RANGES = [
  { key: "today", label: "Today" },
  { key: "week", label: "This Week" },
  { key: "month", label: "This Month" },
  { key: "all", label: "All Time" },
];

const DISPOSITION_COLORS: Record<string, string> = {
  sold: "bg-green-500",
  contacted: "bg-blue-500",
  callback: "bg-orange-500",
  no_answer: "bg-yellow-500",
  not_interested: "bg-red-500",
};

const DISPOSITION_LABELS: Record<string, string> = {
  sold: "Sold",
  contacted: "Contacted",
  callback: "Callback",
  no_answer: "No Answer",
  not_interested: "Not Interested",
};

function pct(v: number) {
  return `${(v * 100).toFixed(1)}%`;
}

function fmtDuration(s: number) {
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}m ${sec}s`;
}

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
      <div className="text-2xl font-bold text-slate-900">{value}</div>
      {sub && <div className="text-xs text-muted mt-1">{sub}</div>}
    </div>
  );
}

export default function Reports() {
  const [campaignId, setCampaignId] = useState<number | null>(null);
  const [range, setRange] = useState("week");
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderRow[]>([]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (campaignId) params.set("campaign_id", String(campaignId));
    params.set("range", range);

    api
      .get<DashboardStats>(`/reports/dashboard?${params}`)
      .then(setStats)
      .catch(() => {});
    api
      .get<{ leaderboard: LeaderRow[] }>(`/reports/agents?${params}`)
      .then((res) => setLeaderboard(res.leaderboard))
      .catch(() => {});
  }, [campaignId, range]);

  const handleExport = () => {
    if (!stats) return;
    const rows = [
      ["Metric", "Value"],
      ["Total Leads", String(stats.totalLeads)],
      ["Total Calls", String(stats.totalCalls)],
      ["Sold", String(stats.sold)],
      ["Contact Rate", pct(stats.contactRate)],
      ["Conversion Rate", pct(stats.conversionRate)],
      ["Avg Duration", fmtDuration(stats.avgDurationSeconds)],
      [""],
      ["Agent", "Calls", "Sold", "Conversion %", "Avg Duration"],
      ...leaderboard.map((l) => [
        l.fullName,
        String(l.totalCalls),
        String(l.sold),
        pct(l.conversionRate),
        fmtDuration(l.avgDuration),
      ]),
    ];
    const csv = rows
      .map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cassandra-report-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Disposition breakdown totals
  const totalDispositions = stats
    ? Object.values(stats.dispositions).reduce((a, b) => a + b, 0)
    : 0;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Reports</h2>
          <p className="text-sm text-muted mt-1">
            Performance analytics and agent stats
          </p>
        </div>
        <button
          onClick={handleExport}
          disabled={!stats}
          className="px-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          Export CSV
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 mb-6">
        <CampaignSelect value={campaignId} onChange={setCampaignId} />
        <div className="flex gap-1 border border-slate-200 rounded-lg p-1 bg-white">
          {RANGES.map((r) => (
            <button
              key={r.key}
              onClick={() => setRange(r.key)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                range === r.key
                  ? "bg-primary text-white"
                  : "text-muted hover:text-slate-900"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <StatCard
          label="Total Calls"
          value={stats?.totalCalls || 0}
          icon={Phone}
          color="bg-primary"
        />
        <StatCard
          label="Sales"
          value={stats?.sold || 0}
          icon={TrendingUp}
          color="bg-green-500"
        />
        <StatCard
          label="Contact Rate"
          value={stats ? pct(stats.contactRate) : "0%"}
          icon={Users}
          color="bg-accent"
        />
        <StatCard
          label="Conversion"
          value={stats ? pct(stats.conversionRate) : "0%"}
          sub={`${stats?.sold || 0} / ${stats?.totalCalls || 0}`}
          icon={TrendingUp}
          color="bg-amber-500"
        />
        <StatCard
          label="Avg Duration"
          value={stats ? fmtDuration(stats.avgDurationSeconds) : "0s"}
          icon={Clock}
          color="bg-slate-600"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.3fr_1fr] gap-4">
        {/* Agent Leaderboard */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="font-semibold text-slate-900">Agent Leaderboard</h3>
          </div>
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                  Agent
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                  Calls
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                  Sold
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                  Conv %
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                  Avg Dur
                </th>
              </tr>
            </thead>
            <tbody>
              {leaderboard.map((row, i) => (
                <tr key={row.agentId} className="border-b border-slate-100">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {i === 0 && row.sold > 0 && (
                        <span className="text-amber-500">🏆</span>
                      )}
                      <div>
                        <div className="text-sm font-medium text-slate-900">
                          {row.fullName}
                        </div>
                        <div className="text-xs text-muted capitalize">
                          {row.role}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-700">
                    {row.totalCalls}
                  </td>
                  <td className="px-4 py-3 text-sm font-medium text-green-600">
                    {row.sold}
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-700">
                    {pct(row.conversionRate)}
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-700">
                    {fmtDuration(row.avgDuration)}
                  </td>
                </tr>
              ))}
              {leaderboard.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-sm text-muted"
                  >
                    No data yet. Start making calls to populate the leaderboard.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Disposition Breakdown */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="font-semibold text-slate-900 mb-4">
            Disposition Breakdown
          </h3>
          {totalDispositions === 0 ? (
            <p className="text-sm text-muted">No dispositions recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {Object.entries(stats?.dispositions || {}).map(([key, count]) => {
                const percent = (count / totalDispositions) * 100;
                return (
                  <div key={key}>
                    <div className="flex items-center justify-between mb-1 text-sm">
                      <span className="text-slate-700">
                        {DISPOSITION_LABELS[key] || key}
                      </span>
                      <span className="text-muted font-mono">
                        {count} ({percent.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${DISPOSITION_COLORS[key] || "bg-slate-400"} transition-all`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
