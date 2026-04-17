import { useEffect, useState } from "react";
import { Save, Building2, Phone, Clock } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../stores/auth";
import { useToast } from "../stores/toast";

interface Settings {
  companyName: string;
  logoUrl: string | null;
  twilioAccountSid: string;
  twilioAuthToken: string;
  twilioPhoneNumber: string;
  ringTimeoutSeconds: number;
  autoAdvanceDelaySeconds: number;
  maxRetriesPerLead: number;
}

const DEFAULT: Settings = {
  companyName: "",
  logoUrl: null,
  twilioAccountSid: "",
  twilioAuthToken: "",
  twilioPhoneNumber: "",
  ringTimeoutSeconds: 30,
  autoAdvanceDelaySeconds: 3,
  maxRetriesPerLead: 3,
};

export default function SettingsPage() {
  const user = useAuth((s) => s.user);
  const toast = useToast((s) => s.show);
  const [settings, setSettings] = useState<Settings>(DEFAULT);
  const [saving, setSaving] = useState(false);

  const canEdit = user?.role === "admin";

  useEffect(() => {
    api
      .get<{ settings: Settings }>("/settings")
      .then((res) => setSettings({ ...DEFAULT, ...res.settings }))
      .catch(() => {});
  }, []);

  const handleSave = async () => {
    if (!canEdit) return;
    setSaving(true);
    try {
      await api.put("/settings", settings);
      toast("Settings saved", "success");
    } catch (e: any) {
      toast(e.message || "Save failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const update = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Settings</h2>
          <p className="text-sm text-muted mt-1">
            Configure company info, telephony, and dialer behavior
          </p>
        </div>
        {canEdit && (
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50"
          >
            <Save size={16} />
            {saving ? "Saving..." : "Save Settings"}
          </button>
        )}
      </div>

      {!canEdit && (
        <div className="mb-4 px-4 py-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
          Only admins can modify settings. You can view current configuration.
        </div>
      )}

      <div className="space-y-4 max-w-3xl">
        {/* Company Info */}
        <Section icon={Building2} title="Company">
          <Field label="Company Name">
            <input
              type="text"
              value={settings.companyName}
              onChange={(e) => update("companyName", e.target.value)}
              disabled={!canEdit}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:bg-slate-50"
              placeholder="Your company name"
            />
          </Field>
        </Section>

        {/* Twilio */}
        <Section icon={Phone} title="Twilio (Telephony)">
          <p className="text-xs text-muted mb-3">
            Configure Twilio credentials to enable real phone calls. Leave blank to
            keep using mock telephony.
          </p>
          <Field label="Account SID">
            <input
              type="text"
              value={settings.twilioAccountSid}
              onChange={(e) => update("twilioAccountSid", e.target.value)}
              disabled={!canEdit}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary disabled:bg-slate-50"
              placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
            />
          </Field>
          <Field label="Auth Token">
            <input
              type="password"
              value={settings.twilioAuthToken}
              onChange={(e) => update("twilioAuthToken", e.target.value)}
              disabled={!canEdit}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary disabled:bg-slate-50"
              placeholder="••••••••••••••••••••••••••••••••"
            />
          </Field>
          <Field label="Phone Number (outbound)">
            <input
              type="text"
              value={settings.twilioPhoneNumber}
              onChange={(e) => update("twilioPhoneNumber", e.target.value)}
              disabled={!canEdit}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary disabled:bg-slate-50"
              placeholder="+15551234567"
            />
          </Field>
        </Section>

        {/* Dialer config */}
        <Section icon={Clock} title="Dialer Behavior">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Ring Timeout (s)">
              <input
                type="number"
                value={settings.ringTimeoutSeconds}
                onChange={(e) =>
                  update("ringTimeoutSeconds", parseInt(e.target.value) || 30)
                }
                disabled={!canEdit}
                className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:bg-slate-50"
                min={5}
                max={120}
              />
            </Field>
            <Field label="Auto-Advance Delay (s)">
              <input
                type="number"
                value={settings.autoAdvanceDelaySeconds}
                onChange={(e) =>
                  update("autoAdvanceDelaySeconds", parseInt(e.target.value) || 3)
                }
                disabled={!canEdit}
                className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:bg-slate-50"
                min={0}
                max={30}
              />
            </Field>
            <Field label="Max Retries per Lead">
              <input
                type="number"
                value={settings.maxRetriesPerLead}
                onChange={(e) =>
                  update("maxRetriesPerLead", parseInt(e.target.value) || 3)
                }
                disabled={!canEdit}
                className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:bg-slate-50"
                min={1}
                max={10}
              />
            </Field>
          </div>
        </Section>
      </div>
    </div>
  );
}

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: any;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-200">
        <div className="w-9 h-9 rounded-lg bg-primary-light text-primary flex items-center justify-center">
          <Icon size={18} />
        </div>
        <h3 className="font-semibold text-slate-900">{title}</h3>
      </div>
      <div className="p-5 space-y-3">{children}</div>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1.5">
        {label}
      </label>
      {children}
    </div>
  );
}
