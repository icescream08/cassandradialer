import { useEffect, useState } from "react";
import { Save, Plus, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import CampaignSelect from "../components/CampaignSelect";

interface Objection {
  objection: string;
  response: string;
}

interface ScriptSections {
  opening: string;
  qualification: string;
  offer: string;
  objections: Objection[];
  closing: string;
}

interface Script {
  id: number;
  campaignId: number;
  title: string;
  sections: ScriptSections;
}

const DEFAULT_SECTIONS: ScriptSections = {
  opening: "",
  qualification: "",
  offer: "",
  objections: [],
  closing: "",
};

const SECTION_LABELS: Record<string, string> = {
  opening: "Opening",
  qualification: "Qualification",
  offer: "Offer",
  objections: "Objections",
  closing: "Closing",
};

const SECTION_HELPERS: Record<string, string> = {
  opening: "First line an agent says. Use {lead_name}, {agent_name}, {company}.",
  qualification: "Questions to discover lead's needs and fit.",
  offer: "Pitch the product/service. Describe value and CTA.",
  objections: "Common objections and suggested responses.",
  closing: "Ask for the sale and confirm next steps.",
};

export default function Scripts() {
  const [campaignId, setCampaignId] = useState<number | null>(null);
  const [script, setScript] = useState<Script | null>(null);
  const [title, setTitle] = useState("Default Sales Script");
  const [sections, setSections] = useState<ScriptSections>(DEFAULT_SECTIONS);
  const [activeSection, setActiveSection] = useState<keyof ScriptSections>("opening");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!campaignId) return;
    api
      .get<{ script: Script | null }>(`/scripts?campaign_id=${campaignId}`)
      .then((res) => {
        if (res.script) {
          setScript(res.script);
          setTitle(res.script.title);
          setSections({
            opening: res.script.sections.opening || "",
            qualification: res.script.sections.qualification || "",
            offer: res.script.sections.offer || "",
            objections: res.script.sections.objections || [],
            closing: res.script.sections.closing || "",
          });
        } else {
          setScript(null);
          setTitle("Default Sales Script");
          setSections(DEFAULT_SECTIONS);
        }
      })
      .catch(() => {});
  }, [campaignId]);

  const handleSave = async () => {
    if (!campaignId) return;
    setSaving(true);
    setSaved(false);
    try {
      const res = await api.post<{ script: Script }>("/scripts", {
        campaignId,
        title,
        sections,
      });
      setScript(res.script);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch {
    } finally {
      setSaving(false);
    }
  };

  const updateSection = (key: keyof ScriptSections, value: any) => {
    setSections((prev) => ({ ...prev, [key]: value }));
  };

  const addObjection = () => {
    updateSection("objections", [
      ...sections.objections,
      { objection: "", response: "" },
    ]);
  };

  const updateObjection = (i: number, field: "objection" | "response", value: string) => {
    const next = [...sections.objections];
    next[i] = { ...next[i], [field]: value };
    updateSection("objections", next);
  };

  const removeObjection = (i: number) => {
    updateSection(
      "objections",
      sections.objections.filter((_, idx) => idx !== i)
    );
  };

  const sectionKeys: (keyof ScriptSections)[] = [
    "opening",
    "qualification",
    "offer",
    "objections",
    "closing",
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Scripts</h2>
          <p className="text-sm text-muted mt-1">
            Create and edit call scripts for your campaigns
          </p>
        </div>
        <div className="flex items-center gap-2">
          {saved && (
            <span className="text-sm text-green-600 font-medium">Saved!</span>
          )}
          <button
            onClick={handleSave}
            disabled={!campaignId || saving}
            className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50"
          >
            <Save size={16} />
            {saving ? "Saving..." : "Save Script"}
          </button>
        </div>
      </div>

      <div className="mb-4">
        <CampaignSelect value={campaignId} onChange={setCampaignId} />
      </div>

      {campaignId ? (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          {/* Title */}
          <div className="p-5 border-b border-slate-200">
            <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
              Script Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              placeholder="e.g. Default Sales Script"
            />
          </div>

          {/* Section tabs */}
          <div className="flex border-b border-slate-200 px-5 bg-slate-50 overflow-x-auto">
            {sectionKeys.map((key) => (
              <button
                key={key}
                onClick={() => setActiveSection(key)}
                className={`px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors ${
                  activeSection === key
                    ? "text-primary border-b-2 border-primary -mb-px"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {SECTION_LABELS[key]}
              </button>
            ))}
          </div>

          {/* Section content */}
          <div className="p-5">
            <p className="text-xs text-muted mb-3">
              {SECTION_HELPERS[activeSection]}
            </p>

            {activeSection === "objections" ? (
              <div className="space-y-3">
                {sections.objections.map((obj, i) => (
                  <div
                    key={i}
                    className="bg-slate-50 border border-slate-200 rounded-lg p-4"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-muted uppercase">
                        Objection {i + 1}
                      </span>
                      <button
                        onClick={() => removeObjection(i)}
                        className="p-1 rounded hover:bg-slate-200 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={obj.objection}
                      onChange={(e) =>
                        updateObjection(i, "objection", e.target.value)
                      }
                      placeholder='e.g. "Too expensive"'
                      className="w-full px-3 py-2 mb-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                    <textarea
                      value={obj.response}
                      onChange={(e) =>
                        updateObjection(i, "response", e.target.value)
                      }
                      placeholder="Your suggested response..."
                      rows={2}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                    />
                  </div>
                ))}
                <button
                  onClick={addObjection}
                  className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-200"
                >
                  <Plus size={16} />
                  Add Objection
                </button>
                {sections.objections.length === 0 && (
                  <p className="text-sm text-muted text-center py-4">
                    No objections yet. Add common customer pushbacks and how to respond.
                  </p>
                )}
              </div>
            ) : (
              <textarea
                value={sections[activeSection] as string}
                onChange={(e) => updateSection(activeSection, e.target.value)}
                rows={10}
                placeholder={`Enter your ${SECTION_LABELS[activeSection].toLowerCase()} script here...`}
                className="w-full px-4 py-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary resize-vertical font-mono leading-relaxed"
              />
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center">
          <p className="text-sm text-muted">Select a campaign to edit its script.</p>
        </div>
      )}
    </div>
  );
}
