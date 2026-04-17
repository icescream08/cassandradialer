import { useEffect, useState } from "react";
import { Plus, Webhook, Copy, Trash2, Check, CircleDot } from "lucide-react";
import { api } from "../lib/api";
import { useToast } from "../stores/toast";
import Modal from "../components/ui/Modal";
import CampaignSelect from "../components/CampaignSelect";

interface Integration {
  id: number;
  type: string;
  name: string;
  config: { campaignId?: number; [k: string]: any };
  isActive: boolean;
  lastSyncAt: string | null;
  createdAt: string;
}

export default function Integrations() {
  const toast = useToast((s) => s.show);
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const fetchIntegrations = () => {
    api
      .get<{ integrations: Integration[] }>("/integrations")
      .then((res) => setIntegrations(res.integrations))
      .catch(() => {});
  };

  useEffect(() => {
    fetchIntegrations();
  }, []);

  const getWebhookUrl = (id: number) =>
    `${window.location.origin}/api/webhooks/leads/${id}`;

  const copyWebhookUrl = async (id: number) => {
    try {
      await navigator.clipboard.writeText(getWebhookUrl(id));
      setCopiedId(id);
      toast("Webhook URL copied", "success");
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast("Failed to copy", "error");
    }
  };

  const toggleActive = async (integration: Integration) => {
    await api.put(`/integrations/${integration.id}`, {
      isActive: !integration.isActive,
    });
    toast(integration.isActive ? "Deactivated" : "Activated", "success");
    fetchIntegrations();
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this integration? Future webhooks will fail.")) return;
    await api.delete(`/integrations/${id}`);
    toast("Integration deleted", "success");
    fetchIntegrations();
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Integrations</h2>
          <p className="text-sm text-muted mt-1">
            Connect external sources to automatically feed leads into Cassandra
          </p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark"
        >
          <Plus size={16} /> New Webhook
        </button>
      </div>

      {/* Info card */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-4 text-sm text-blue-900">
        <div className="flex items-start gap-2">
          <Webhook size={16} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-medium mb-1">How webhooks work</p>
            <p className="text-blue-800 text-xs leading-relaxed">
              Send a POST request to your webhook URL with JSON body containing{" "}
              <code className="bg-white px-1 rounded">phone</code> (required),{" "}
              <code className="bg-white px-1 rounded">fullName</code>,{" "}
              <code className="bg-white px-1 rounded">email</code>, and{" "}
              <code className="bg-white px-1 rounded">address</code>. The lead will
              be added to the configured campaign automatically.
            </p>
          </div>
        </div>
      </div>

      {/* List */}
      <div className="space-y-3">
        {integrations.map((intg) => (
          <div
            key={intg.id}
            className="bg-white rounded-xl border border-slate-200 p-5"
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                    intg.isActive
                      ? "bg-primary-light text-primary"
                      : "bg-slate-100 text-slate-400"
                  }`}
                >
                  <Webhook size={18} />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900">{intg.name}</h3>
                  <div className="flex items-center gap-2 mt-1">
                    <CircleDot
                      size={10}
                      className={
                        intg.isActive ? "text-green-500" : "text-slate-300"
                      }
                    />
                    <span className="text-xs text-muted">
                      {intg.isActive ? "Active" : "Inactive"} · Campaign #
                      {intg.config.campaignId}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => toggleActive(intg)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 rounded-lg hover:bg-slate-100"
                >
                  {intg.isActive ? "Deactivate" : "Activate"}
                </button>
                <button
                  onClick={() => handleDelete(intg.id)}
                  className="p-1.5 rounded-lg hover:bg-red-50 text-red-500"
                  title="Delete"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>

            <div className="bg-slate-50 rounded-lg p-3 flex items-center gap-2 border border-slate-200">
              <code className="text-xs font-mono text-slate-700 flex-1 truncate">
                {getWebhookUrl(intg.id)}
              </code>
              <button
                onClick={() => copyWebhookUrl(intg.id)}
                className="p-1.5 rounded hover:bg-white text-slate-500"
              >
                {copiedId === intg.id ? <Check size={14} /> : <Copy size={14} />}
              </button>
            </div>

            {intg.lastSyncAt && (
              <p className="text-xs text-muted mt-2">
                Last lead received: {new Date(intg.lastSyncAt).toLocaleString()}
              </p>
            )}
          </div>
        ))}

        {integrations.length === 0 && (
          <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
            <Webhook size={40} className="mx-auto text-slate-300 mb-3" />
            <h3 className="font-semibold text-slate-900 mb-1">
              No integrations yet
            </h3>
            <p className="text-sm text-muted mb-4">
              Create a webhook to receive leads from external systems
            </p>
            <button
              onClick={() => setShowAdd(true)}
              className="px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark"
            >
              Create First Webhook
            </button>
          </div>
        )}
      </div>

      <AddWebhookModal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        onCreated={fetchIntegrations}
      />
    </div>
  );
}

function AddWebhookModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const toast = useToast((s) => s.show);
  const [name, setName] = useState("");
  const [campaignId, setCampaignId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !campaignId) return;
    setSaving(true);
    try {
      await api.post("/integrations", {
        type: "webhook",
        name,
        config: { campaignId },
      });
      toast("Webhook created", "success");
      setName("");
      onCreated();
      onClose();
    } catch (e: any) {
      toast(e.message || "Failed", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Create Webhook">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Facebook Lead Ads, TypeForm, Zapier"
            className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Target Campaign
          </label>
          <p className="text-xs text-muted mb-2">
            Incoming leads will be added to this campaign
          </p>
          <CampaignSelect value={campaignId} onChange={setCampaignId} />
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
            disabled={saving || !campaignId}
            className="px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50"
          >
            {saving ? "Creating..." : "Create Webhook"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
