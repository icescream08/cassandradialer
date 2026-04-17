import { useEffect, useState, useRef } from "react";
import {
  Phone,
  PhoneOff,
  Mic,
  MicOff,
  Pause,
  Play,
  SkipForward,
  AlertCircle,
} from "lucide-react";
import { api } from "../lib/api";
import { getSocket } from "../lib/socket";
import { useToast } from "../stores/toast";
import CampaignSelect from "../components/CampaignSelect";

interface Lead {
  id: number;
  campaignId: number;
  fullName: string;
  phone: string;
  email: string | null;
  address: string | null;
  status: string;
  notes: string | null;
}

interface CallRecord {
  id: number;
  leadId: number;
  status: string;
}

type CallState = "idle" | "ringing" | "connected" | "ended";
type ScriptSection = "opening" | "qualification" | "offer" | "objections" | "closing";

const DISPOSITIONS = [
  { key: "sold", label: "Sold", color: "bg-green-500 text-white" },
  { key: "contacted", label: "Contacted", color: "bg-blue-500 text-white" },
  { key: "no_answer", label: "No Answer", color: "bg-yellow-500 text-white" },
  { key: "callback", label: "Callback", color: "bg-orange-500 text-white" },
  { key: "not_interested", label: "Not Interested", color: "bg-red-500 text-white" },
];

export default function Dialer() {
  const toast = useToast((s) => s.show);
  const [campaignId, setCampaignId] = useState<number | null>(null);
  const [queue, setQueue] = useState<Lead[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [script, setScript] = useState<any>(null);
  const [activeSection, setActiveSection] = useState<ScriptSection>("opening");

  // Call state
  const [callState, setCallState] = useState<CallState>("idle");
  const [activeCall, setActiveCall] = useState<CallRecord | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Disposition state
  const [selectedDisposition, setSelectedDisposition] = useState<string | null>(null);
  const [dispositionNotes, setDispositionNotes] = useState("");
  const [callbackDate, setCallbackDate] = useState("");
  const [callbackTime, setCallbackTime] = useState("");
  const [callbackReason, setCallbackReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const currentLead = queue[currentIndex] || null;

  // Load queue + script when campaign changes
  useEffect(() => {
    if (!campaignId) return;
    api
      .get<{ leads: Lead[] }>(
        `/leads?campaign_id=${campaignId}&status=new&limit=100`
      )
      .then((res) => {
        setQueue(res.leads);
        setCurrentIndex(0);
      })
      .catch(() => {});

    api
      .get<{ script: { sections: any } | null }>(
        `/scripts?campaign_id=${campaignId}`
      )
      .then((res) => setScript(res.script?.sections || null))
      .catch(() => setScript(null));
  }, [campaignId]);

  // Timer
  useEffect(() => {
    if (callState === "connected") {
      timerRef.current = setInterval(() => {
        setElapsed((e) => e + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
      if (callState === "idle") setElapsed(0);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [callState]);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
  };

  // Replace script variables
  const interpolate = (text: string) => {
    if (!text) return "";
    return text
      .replace(/\{lead_name\}/g, currentLead?.fullName || "there")
      .replace(/\{agent_name\}/g, "Agent")
      .replace(/\{company\}/g, "Our Company");
  };

  // ── Call Actions ─────────────────────────────────────────────────

  const startCall = async () => {
    if (!currentLead || !campaignId) return;
    setCallState("ringing");
    setActiveSection("opening");

    try {
      const res = await api.post<{ call: CallRecord }>("/calls", {
        campaignId,
        leadId: currentLead.id,
      });
      setActiveCall(res.call);
      getSocket()?.emit("agent:status", "on_call");

      // Simulate ring time (1-3 seconds), then connect
      setTimeout(() => {
        setCallState("connected");
      }, 1500 + Math.random() * 1500);
    } catch {
      setCallState("idle");
      toast("Failed to start call", "error");
    }
  };

  const endCall = async () => {
    if (!activeCall) return;
    setCallState("ended");

    try {
      await api.put(`/calls/${activeCall.id}/end`, {});
      getSocket()?.emit("agent:status", "available");
    } catch {}
  };

  const skipLead = () => {
    if (currentIndex < queue.length - 1) {
      setCurrentIndex((i) => i + 1);
      resetCallState();
    }
  };

  const resetCallState = () => {
    setCallState("idle");
    setActiveCall(null);
    setElapsed(0);
    setMuted(false);
    setPaused(false);
    setSelectedDisposition(null);
    setDispositionNotes("");
    setCallbackDate("");
    setCallbackTime("");
    setCallbackReason("");
    setActiveSection("opening");
  };

  const submitDisposition = async () => {
    if (!selectedDisposition || !activeCall || !currentLead) return;
    setSubmitting(true);

    try {
      const payload: any = {
        callId: activeCall.id,
        leadId: currentLead.id,
        outcome: selectedDisposition,
        notes: dispositionNotes || null,
      };

      if (selectedDisposition === "callback" && callbackDate) {
        payload.callbackDate = `${callbackDate}T${callbackTime || "09:00"}:00`;
        payload.callbackReason = callbackReason || null;
      }

      await api.post("/dispositions", payload);
      toast(
        selectedDisposition === "sold"
          ? "🎉 Sale recorded!"
          : `Marked as ${selectedDisposition.replace("_", " ")}`,
        "success"
      );

      // Advance to next lead
      if (currentIndex < queue.length - 1) {
        setCurrentIndex((i) => i + 1);
      } else {
        toast("End of queue — all leads processed", "info");
      }
      resetCallState();
    } catch (e: any) {
      toast(e.message || "Failed to save disposition", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // ── Render ───────────────────────────────────────────────────────

  const sectionKeys: ScriptSection[] = [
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
          <h2 className="text-xl font-bold text-slate-900">Dialer</h2>
          <p className="text-sm text-muted mt-1">
            {queue.length > 0
              ? `Lead ${currentIndex + 1} of ${queue.length}`
              : "Select a campaign to start dialing"}
          </p>
        </div>
        <CampaignSelect value={campaignId} onChange={setCampaignId} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.2fr_1fr] gap-4">
        {/* ── Left: Lead Info ────────────────────────────────────── */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="font-semibold text-slate-900 mb-4">Lead Info</h3>
          {currentLead ? (
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted">Name</span>
                <span className="font-medium">{currentLead.fullName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Phone</span>
                <span className="font-medium">{currentLead.phone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Email</span>
                <span className="font-medium">
                  {currentLead.email || "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Address</span>
                <span className="font-medium text-right max-w-[180px]">
                  {currentLead.address || "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Status</span>
                <span className="font-medium capitalize">
                  {currentLead.status.replace("_", " ")}
                </span>
              </div>

              {currentLead.notes && (
                <div className="mt-4 pt-3 border-t border-slate-100">
                  <h4 className="text-xs font-semibold text-muted mb-1">Notes</h4>
                  <p className="text-sm text-slate-600">{currentLead.notes}</p>
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted">
              {campaignId
                ? "No leads in queue. Import leads for this campaign."
                : "Select a campaign to begin."}
            </p>
          )}

          {/* Next lead preview */}
          {queue[currentIndex + 1] && (
            <div className="mt-4 pt-3 border-t border-slate-100">
              <p className="text-xs text-muted mb-1">Next up</p>
              <p className="text-sm font-medium">
                {queue[currentIndex + 1].fullName}
              </p>
              <p className="text-xs text-muted">
                {queue[currentIndex + 1].phone}
              </p>
            </div>
          )}
        </div>

        {/* ── Center: Call Controls ──────────────────────────────── */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="font-semibold text-slate-900 mb-4 text-center">
            Call Controls
          </h3>

          {/* Timer */}
          <div className="text-center mb-4">
            <div
              className={`text-5xl font-mono font-bold ${
                callState === "connected"
                  ? "text-green-600"
                  : callState === "ringing"
                  ? "text-amber-500 animate-pulse"
                  : "text-slate-300"
              }`}
            >
              {formatTime(elapsed)}
            </div>
            <p className="text-sm text-muted mt-1">
              {callState === "idle" && "Ready"}
              {callState === "ringing" && "Ringing..."}
              {callState === "connected" && (muted ? "Muted" : "Connected")}
              {callState === "ended" && "Call ended — select disposition"}
            </p>
          </div>

          {/* Call buttons */}
          <div className="flex items-center justify-center gap-4 mb-4">
            {callState === "idle" && (
              <>
                <button
                  onClick={startCall}
                  disabled={!currentLead}
                  className="w-16 h-16 rounded-full bg-green-500 text-white flex items-center justify-center hover:bg-green-600 transition-colors disabled:opacity-30 disabled:cursor-not-allowed shadow-lg"
                >
                  <Phone size={28} />
                </button>
                <button
                  onClick={skipLead}
                  disabled={!currentLead || currentIndex >= queue.length - 1}
                  className="w-12 h-12 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center hover:bg-slate-300 transition-colors disabled:opacity-30"
                  title="Skip lead"
                >
                  <SkipForward size={20} />
                </button>
              </>
            )}
            {(callState === "ringing" || callState === "connected") && (
              <>
                <button
                  onClick={() => setMuted(!muted)}
                  className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
                    muted
                      ? "bg-red-100 text-red-600"
                      : "bg-slate-200 text-slate-600 hover:bg-slate-300"
                  }`}
                >
                  {muted ? <MicOff size={20} /> : <Mic size={20} />}
                </button>
                <button
                  onClick={endCall}
                  className="w-16 h-16 rounded-full bg-red-500 text-white flex items-center justify-center hover:bg-red-600 transition-colors shadow-lg"
                >
                  <PhoneOff size={28} />
                </button>
                <button
                  onClick={() => setPaused(!paused)}
                  className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
                    paused
                      ? "bg-amber-100 text-amber-600"
                      : "bg-slate-200 text-slate-600 hover:bg-slate-300"
                  }`}
                >
                  {paused ? <Play size={20} /> : <Pause size={20} />}
                </button>
              </>
            )}
          </div>

          {/* ── Disposition Form ──────────────────────────────────── */}
          {callState === "ended" && (
            <div className="border-t border-slate-200 pt-4 mt-2">
              <div className="flex items-center gap-2 mb-3">
                <AlertCircle size={16} className="text-amber-500" />
                <h4 className="text-sm font-semibold text-slate-900">
                  Select Disposition (required)
                </h4>
              </div>

              <div className="flex flex-wrap gap-2 mb-3">
                {DISPOSITIONS.map((d) => (
                  <button
                    key={d.key}
                    onClick={() => setSelectedDisposition(d.key)}
                    className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                      selectedDisposition === d.key
                        ? d.color + " shadow-md scale-105"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>

              <textarea
                value={dispositionNotes}
                onChange={(e) => setDispositionNotes(e.target.value)}
                placeholder="Notes about this call..."
                rows={2}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-primary resize-none"
              />

              {/* Callback scheduling */}
              {selectedDisposition === "callback" && (
                <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 mb-3">
                  <h5 className="text-xs font-semibold text-orange-800 mb-2">
                    Schedule Callback
                  </h5>
                  <div className="grid grid-cols-2 gap-2 mb-2">
                    <input
                      type="date"
                      value={callbackDate}
                      onChange={(e) => setCallbackDate(e.target.value)}
                      className="px-3 py-2 border border-orange-300 rounded-lg text-sm"
                      min={new Date().toISOString().split("T")[0]}
                    />
                    <input
                      type="time"
                      value={callbackTime}
                      onChange={(e) => setCallbackTime(e.target.value)}
                      className="px-3 py-2 border border-orange-300 rounded-lg text-sm"
                    />
                  </div>
                  <input
                    type="text"
                    value={callbackReason}
                    onChange={(e) => setCallbackReason(e.target.value)}
                    placeholder="Reason for callback..."
                    className="w-full px-3 py-2 border border-orange-300 rounded-lg text-sm"
                  />
                </div>
              )}

              <button
                onClick={submitDisposition}
                disabled={
                  !selectedDisposition ||
                  submitting ||
                  (selectedDisposition === "callback" && !callbackDate)
                }
                className="w-full py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50 transition-colors"
              >
                {submitting
                  ? "Saving..."
                  : `Submit & Next Lead`}
              </button>
            </div>
          )}
        </div>

        {/* ── Right: Script ──────────────────────────────────────── */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="font-semibold text-slate-900 mb-3">Script</h3>

          {/* Section tabs */}
          <div className="flex flex-wrap gap-1 mb-4">
            {sectionKeys.map((key) => (
              <button
                key={key}
                onClick={() => setActiveSection(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors capitalize ${
                  activeSection === key
                    ? "bg-primary text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {key}
              </button>
            ))}
          </div>

          {/* Script content */}
          {script ? (
            <div className="text-sm leading-relaxed text-slate-700">
              {activeSection === "objections" ? (
                <div className="space-y-3">
                  {(script.objections || []).map(
                    (obj: any, i: number) => (
                      <div
                        key={i}
                        className="bg-slate-50 rounded-lg p-3"
                      >
                        <p className="font-semibold text-red-600 text-xs mb-1">
                          "{obj.objection}"
                        </p>
                        <p className="text-slate-700">
                          {interpolate(obj.response)}
                        </p>
                      </div>
                    )
                  )}
                </div>
              ) : (
                <p className="bg-slate-50 rounded-lg p-4">
                  {interpolate(script[activeSection] || "")}
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted">
              Select a campaign with an active script to see it here.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
