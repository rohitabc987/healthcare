"use client";

import * as React from "react";
import Link from "next/link";
import {
  Check,
  CheckCheck,
  Clock,
  FlaskConical,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  UserCheck,
  XCircle,
} from "lucide-react";
import { Badge, DemoBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import {
  PILOT_FEATURES,
  WHATSAPP_TEMPLATES,
  type MessageDeliveryStatus,
} from "@/lib/constants";
import { cn, formatDateTime } from "@/lib/utils";

interface InboxMessage {
  id: string;
  wa_message_id: string | null;
  direction: "inbound" | "outbound";
  sender_type: string;
  message_type: string;
  template_name: string | null;
  body: string;
  delivery_status: MessageDeliveryStatus;
  failure_reason: string | null;
  is_demo: boolean;
  sent_at: string;
}

interface InboxConversation {
  id: string;
  whatsapp_phone: string;
  last_message_preview: string;
  last_message_at: string;
  unread_count: number;
  status: "open" | "resolved" | "pending_clinic_confirm";
  internal_notes: string | null;
  is_demo: boolean;
  within24hWindow: boolean;
  patient: {
    id: string;
    full_name: string;
    phone: string;
    age: number | null;
    gender: string | null;
    clinic_patient_code: string;
    onboarding_state: string;
    registered_via: string;
    consent_status: string;
  } | null;
  appointments: Array<{ id: string; appointment_date: string; start_time: string; status: string }>;
  followups: Array<{ id: string; followup_date: string; reason_summary: string; status: string }>;
  messages: InboxMessage[];
}

function StatusIcon({ status }: { status: MessageDeliveryStatus }) {
  if (status === "read") return <CheckCheck className="h-3.5 w-3.5 text-sky-300" />;
  if (status === "delivered") return <CheckCheck className="h-3.5 w-3.5 text-white/80" />;
  if (status === "sent") return <Check className="h-3.5 w-3.5 text-white/80" />;
  if (status === "failed") return <XCircle className="h-3.5 w-3.5 text-rose-300" />;
  return <Clock className="h-3 w-3 text-white/70" />;
}

export default function WhatsAppInboxPage() {
  const { showToast } = useToast();
  const [conversations, setConversations] = React.useState<InboxConversation[]>([]);
  const [clinicCode, setClinicCode] = React.useState<string>("");
  const [whatsappMode, setWhatsappMode] = React.useState<"demo" | "production">("demo");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [filter, setFilter] = React.useState("all");
  const [composerText, setComposerText] = React.useState("");
  const [selectedTemplate, setSelectedTemplate] = React.useState("");
  const [notesDraft, setNotesDraft] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [showSimulator, setShowSimulator] = React.useState(false);
  const [simForm, setSimForm] = React.useState({
    fromPhone: "919839556677",
    profileName: "Vikram Singh (Demo)",
    text: "",
    useClinicCode: true,
  });

  const loadConversations = React.useCallback(async () => {
    if (!PILOT_FEATURES.whatsappInbox) return;
    const params = new URLSearchParams();
    if (search.trim()) params.set("q", search.trim());
    if (filter !== "all") params.set("filter", filter);
    const res = await fetch(`/api/whatsapp/conversations?${params.toString()}`);
    const json = await res.json();
    if (!res.ok) return;
    setConversations(json.conversations || []);
    setClinicCode(json.clinic?.clinic_code || "");
    setWhatsappMode(json.whatsappMode || "demo");
    if (!selectedId && json.conversations?.length > 0) {
      setSelectedId(json.conversations[0].id);
    }
  }, [search, filter, selectedId]);

  React.useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Real-time SSE listener (disabled during pilot to keep backend costs minimal)
  React.useEffect(() => {
    if (!PILOT_FEATURES.whatsappInbox) return;
    const es = new EventSource("/api/realtime/inbox");
    es.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data);
        if (
          parsed.type === "message_created" ||
          parsed.type === "message_status_updated" ||
          parsed.type === "conversation_updated"
        ) {
          loadConversations();
        }
      } catch {
        // ignore keepalive
      }
    };
    return () => es.close();
  }, [loadConversations]);

  const active = conversations.find((c) => c.id === selectedId) || null;

  React.useEffect(() => {
    if (active) {
      setNotesDraft(active.internal_notes || "");
      if (active.unread_count > 0) {
        fetch(`/api/whatsapp/conversations/${active.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ markRead: true }),
        }).catch(() => {});
      }
    }
  }, [active?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!active || !composerText.trim()) return;
    setSending(true);
    try {
      const payload = selectedTemplate
        ? {
            conversationId: active.id,
            messageType: "template",
            templateName: selectedTemplate,
            body: composerText.trim(),
          }
        : {
            conversationId: active.id,
            messageType: "text",
            body: composerText.trim(),
          };
      const res = await fetch("/api/whatsapp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Failed to send message.", "error");
        return;
      }
      setComposerText("");
      setSelectedTemplate("");
      showToast(
        json.provider === "demo_simulator"
          ? "Sent in DEMO mode (simulated WhatsApp)."
          : "Message sent via Meta WhatsApp Cloud API.",
        "success"
      );
      loadConversations();
    } finally {
      setSending(false);
    }
  }

  async function handleSaveNotes() {
    if (!active) return;
    const res = await fetch(`/api/whatsapp/conversations/${active.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ internalNotes: notesDraft }),
    });
    if (res.ok) {
      showToast("Internal staff notes saved.", "success");
      loadConversations();
    }
  }

  async function handleSimulateInbound(e: React.FormEvent) {
    e.preventDefault();
    const messageBody =
      simForm.text.trim() || `Hello ${clinicCode} — I would like to book an appointment.`;
    const res = await fetch("/api/whatsapp/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "inbound",
        fromPhone: simForm.fromPhone,
        profileName: simForm.profileName,
        text: messageBody,
        useClinicCode: simForm.useClinicCode,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || "Simulation failed.", "error");
      return;
    }
    showToast(
      `DEMO inbound webhook ${json.result.status}. Inbox updated live.`,
      "success"
    );
    setSimForm({ ...simForm, text: "" });
    setShowSimulator(false);
    if (json.result.conversationId) setSelectedId(json.result.conversationId);
    loadConversations();
  }

  async function simulateDeliveryStatus(waMessageId: string | null, status: "delivered" | "read") {
    if (!waMessageId) return;
    const res = await fetch("/api/whatsapp/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "status", waMessageId, status }),
    });
    if (res.ok) {
      showToast(`DEMO status updated to ${status}.`, "info");
      loadConversations();
    }
  }

  function applyTemplate(templateName: string) {
    setSelectedTemplate(templateName);
    const tpl = WHATSAPP_TEMPLATES.find((t) => t.name === templateName);
    if (tpl && active?.patient) {
      setComposerText(
        tpl.bodyPreview
          .replace("{{1}}", active.patient.full_name)
          .replace("{{2}}", "Dr. Name")
          .replace("{{3}}", "our clinic")
          .replace("{{4}}", "upcoming date")
          .replace("{{5}}", "confirmed time")
          .replace("{{6}}", "https://your-domain.com/call/room-id")
      );
    }
  }

  if (!PILOT_FEATURES.whatsappInbox) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-slate-900">
          Live WhatsApp Inbox is paused for the pilot
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          To keep backend and realtime costs low during the initial clinic pilot, the live chat inbox is turned off. Automated WhatsApp welcome messages, follow-up reminders, bot menu replies, and appointment notifications continue working without it.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2.5">
          <Link href="/dashboard/appointments">
            <Button>View Appointment Requests</Button>
          </Link>
          <Link href="/dashboard/followups">
            <Button variant="outline">View Follow-ups</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">WhatsApp Inbox</h1>
            {whatsappMode === "demo" && <DemoBadge />}
          </div>
          <p className="text-xs text-slate-500">
            Real-time clinic conversation desk · Mode:{" "}
            <strong className="uppercase">{whatsappMode}</strong>
          </p>
        </div>

        <div className="flex items-center gap-2">
          {whatsappMode === "demo" && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowSimulator((v) => !v)}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Simulate Patient Message (DEMO)
            </Button>
          )}
          <Link href="/dashboard/settings">
            <Button variant="outline" size="sm">View Clinic QR Code</Button>
          </Link>
        </div>
      </div>

      {/* Demo Mode Simulator Drawer */}
      {showSimulator && whatsappMode === "demo" && (
        <form
          onSubmit={handleSimulateInbound}
          className="rounded-xl border border-amber-300 bg-amber-50 p-4"
        >
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-semibold text-amber-900">
              DEMO Simulator — Inject a simulated patient WhatsApp message (flagged is_demo = true)
            </p>
            <button
              type="button"
              onClick={() => setShowSimulator(false)}
              className="text-xs text-amber-800 underline"
            >
              Close
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label>Patient Phone</Label>
              <Input
                value={simForm.fromPhone}
                onChange={(e) => setSimForm({ ...simForm, fromPhone: e.target.value })}
              />
            </div>
            <div>
              <Label>Display Name</Label>
              <Input
                value={simForm.profileName}
                onChange={(e) => setSimForm({ ...simForm, profileName: e.target.value })}
              />
            </div>
            <div>
              <Label>Message Text</Label>
              <Input
                placeholder={`Hello ${clinicCode} — need appointment`}
                value={simForm.text}
                onChange={(e) => setSimForm({ ...simForm, text: e.target.value })}
              />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs text-amber-900">
              <input
                type="checkbox"
                checked={simForm.useClinicCode}
                onChange={(e) =>
                  setSimForm({ ...simForm, useClinicCode: e.target.checked })
                }
              />
              Attach clinic QR identifier ({clinicCode})
            </label>
            <Button type="submit" size="sm">
              Inject Simulated Webhook
            </Button>
          </div>
        </form>
      )}

      {/* 3-Panel WhatsApp Layout */}
      <div className="grid min-h-[640px] grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-cols-12">
        {/* LEFT PANEL: Conversations */}
        <div className="flex flex-col border-b border-slate-200 lg:col-span-3 lg:border-b-0 lg:border-r">
          <div className="space-y-2.5 border-b border-slate-100 p-3">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search name or phone..."
                className="h-9 pl-9 text-xs"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="flex gap-1.5 overflow-x-auto">
              {[
                { id: "all", label: "All" },
                { id: "unread", label: "Unread" },
                { id: "pending", label: "QR Confirm" },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setFilter(f.id)}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[11px] font-medium transition",
                    filter === f.id
                      ? "bg-sky-700 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[420px] flex-1 divide-y divide-slate-100 overflow-y-auto lg:max-h-[580px]">
            {conversations.length === 0 ? (
              <p className="p-5 text-center text-xs text-slate-500">
                No conversations match this filter yet.
              </p>
            ) : (
              conversations.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedId(c.id)}
                  className={cn(
                    "flex w-full flex-col gap-1 px-4 py-3 text-left transition",
                    selectedId === c.id ? "bg-sky-50" : "hover:bg-slate-50"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-slate-900">
                      {c.patient?.full_name || c.whatsapp_phone}
                    </span>
                    {c.unread_count > 0 && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-teal-600 px-1.5 text-[10px] font-bold text-white">
                        {c.unread_count}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs text-slate-500">{c.whatsapp_phone}</p>
                  <p className="truncate text-xs text-slate-600">
                    {c.last_message_preview}
                  </p>
                  <div className="flex items-center justify-between pt-0.5">
                    <span className="text-[10px] text-slate-400">
                      {formatDateTime(c.last_message_at)}
                    </span>
                    {c.is_demo && <DemoBadge className="px-1.5 py-0 text-[9px]" />}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* CENTRE PANEL: Chat History + Composer */}
        <div className="flex flex-col border-b border-slate-200 lg:col-span-6 lg:border-b-0 lg:border-r">
          {!active ? (
            <div className="flex flex-1 items-center justify-center p-10 text-center text-sm text-slate-500">
              Select a patient conversation to view messages and reply.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-4 py-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-slate-900">
                      {active.patient?.full_name || active.whatsapp_phone}
                    </h2>
                    {active.is_demo && <DemoBadge />}
                  </div>
                  <p className="text-xs text-slate-500">
                    +{active.whatsapp_phone} ·{" "}
                    {active.within24hWindow
                      ? "24h window open (free text allowed)"
                      : "Outside 24h window (approved template required)"}
                  </p>
                </div>
                {active.patient?.consent_status === "withdrawn" && (
                  <Badge className="border-rose-200 bg-rose-50 text-rose-700">
                    Consent Withdrawn
                  </Badge>
                )}
              </div>

              {/* Message thread */}
              <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/40 p-4 lg:max-h-[450px]">
                {active.messages.map((m) => {
                  const isOutbound = m.direction === "outbound";
                  return (
                    <div
                      key={m.id}
                      className={cn(
                        "flex flex-col",
                        isOutbound ? "items-end" : "items-start"
                      )}
                    >
                      <div
                        className={cn(
                          "max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-sm",
                          isOutbound
                            ? "rounded-br-sm bg-sky-700 text-white"
                            : "rounded-bl-sm border border-slate-200 bg-white text-slate-800"
                        )}
                      >
                        {m.template_name && (
                          <p
                            className={cn(
                              "mb-1 text-[10px] font-semibold uppercase tracking-wide",
                              isOutbound ? "text-sky-200" : "text-teal-700"
                            )}
                          >
                            Template: {m.template_name}
                          </p>
                        )}
                        <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
                        <div
                          className={cn(
                            "mt-1.5 flex items-center justify-end gap-1.5 text-[10px]",
                            isOutbound ? "text-sky-100" : "text-slate-400"
                          )}
                        >
                          {m.is_demo && (
                            <span className="rounded bg-amber-400/30 px-1 font-semibold">
                              DEMO
                            </span>
                          )}
                          <span>{formatDateTime(m.sent_at)}</span>
                          {isOutbound && <StatusIcon status={m.delivery_status} />}
                        </div>
                      </div>
                      {isOutbound && whatsappMode === "demo" && m.delivery_status !== "read" && (
                        <div className="mt-1 flex gap-2 text-[10px] text-slate-400">
                          <button
                            onClick={() => simulateDeliveryStatus(m.wa_message_id, "delivered")}
                            className="hover:text-sky-700 hover:underline"
                          >
                            Simulate delivered
                          </button>
                          <button
                            onClick={() => simulateDeliveryStatus(m.wa_message_id, "read")}
                            className="hover:text-sky-700 hover:underline"
                          >
                            Simulate read
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Composer */}
              <form onSubmit={handleSend} className="space-y-2 border-t border-slate-200 bg-white p-3">
                {active.patient?.consent_status === "withdrawn" && (
                  <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                    Patient withdrew WhatsApp consent. Outbound messaging is blocked.
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <Select
                    className="h-8 text-xs"
                    value={selectedTemplate}
                    onChange={(e) => applyTemplate(e.target.value)}
                    aria-label="Choose approved template"
                  >
                    <option value="">Free-form reply (inside 24h window)</option>
                    {WHATSAPP_TEMPLATES.map((tpl) => (
                      <option key={tpl.name} value={tpl.name}>
                        Template: {tpl.label}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="flex items-end gap-2">
                  <Textarea
                    rows={2}
                    placeholder="Type an administrative reply (do not send raw sensitive medical records)..."
                    value={composerText}
                    onChange={(e) => setComposerText(e.target.value)}
                    className="text-sm"
                    disabled={active.patient?.consent_status === "withdrawn"}
                  />
                  <Button
                    type="submit"
                    disabled={
                      sending ||
                      !composerText.trim() ||
                      active.patient?.consent_status === "withdrawn"
                    }
                    className="h-10 shrink-0"
                  >
                    <Send className="h-4 w-4" />
                    Send
                  </Button>
                </div>
              </form>
            </>
          )}
        </div>

        {/* RIGHT PANEL: Patient Context & Quick Actions */}
        <div className="flex flex-col overflow-y-auto p-4 lg:col-span-3">
          {!active?.patient ? (
            <p className="text-xs text-slate-500">Patient details will appear here.</p>
          ) : (
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Patient Details
                </p>
                <h3 className="mt-1 text-base font-bold text-slate-900">
                  {active.patient.full_name}
                </h3>
                <p className="text-xs text-slate-600">
                  Code: <span className="font-mono">{active.patient.clinic_patient_code}</span>
                </p>
                <p className="text-xs text-slate-600">Phone: +{active.patient.phone}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge className="border-sky-200 bg-sky-50 text-sky-800">
                    <UserCheck className="h-3 w-3" />
                    {active.patient.onboarding_state.replace("_", " ")}
                  </Badge>
                  <Badge
                    className={
                      active.patient.consent_status === "granted"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-rose-200 bg-rose-50 text-rose-700"
                    }
                  >
                    Consent: {active.patient.consent_status}
                  </Badge>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Recent Appointments
                </p>
                {active.appointments.length === 0 ? (
                  <p className="mt-1.5 text-xs text-slate-500">No appointments yet.</p>
                ) : (
                  <ul className="mt-2 space-y-1.5 text-xs">
                    {active.appointments.map((a) => (
                      <li
                        key={a.id}
                        className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5"
                      >
                        <span className="font-medium">{a.appointment_date}</span> · {a.start_time}
                        <span className="ml-1.5 capitalize text-slate-500">({a.status})</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="border-t border-slate-100 pt-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Follow-ups
                </p>
                {active.followups.length === 0 ? (
                  <p className="mt-1.5 text-xs text-slate-500">No follow-ups recorded.</p>
                ) : (
                  <ul className="mt-2 space-y-1.5 text-xs">
                    {active.followups.map((f) => (
                      <li
                        key={f.id}
                        className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5"
                      >
                        <p className="font-medium">{f.followup_date}</p>
                        <p className="text-slate-600">{f.reason_summary}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="border-t border-slate-100 pt-3">
                <Label>Internal Staff Notes</Label>
                <Textarea
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Reception coordination notes..."
                  className="text-xs"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleSaveNotes}
                  className="mt-2 w-full"
                >
                  Save Notes
                </Button>
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-3">
                <Link href="/dashboard/appointments" className="block">
                  <Button size="sm" variant="soft" className="w-full justify-start">
                    <Clock className="h-3.5 w-3.5" />
                    Book Appointment
                  </Button>
                </Link>
                <Link href="/dashboard/labs" className="block">
                  <Button size="sm" variant="outline" className="w-full justify-start">
                    <FlaskConical className="h-3.5 w-3.5" />
                    Request Lab Test
                  </Button>
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
