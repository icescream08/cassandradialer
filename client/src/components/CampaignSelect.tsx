import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { api } from "../lib/api";

interface Campaign {
  id: number;
  name: string;
  status: string;
  dialerMode: string;
}

interface Props {
  value: number | null;
  onChange: (id: number) => void;
}

export default function CampaignSelect({ value, onChange }: Props) {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");

  useEffect(() => {
    api
      .get<{ campaigns: Campaign[] }>("/campaigns")
      .then((res) => {
        setCampaigns(res.campaigns);
        // Auto-select first campaign if none selected
        if (!value && res.campaigns.length > 0) {
          onChange(res.campaigns[0].id);
        }
      })
      .catch(() => {});
  }, []);

  const handleCreate = async () => {
    if (!newName.trim()) return;
    try {
      const res = await api.post<{ campaign: Campaign }>("/campaigns", {
        name: newName.trim(),
      });
      setCampaigns((prev) => [res.campaign, ...prev]);
      onChange(res.campaign.id);
      setNewName("");
      setShowCreate(false);
    } catch {}
  };

  return (
    <div className="flex items-center gap-2">
      <select
        value={value || ""}
        onChange={(e) => onChange(parseInt(e.target.value))}
        className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary"
      >
        <option value="" disabled>
          Select campaign
        </option>
        {campaigns.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      {showCreate ? (
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            placeholder="Campaign name"
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            autoFocus
          />
          <button
            onClick={handleCreate}
            className="px-3 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark"
          >
            Create
          </button>
          <button
            onClick={() => setShowCreate(false)}
            className="px-3 py-2 bg-slate-100 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-200"
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-1 px-3 py-2 bg-slate-100 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-200"
        >
          <Plus size={14} /> New
        </button>
      )}
    </div>
  );
}
