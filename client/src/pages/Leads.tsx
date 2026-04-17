import { useEffect, useState, useCallback } from "react";
import { Plus, Upload, Download, Search, X } from "lucide-react";
import { api } from "../lib/api";
import Modal from "../components/ui/Modal";
import CampaignSelect from "../components/CampaignSelect";

interface Lead {
  id: number;
  campaignId: number;
  fullName: string;
  phone: string;
  email: string | null;
  address: string | null;
  status: string;
  source: string;
  notes: string | null;
  assignedAgentId: string | null;
  createdAt: string;
}

interface Agent {
  id: string;
  fullName: string;
  role: string;
}

const statusStyles: Record<string, string> = {
  new: "bg-blue-100 text-blue-700",
  contacted: "bg-slate-100 text-slate-700",
  sold: "bg-green-100 text-green-700",
  no_answer: "bg-yellow-100 text-yellow-700",
  callback: "bg-orange-100 text-orange-700",
  not_interested: "bg-red-100 text-red-700",
};

export default function Leads() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [campaignId, setCampaignId] = useState<number | null>(null);

  // Modal states
  const [showAdd, setShowAdd] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [editLead, setEditLead] = useState<Lead | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [showAssign, setShowAssign] = useState(false);

  const fetchLeads = useCallback(() => {
    if (!campaignId) return;
    const params = new URLSearchParams();
    params.set("campaign_id", String(campaignId));
    if (search) params.set("search", search);
    if (statusFilter) params.set("status", statusFilter);
    params.set("limit", "100");

    api
      .get<{ leads: Lead[]; total: number }>(`/leads?${params}`)
      .then((res) => {
        setLeads(res.leads);
        setTotal(res.total);
      })
      .catch(() => {});
  }, [campaignId, search, statusFilter]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  useEffect(() => {
    api
      .get<{ agents: Agent[] }>("/agents")
      .then((res) => setAgents(res.agents))
      .catch(() => {});
  }, []);

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedIds.size === leads.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(leads.map((l) => l.id)));
    }
  };

  const handleBulkAssign = async (agentId: string) => {
    await api.post("/leads/bulk-assign", {
      leadIds: Array.from(selectedIds),
      agentId,
    });
    setSelectedIds(new Set());
    setShowAssign(false);
    fetchLeads();
  };

  const handleExport = () => {
    // Build CSV from current leads
    const headers = ["Name", "Phone", "Email", "Address", "Status", "Notes"];
    const csvRows = [
      headers.join(","),
      ...leads.map((l) =>
        [l.fullName, l.phone, l.email || "", l.address || "", l.status, l.notes || ""]
          .map((v) => `"${v.replace(/"/g, '""')}"`)
          .join(",")
      ),
    ];
    const blob = new Blob([csvRows.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `leads-campaign-${campaignId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Leads</h2>
          <p className="text-sm text-muted mt-1">{total} total leads</p>
        </div>
        <div className="flex items-center gap-2">
          {selectedIds.size > 0 && (
            <button
              onClick={() => setShowAssign(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-amber-500 text-white rounded-lg text-sm font-medium hover:bg-amber-600"
            >
              Assign ({selectedIds.size})
            </button>
          )}
          <button
            onClick={() => setShowImport(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Upload size={16} /> Import
          </button>
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download size={16} /> Export
          </button>
          <button
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark"
          >
            <Plus size={16} /> Add Lead
          </button>
        </div>
      </div>

      {/* Campaign selector */}
      <div className="mb-4">
        <CampaignSelect value={campaignId} onChange={setCampaignId} />
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 mb-4">
        <div className="relative flex-1 max-w-sm">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            type="text"
            placeholder="Search leads..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <option value="">All statuses</option>
          <option value="new">New</option>
          <option value="contacted">Contacted</option>
          <option value="sold">Sold</option>
          <option value="no_answer">No Answer</option>
          <option value="callback">Callback</option>
          <option value="not_interested">Not Interested</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50">
              <th className="px-4 py-3 w-10">
                <input
                  type="checkbox"
                  checked={leads.length > 0 && selectedIds.size === leads.length}
                  onChange={toggleAll}
                  className="rounded"
                />
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                Name
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                Phone
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                Email
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                Status
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                Agent
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                Source
              </th>
            </tr>
          </thead>
          <tbody>
            {leads.map((lead) => (
              <tr
                key={lead.id}
                className="border-b border-slate-100 hover:bg-slate-50 cursor-pointer"
                onClick={() => setEditLead(lead)}
              >
                <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                  <input
                    type="checkbox"
                    checked={selectedIds.has(lead.id)}
                    onChange={() => toggleSelect(lead.id)}
                    className="rounded"
                  />
                </td>
                <td className="px-4 py-3 text-sm font-medium text-slate-900">
                  {lead.fullName}
                </td>
                <td className="px-4 py-3 text-sm text-slate-600">{lead.phone}</td>
                <td className="px-4 py-3 text-sm text-slate-600">
                  {lead.email || "—"}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                      statusStyles[lead.status] || "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {lead.status.replace("_", " ")}
                  </span>
                </td>
                <td className="px-4 py-3 text-sm text-slate-600">
                  {agents.find((a) => a.id === lead.assignedAgentId)?.fullName || "—"}
                </td>
                <td className="px-4 py-3 text-sm text-slate-600">{lead.source}</td>
              </tr>
            ))}
            {leads.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="px-4 py-8 text-center text-sm text-muted"
                >
                  {campaignId
                    ? "No leads found. Import a CSV or add leads manually."
                    : "Select a campaign to view leads."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Lead Modal */}
      <LeadFormModal
        open={showAdd || !!editLead}
        lead={editLead}
        campaignId={campaignId}
        onClose={() => {
          setShowAdd(false);
          setEditLead(null);
        }}
        onSaved={fetchLeads}
      />

      {/* CSV Import Modal */}
      <ImportModal
        open={showImport}
        campaignId={campaignId}
        onClose={() => setShowImport(false)}
        onImported={fetchLeads}
      />

      {/* Assign Modal */}
      <Modal
        open={showAssign}
        onClose={() => setShowAssign(false)}
        title={`Assign ${selectedIds.size} leads`}
      >
        <p className="text-sm text-muted mb-4">Select an agent to assign the selected leads to:</p>
        <div className="space-y-2">
          {agents
            .filter((a) => a.role === "agent")
            .map((agent) => (
              <button
                key={agent.id}
                onClick={() => handleBulkAssign(agent.id)}
                className="w-full text-left px-4 py-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-sm font-medium"
              >
                {agent.fullName}
              </button>
            ))}
        </div>
      </Modal>
    </div>
  );
}

// ── Lead Form Modal ──────────────────────────────────────────────────

function LeadFormModal({
  open,
  lead,
  campaignId,
  onClose,
  onSaved,
}: {
  open: boolean;
  lead: Lead | null;
  campaignId: number | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    email: "",
    address: "",
    notes: "",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (lead) {
      setForm({
        fullName: lead.fullName,
        phone: lead.phone,
        email: lead.email || "",
        address: lead.address || "",
        notes: lead.notes || "",
      });
    } else {
      setForm({ fullName: "", phone: "", email: "", address: "", notes: "" });
    }
  }, [lead, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName || !form.phone) return;
    setSaving(true);
    try {
      if (lead) {
        await api.put(`/leads/${lead.id}`, form);
      } else {
        await api.post("/leads", { ...form, campaignId });
      }
      onSaved();
      onClose();
    } catch {
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={lead ? "Edit Lead" : "Add Lead"}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Full Name *
          </label>
          <input
            type="text"
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Phone *
          </label>
          <input
            type="tel"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Email
          </label>
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Address
          </label>
          <input
            type="text"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Notes
          </label>
          <textarea
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            rows={3}
            className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary resize-vertical"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 bg-slate-100 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-200"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50"
          >
            {saving ? "Saving..." : lead ? "Update" : "Add Lead"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ── CSV Import Modal ─────────────────────────────────────────────────

function ImportModal({
  open,
  campaignId,
  onClose,
  onImported,
}: {
  open: boolean;
  campaignId: number | null;
  onClose: () => void;
  onImported: () => void;
}) {
  const [csvText, setCsvText] = useState("");
  const [parsed, setParsed] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const headers =
    parsed.length > 0 ? Object.keys(parsed[0]) : [];

  const targetFields = [
    { key: "fullName", label: "Full Name" },
    { key: "phone", label: "Phone" },
    { key: "email", label: "Email" },
    { key: "address", label: "Address" },
  ];

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = reader.result as string;
      setCsvText(text);
      parseCSV(text);
    };
    reader.readAsText(file);
  };

  const parseCSV = (text: string) => {
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) return;

    const headerRow = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
    const rows = lines.slice(1).map((line) => {
      // Simple CSV parse (handles basic quoting)
      const cells: string[] = [];
      let current = "";
      let inQuotes = false;
      for (const char of line) {
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === "," && !inQuotes) {
          cells.push(current.trim());
          current = "";
        } else {
          current += char;
        }
      }
      cells.push(current.trim());

      const obj: Record<string, string> = {};
      headerRow.forEach((h, i) => (obj[h] = cells[i] || ""));
      return obj;
    });

    setParsed(rows);

    // Auto-map columns by name matching
    const autoMap: Record<string, string> = {};
    for (const header of headerRow) {
      const lower = header.toLowerCase();
      if (lower.includes("name") || lower === "full_name" || lower === "fullname")
        autoMap["fullName"] = header;
      else if (lower.includes("phone") || lower === "tel" || lower === "number")
        autoMap["phone"] = header;
      else if (lower.includes("email") || lower === "mail")
        autoMap["email"] = header;
      else if (lower.includes("address") || lower.includes("addr"))
        autoMap["address"] = header;
    }
    setMapping(autoMap);
  };

  const handleImport = async () => {
    if (!campaignId || parsed.length === 0 || !mapping["phone"]) return;
    setImporting(true);
    try {
      const rows = parsed.map((row) => ({
        fullName: mapping["fullName"] ? row[mapping["fullName"]] : "Unknown",
        phone: row[mapping["phone"]],
        email: mapping["email"] ? row[mapping["email"]] : "",
        address: mapping["address"] ? row[mapping["address"]] : "",
      }));

      const res = await api.post<{ imported: number }>("/leads/import", {
        campaignId,
        rows,
      });
      setResult(`Successfully imported ${res.imported} leads`);
      onImported();
    } catch (err: any) {
      setResult(`Error: ${err.message}`);
    } finally {
      setImporting(false);
    }
  };

  const handleClose = () => {
    setCsvText("");
    setParsed([]);
    setMapping({});
    setResult(null);
    onClose();
  };

  return (
    <Modal open={open} onClose={handleClose} title="Import Leads from CSV" wide>
      {result ? (
        <div className="text-center py-8">
          <p className="text-lg font-medium text-slate-900 mb-4">{result}</p>
          <button
            onClick={handleClose}
            className="px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark"
          >
            Done
          </button>
        </div>
      ) : parsed.length === 0 ? (
        <div>
          <p className="text-sm text-muted mb-4">
            Upload a CSV file with lead data. The first row should be column headers.
          </p>
          <label className="flex flex-col items-center justify-center w-full h-40 border-2 border-dashed border-slate-300 rounded-xl cursor-pointer hover:border-primary hover:bg-slate-50 transition-colors">
            <Upload size={32} className="text-slate-400 mb-2" />
            <span className="text-sm font-medium text-slate-600">
              Click to upload CSV
            </span>
            <span className="text-xs text-muted mt-1">or drag and drop</span>
            <input
              type="file"
              accept=".csv"
              onChange={handleFile}
              className="hidden"
            />
          </label>
        </div>
      ) : (
        <div>
          {/* Column mapping */}
          <div className="mb-4">
            <h4 className="text-sm font-medium text-slate-700 mb-3">
              Map CSV columns to lead fields
            </h4>
            <div className="grid grid-cols-2 gap-3">
              {targetFields.map((field) => (
                <div key={field.key}>
                  <label className="block text-xs font-medium text-muted mb-1">
                    {field.label} {field.key === "phone" && "*"}
                  </label>
                  <select
                    value={mapping[field.key] || ""}
                    onChange={(e) =>
                      setMapping({ ...mapping, [field.key]: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    <option value="">— Skip —</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          {/* Preview */}
          <div className="mb-4">
            <h4 className="text-sm font-medium text-slate-700 mb-2">
              Preview ({parsed.length} rows)
            </h4>
            <div className="border border-slate-200 rounded-lg overflow-auto max-h-48">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50">
                    {headers.map((h) => (
                      <th
                        key={h}
                        className="text-left px-3 py-2 font-semibold text-muted"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {parsed.slice(0, 5).map((row, i) => (
                    <tr key={i} className="border-t border-slate-100">
                      {headers.map((h) => (
                        <td key={h} className="px-3 py-1.5 text-slate-600">
                          {row[h]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {parsed.length > 5 && (
              <p className="text-xs text-muted mt-1">
                ...and {parsed.length - 5} more rows
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button
              onClick={handleClose}
              className="px-4 py-2.5 bg-slate-100 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              onClick={handleImport}
              disabled={!mapping["phone"] || importing}
              className="px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50"
            >
              {importing
                ? "Importing..."
                : `Import ${parsed.length} Leads`}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
