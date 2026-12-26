"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import {
  ArrowRight,
  Ban,
  Building2,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  ExternalLink,
  Hospital,
  LayoutGrid,
  LogOut,
  Menu,
  MessageSquare,
  MoreVertical,
  Pencil,
  Plus,
  RefreshCw,
  Stethoscope,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { MobileBottomNav } from "@/components/ui/mobile-bottom-nav";
import { useToast } from "@/components/ui/toast";
import {
  APP_BRAND,
  CITY_DEFAULT_STATE,
  COMMON_SPECIALIZATIONS,
  INDIA_PILOT_CITIES,
  INDIA_PILOT_STATES,
  PILOT_FEATURES,
  ROLE_LABELS,
  type UserRole,
} from "@/lib/constants";
import type {
  AdminAuditItem,
  AdminClinicItem,
  AdminInquiryItem,
  AdminOverviewPayload,
  AdminPaginatedSection,
  AdminUserItem,
} from "@/lib/cache/admin-loader";
import { formatDateTime } from "@/lib/utils";

type ClinicItem = AdminClinicItem;
type AdminOverview = AdminOverviewPayload;

const KNOWN_CITY_SET = new Set<string>(INDIA_PILOT_CITIES);
const OTHER_VALUE = "__other__";

const clinicClientSchema = z.object({
  clinicName: z.string().trim().min(2, "Clinic name must be at least 2 characters.").max(120, "Clinic name is too long."),
  phone: z
    .string()
    .trim()
    .refine((val) => val.replace(/\D/g, "").length >= 10, "Enter a valid 10-digit mobile number."),
  city: z.string().trim().min(2, "City name must be at least 2 characters.").max(60),
  state: z.string().trim().min(2, "State name must be at least 2 characters.").max(60),
  address: z.string().trim().min(3, "Address must be at least 3 characters.").max(240),
  email: z.string().trim().email("Enter a valid email address.").optional().or(z.literal("")),
  specialization: z.string().trim().min(2, "Enter a valid specialization.").max(100),
});

const doctorClientSchema = z.object({
  fullName: z.string().trim().min(2, "Doctor name must be at least 2 characters.").max(120),
  phone: z
    .string()
    .trim()
    .refine((val) => val.replace(/\D/g, "").length >= 10, "Enter a valid 10-digit mobile number."),
  specialization: z.string().trim().min(2, "Specialization must be at least 2 characters.").max(120),
});

function Req() {
  return <span className="ml-0.5 text-rose-500">*</span>;
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-xs font-medium text-rose-600">{message}</p>;
}

function errCls(message?: string): string {
  return message
    ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
    : "";
}

const EMPTY_CLINIC_FORM = {
  clinicName: "",
  organizationType: "clinic" as "clinic" | "hospital",
  phone: "",
  citySelect: "Azamgarh",
  customCity: "",
  stateSelect: "Uttar Pradesh",
  customState: "",
  address: "",
  email: "",
  specializationSelect: "General Medicine",
  customSpecialization: "",
  ownerName: "",
  registrationNumber: "",
  inquiryId: "",
};

const EMPTY_DOC_FORM = {
  fullName: "",
  phone: "",
  specializationSelect: "General Medicine",
  customSpecialization: "",
  registrationNumber: "",
  qualification: "MBBS",
};

function resolveOption(
  raw: string,
  options: readonly string[],
  fallback: string
): { select: string; custom: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { select: fallback, custom: "" };
  const exactMatch = options.find(
    (item) => item.toLowerCase() === trimmed.toLowerCase()
  );
  if (exactMatch) {
    return { select: exactMatch, custom: "" };
  }
  return { select: OTHER_VALUE, custom: trimmed };
}

function resolveCityState(rawCity: string): { citySelect: string; customCity: string } {
  const resolved = resolveOption(rawCity, INDIA_PILOT_CITIES, "Azamgarh");
  return { citySelect: resolved.select, customCity: resolved.custom };
}

export function AdminClient({
  initialData,
  currentUser,
}: {
  initialData: AdminOverview;
  currentUser: { fullName: string; role: UserRole };
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [data, setData] = React.useState<AdminOverview>(initialData);
  const [loadingMore, setLoadingMore] = React.useState<
    Partial<Record<AdminPaginatedSection, boolean>>
  >({});
  const [tab, setTab] = React.useState<
    "clinics" | "inquiries" | "users" | "partners" | "audit"
  >("clinics");

  const [clinicModalOpen, setClinicModalOpen] = React.useState(false);
  const [editingClinic, setEditingClinic] = React.useState<ClinicItem | null>(null);
  const [showOptionalDetails, setShowOptionalDetails] = React.useState(false);
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [clinicMenu, setClinicMenu] = React.useState<{
    clinic: ClinicItem;
    top: number;
    right: number;
  } | null>(null);
  const [savingClinic, setSavingClinic] = React.useState(false);
  const [clinicForm, setClinicForm] = React.useState(EMPTY_CLINIC_FORM);
  const [clinicErrors, setClinicErrors] = React.useState<Record<string, string>>({});

  const [docModalClinic, setDocModalClinic] = React.useState<{
    id: string;
    name: string;
  } | null>(null);
  const [savingDoc, setSavingDoc] = React.useState(false);
  const [docForm, setDocForm] = React.useState(EMPTY_DOC_FORM);
  const [docErrors, setDocErrors] = React.useState<Record<string, string>>({});
  const [refreshing, setRefreshing] = React.useState(false);
  const menuRef = React.useRef<HTMLDivElement>(null);

  const load = React.useCallback(async (forceFresh = false) => {
    const res = await fetch(
      forceFresh ? "/api/admin/overview?refresh=1" : "/api/admin/overview",
      { cache: "no-store" }
    );
    if (res.status === 401 || res.status === 403) {
      router.push("/login");
      return false;
    }
    if (!res.ok) return false;
    setData(await res.json());
    return true;
  }, [router]);

  async function handleRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const ok = await load(true);
      if (ok) {
        showToast("Admin data refreshed.", "success");
      } else {
        showToast("Could not refresh data.", "error");
      }
    } finally {
      setRefreshing(false);
    }
  }

  async function loadMore(section: AdminPaginatedSection) {
    const paging = data.paging[section];
    if (!paging?.hasMore || !paging.nextCursor || loadingMore[section]) return;

    setLoadingMore((prev) => ({ ...prev, [section]: true }));
    try {
      const params = new URLSearchParams({
        section,
        cursor: paging.nextCursor,
        limit: "10",
      });
      const res = await fetch(`/api/admin/overview?${params.toString()}`);
      if (!res.ok) {
        showToast("Could not load more items.", "error");
        return;
      }
      const page = (await res.json()) as {
        section: AdminPaginatedSection;
        items: unknown[];
        hasMore: boolean;
        nextCursor: string | null;
      };

      setData((prev) => {
        const nextPaging = {
          ...prev.paging,
          [section]: { hasMore: page.hasMore, nextCursor: page.nextCursor },
        };
        if (section === "clinics") {
          const existing = new Set(prev.clinics.map((i) => i.id));
          const added = (page.items as AdminClinicItem[]).filter(
            (i) => !existing.has(i.id)
          );
          return { ...prev, clinics: [...prev.clinics, ...added], paging: nextPaging };
        }
        if (section === "inquiries") {
          const existing = new Set(prev.contactInquiries.map((i) => i.id));
          const added = (page.items as AdminInquiryItem[]).filter(
            (i) => !existing.has(i.id)
          );
          return {
            ...prev,
            contactInquiries: [...prev.contactInquiries, ...added],
            paging: nextPaging,
          };
        }
        if (section === "users") {
          const existing = new Set(prev.users.map((i) => i.id));
          const added = (page.items as AdminUserItem[]).filter(
            (i) => !existing.has(i.id)
          );
          return { ...prev, users: [...prev.users, ...added], paging: nextPaging };
        }
        const existing = new Set(prev.auditLogs.map((i) => i.id));
        const added = (page.items as AdminAuditItem[]).filter(
          (i) => !existing.has(i.id)
        );
        return { ...prev, auditLogs: [...prev.auditLogs, ...added], paging: nextPaging };
      });
    } finally {
      setLoadingMore((prev) => ({ ...prev, [section]: false }));
    }
  }

  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setClinicModalOpen(false);
        setDocModalClinic(null);
        setSidebarOpen(false);
        setClinicMenu(null);
      }
    }
    if (clinicModalOpen || docModalClinic || sidebarOpen || clinicMenu) {
      window.addEventListener("keydown", onKeyDown);
      return () => window.removeEventListener("keydown", onKeyDown);
    }
  }, [clinicModalOpen, docModalClinic, sidebarOpen, clinicMenu]);

  React.useEffect(() => {
    if (!sidebarOpen) return;
    function onPointerDown(e: PointerEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setSidebarOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [sidebarOpen]);

  React.useEffect(() => {
    if (!clinicMenu) return;
    const closeMenu = () => setClinicMenu(null);
    window.addEventListener("scroll", closeMenu, true);
    window.addEventListener("resize", closeMenu);
    return () => {
      window.removeEventListener("scroll", closeMenu, true);
      window.removeEventListener("resize", closeMenu);
    };
  }, [clinicMenu]);

  function toggleClinicMenu(
    e: React.MouseEvent<HTMLButtonElement>,
    clinic: ClinicItem
  ) {
    if (clinicMenu?.clinic.id === clinic.id) {
      setClinicMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const estimatedHeight = 230;
    const openUpward = rect.bottom + estimatedHeight > window.innerHeight - 12;
    const top = openUpward
      ? Math.max(12, rect.top - estimatedHeight - 4)
      : rect.bottom + 6;
    const right = Math.max(12, window.innerWidth - rect.right);
    setClinicMenu({ clinic, top, right });
  }

  function openCreateClinicModal() {
    setEditingClinic(null);
    setShowOptionalDetails(false);
    setClinicErrors({});
    setClinicForm(EMPTY_CLINIC_FORM);
    setSidebarOpen(false);
    setClinicModalOpen(true);
  }

  function openEditClinicModal(clinic: ClinicItem) {
    const { citySelect, customCity } = resolveCityState(clinic.city || "");
    const fallbackState =
      clinic.state ||
      (KNOWN_CITY_SET.has(citySelect) ? CITY_DEFAULT_STATE[citySelect] : "") ||
      "Uttar Pradesh";
    const stateOpt = resolveOption(fallbackState, INDIA_PILOT_STATES, "Uttar Pradesh");
    const specOpt = resolveOption(
      clinic.specialization || "General Medicine",
      COMMON_SPECIALIZATIONS,
      "General Medicine"
    );
    setEditingClinic(clinic);
    setShowOptionalDetails(false);
    setClinicErrors({});
    setClinicForm({
      clinicName: clinic.name || "",
      organizationType: clinic.organization_type === "hospital" ? "hospital" : "clinic",
      phone: clinic.phone || "",
      citySelect,
      customCity,
      stateSelect: stateOpt.select,
      customState: stateOpt.custom,
      address: clinic.address || "",
      email: clinic.email || "",
      specializationSelect: specOpt.select,
      customSpecialization: specOpt.custom,
      ownerName: "",
      registrationNumber: "",
      inquiryId: "",
    });
    setClinicModalOpen(true);
  }

  function handleCityChange(nextCity: string) {
    if (nextCity === OTHER_VALUE) {
      setClinicForm((prev) => ({ ...prev, citySelect: OTHER_VALUE }));
      return;
    }
    const autoState = CITY_DEFAULT_STATE[nextCity];
    const stateOpt = autoState
      ? resolveOption(autoState, INDIA_PILOT_STATES, "Uttar Pradesh")
      : null;
    setClinicForm((prev) => ({
      ...prev,
      citySelect: nextCity,
      customCity: "",
      ...(stateOpt
        ? { stateSelect: stateOpt.select, customState: stateOpt.custom }
        : {}),
    }));
  }

  function clearClinicError(field: string) {
    setClinicErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function clearDocError(field: string) {
    setDocErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  async function handleSaveClinic(e: React.FormEvent) {
    e.preventDefault();
    const resolvedCity =
      clinicForm.citySelect === OTHER_VALUE
        ? clinicForm.customCity.trim()
        : clinicForm.citySelect.trim();
    const resolvedState =
      clinicForm.stateSelect === OTHER_VALUE
        ? clinicForm.customState.trim()
        : clinicForm.stateSelect.trim();
    const resolvedSpecialization =
      clinicForm.specializationSelect === OTHER_VALUE
        ? clinicForm.customSpecialization.trim()
        : clinicForm.specializationSelect.trim();

    const parsed = clinicClientSchema.safeParse({
      clinicName: clinicForm.clinicName,
      phone: clinicForm.phone,
      city: resolvedCity,
      state: resolvedState,
      address: clinicForm.address,
      email: clinicForm.email,
      specialization: resolvedSpecialization,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || "form");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setClinicErrors(nextErrors);
      if (nextErrors.email || nextErrors.specialization) {
        setShowOptionalDetails(true);
      }
      return;
    }

    setClinicErrors({});
    setSavingClinic(true);
    try {
      if (editingClinic) {
        const res = await fetch(`/api/admin/clinics/${editingClinic.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clinicName: parsed.data.clinicName,
            organizationType: clinicForm.organizationType,
            city: parsed.data.city,
            state: parsed.data.state,
            address: parsed.data.address,
            phone: parsed.data.phone,
            email: parsed.data.email || "",
            specialization: parsed.data.specialization,
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          showToast(json.error || "Could not update clinic.", "error");
          return;
        }
        showToast(`Updated ${json.clinic.name}.`, "success");
      } else {
        const res = await fetch("/api/admin/clinics", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clinicName: parsed.data.clinicName,
            organizationType: clinicForm.organizationType,
            city: parsed.data.city,
            state: parsed.data.state,
            address: parsed.data.address,
            phone: parsed.data.phone,
            email: parsed.data.email || "",
            specialization: parsed.data.specialization,
            ownerName: clinicForm.ownerName.trim(),
            registrationNumber: clinicForm.registrationNumber.trim(),
            inquiryId: clinicForm.inquiryId || undefined,
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          if (json.details && typeof json.details === "object") {
            const nextErrors: Record<string, string> = {};
            for (const [k, msgs] of Object.entries(json.details)) {
              if (Array.isArray(msgs) && msgs[0]) nextErrors[k] = String(msgs[0]);
            }
            setClinicErrors(nextErrors);
          }
          showToast(json.error || "Could not onboard clinic.", "error");
          return;
        }
        showToast(
          `Onboarded ${json.clinic.name}! QR Code: ${json.clinic.clinic_code}. Now add doctors from ⋮ → Add Doctor.`,
          "success"
        );
      }
      setClinicForm(EMPTY_CLINIC_FORM);
      setClinicErrors({});
      setEditingClinic(null);
      setClinicModalOpen(false);
      load();
    } finally {
      setSavingClinic(false);
    }
  }

  async function handleAddDoctor(e: React.FormEvent) {
    e.preventDefault();
    if (!docModalClinic) return;
    const resolvedDocSpec =
      docForm.specializationSelect === OTHER_VALUE
        ? docForm.customSpecialization.trim()
        : docForm.specializationSelect.trim();

    const parsed = doctorClientSchema.safeParse({
      fullName: docForm.fullName,
      phone: docForm.phone,
      specialization: resolvedDocSpec,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || "form");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setDocErrors(nextErrors);
      return;
    }

    setDocErrors({});
    setSavingDoc(true);
    try {
      const res = await fetch(`/api/admin/clinics/${docModalClinic.id}/doctors`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: parsed.data.fullName,
          phone: parsed.data.phone,
          specialization: parsed.data.specialization,
          registrationNumber: docForm.registrationNumber,
          qualification: docForm.qualification,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Could not add doctor.", "error");
        return;
      }
      showToast(
        `${json.doctor.full_name} added to ${docModalClinic.name}. OTP login enabled on +${json.userPhone}.`,
        "success"
      );
      setDocForm(EMPTY_DOC_FORM);
      setDocModalClinic(null);
      load();
    } finally {
      setSavingDoc(false);
    }
  }

  function startOnboardFromInquiry(inq: AdminOverview["contactInquiries"][number]) {
    const { citySelect, customCity } = resolveCityState(inq.city || "");
    setEditingClinic(null);
    setShowOptionalDetails(false);
    setClinicForm({
      ...EMPTY_CLINIC_FORM,
      clinicName: inq.clinic_name || "",
      ownerName: inq.name || "",
      phone: inq.phone || "",
      citySelect,
      customCity,
      stateSelect:
        (KNOWN_CITY_SET.has(citySelect) ? CITY_DEFAULT_STATE[citySelect] : "") ||
        "Uttar Pradesh",
      customState: "",
      email: inq.email || "",
      inquiryId: inq.id,
    });
    setTab("clinics");
    setClinicModalOpen(true);
  }

  const [openingClinicId, setOpeningClinicId] = React.useState<string | null>(null);

  async function openClinicDashboard(clinic: ClinicItem) {
    setOpeningClinicId(clinic.id);
    try {
      const res = await fetch("/api/admin/clinics/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clinicId: clinic.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Could not open clinic dashboard.", "error");
        setOpeningClinicId(null);
        return;
      }
      window.location.assign(json.redirectTo || "/dashboard");
    } catch {
      showToast("Network error while opening clinic dashboard.", "error");
      setOpeningClinicId(null);
    }
  }

  async function setClinicStatus(id: string, status: string) {
    const res = await fetch(`/api/admin/clinics/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showToast(`Clinic marked ${status}. Action logged.`, "success");
      load();
    }
  }

  async function setPartnerStatus(
    partnerType: "laboratory" | "pharmacy",
    partnerId: string,
    approvalStatus: "approved" | "suspended"
  ) {
    const res = await fetch("/api/admin/partners", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ partnerType, partnerId, approvalStatus }),
    });
    if (res.ok) {
      showToast(`Partner ${approvalStatus}.`, "success");
      load();
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  const tabs: Array<[typeof tab, string]> = [
    ["clinics", "Clinics"],
    ["inquiries", `Enquiries (${data.metrics.contactInquiries})`],
    ["users", "Users"],
    ...(PILOT_FEATURES.marketplaceModules
      ? ([["partners", "Labs & Pharmacies"]] as Array<[typeof tab, string]>)
      : []),
    ["audit", "Logs"],
  ];

  const tabIcons: Record<typeof tab, React.ComponentType<{ className?: string }>> = {
    clinics: LayoutGrid,
    inquiries: MessageSquare,
    users: Users,
    partners: Building2,
    audit: ClipboardList,
  };

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2">
          <BrandLogo href="/admin" />
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              aria-label="Refresh admin data"
              title="Refresh"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 md:hidden"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
              />
            </button>
            <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-expanded={sidebarOpen}
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${sidebarOpen
                ? "border-slate-300 bg-slate-100 text-slate-900"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              aria-label="Open admin menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Dropdown menu (same on mobile & desktop) */}
            {sidebarOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full z-40 mt-2.5 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white shadow-xl"
              >
                <span className="absolute -top-1.5 right-3 h-3 w-3 rotate-45 border-l border-t border-slate-200 bg-white" />

                <div className="relative rounded-t-xl border-b border-slate-100 bg-slate-50/80 px-4 py-3">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {currentUser.fullName}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {ROLE_LABELS[currentUser.role] ?? currentUser.role}
                  </p>
                </div>

                <div className="divide-y divide-slate-100">
                  {tabs.map(([id, label]) => {
                    const Icon = tabIcons[id];
                    return (
                      <button
                        key={id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setTab(id);
                          setSidebarOpen(false);
                        }}
                        className={`flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm font-medium transition ${tab === id
                          ? "bg-blue-50/80 text-blue-700"
                          : "text-slate-700 hover:bg-slate-50"
                          }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={openCreateClinicModal}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm font-semibold text-blue-600 transition hover:bg-blue-50"
                  >
                    <Plus className="h-4 w-4 shrink-0" />
                    Onboard Clinic
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={logout}
                    className="flex w-full items-center gap-2.5 rounded-b-xl px-4 py-2.5 text-left text-sm font-medium text-rose-600 transition hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4 shrink-0" />
                    Sign Out
                  </button>
                </div>
              </div>
            )}
          </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-4 p-4 pb-24 sm:space-y-6 sm:p-6 md:pb-6">
        {/* Compact KPI cards + 6th Onboard Clinic action card */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {[
            {
              label: "Total Doctors",
              value: data.metrics.totalDoctors ?? 0,
              sub: `${data.metrics.totalClinics} ${data.metrics.totalClinics === 1 ? "clinic" : "clinics"
                }`,
            },
            {
              label: "Total Patients",
              value: data.metrics.totalPatients,
              sub: "Registered",
            },
            {
              label: "Follow-ups Today",
              value: data.metrics.followupsToday ?? 0,
              sub: `${data.metrics.totalFollowups ?? 0} total`,
            },
            {
              label: "Appts Today",
              value: data.metrics.appointmentsToday ?? 0,
              sub: `${data.metrics.totalAppointments} total`,
            },
            {
              label: "Enquiries",
              value: data.metrics.contactInquiries,
              sub: `${data.metrics.newInquiries ?? data.metrics.contactInquiries} pending`,
            },
          ].map((k) => (
            <Card key={k.label}>
              <CardContent className="flex h-full flex-col items-center justify-center p-3 text-center sm:p-4">
                <p className="text-xs font-medium text-slate-500">{k.label}</p>
                <p className="mt-0.5 text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                  {k.value}
                </p>
                <p className="mt-0.5 text-xs text-slate-400">{k.sub}</p>
              </CardContent>
            </Card>
          ))}

          <button
            type="button"
            onClick={openCreateClinicModal}
            className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-blue-600 bg-blue-600 p-3 text-center text-white shadow-sm transition hover:bg-blue-700 active:scale-[0.98] sm:p-4"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/20">
              <Plus className="h-4 w-4" />
            </span>
            <span className="text-sm font-semibold leading-tight">
              Onboard Clinic
            </span>
          </button>
        </div>

        {/* Navigation tabs + Refresh icon (desktop/tablet; mobile uses bottom nav bar) */}
        <div className="hidden items-center justify-between gap-2 md:flex">
          <div className="flex min-w-0 flex-nowrap items-center gap-1.5 overflow-x-auto sm:gap-2">
            {tabs.map(([id, label]) => (
              <Button
                key={id}
                size="sm"
                variant={tab === id ? "default" : "outline"}
                onClick={() => setTab(id)}
                className="shrink-0 whitespace-nowrap px-2.5 text-xs sm:px-3 sm:text-sm"
              >
                {label}
              </Button>
            ))}
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={handleRefresh}
            disabled={refreshing}
            aria-label="Refresh admin data"
            title="Refresh"
            className="h-8 w-8 shrink-0 rounded-xl p-0 sm:h-9 sm:w-9"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
          </Button>
        </div>

        {tab === "clinics" && (
          <Card className="overflow-hidden rounded-none border-0 bg-transparent shadow-none md:rounded-2xl md:border md:border-slate-200 md:bg-white md:shadow-sm">
            <CardHeader className="px-0 pb-3 pt-1 md:p-6">
              <CardTitle className="text-base sm:text-lg">
                Clinics & Hospitals
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Manage onboarded clinics, hospitals, and daily activity.
              </CardDescription>
            </CardHeader>

            {/* Mobile flat list (no outer card/background) */}
            <div className="divide-y divide-slate-200 border-y border-slate-200 md:hidden">
              {data.clinics.map((c) => (
                <div key={c.id} className="py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openClinicDashboard(c)}
                          disabled={openingClinicId === c.id}
                          className="text-left font-semibold text-blue-700 underline-offset-2 hover:underline disabled:opacity-60"
                        >
                          {c.name}
                        </button>
                        <Badge className="border-slate-200 bg-slate-50 px-1.5 py-0 text-[11px] font-medium text-slate-600">
                          {c.organization_type === "hospital" ? "Hospital" : "Clinic"}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {c.city} ·{" "}
                        <span className="font-mono font-medium text-blue-700">
                          {c.clinic_code}
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        {c.patient_count} {c.patient_count === 1 ? "patient" : "patients"} ·{" "}
                        {c.followups_today ?? 0}{" "}
                        {(c.followups_today ?? 0) === 1 ? "follow-up" : "follow-ups"} today
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => toggleClinicMenu(e, c)}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-200/70"
                      aria-label={`Actions for ${c.name}`}
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
              {data.clinics.length === 0 && (
                <p className="py-8 text-center text-sm text-slate-500">
                  No clinics onboarded yet. Tap Onboard Clinic to add your first one.
                </p>
              )}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-y border-slate-100 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Clinic / Hospital</th>
                    <th className="px-4 py-3">QR Code</th>
                    <th className="px-4 py-3">City</th>
                    <th className="px-4 py-3">Stats</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.clinics.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openClinicDashboard(c)}
                            disabled={openingClinicId === c.id}
                            className="text-left font-medium text-blue-700 underline-offset-2 hover:underline disabled:opacity-60"
                          >
                            {c.name}
                          </button>
                          <Badge className="border-slate-200 bg-slate-50 px-1.5 py-0 text-[11px] font-medium text-slate-600">
                            {c.organization_type === "hospital" ? "Hospital" : "Clinic"}
                          </Badge>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-blue-700">
                        {c.clinic_code}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{c.city}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {c.patient_count} {c.patient_count === 1 ? "patient" : "patients"} ·{" "}
                        {c.followups_today ?? 0}{" "}
                        {(c.followups_today ?? 0) === 1 ? "follow-up" : "follow-ups"} today
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={(e) => toggleClinicMenu(e, c)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
                          aria-label={`Actions for ${c.name}`}
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data.paging.clinics.hasMore && (
              <div className="border-t border-slate-100 p-3 text-center">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={Boolean(loadingMore.clinics)}
                  onClick={() => loadMore("clinics")}
                >
                  {loadingMore.clinics ? "Loading..." : "Show more"}
                </Button>
              </div>
            )}
          </Card>
        )}

        {tab === "inquiries" && (
          <Card className="overflow-hidden rounded-none border-0 bg-transparent shadow-none md:rounded-2xl md:border md:border-slate-200 md:bg-white md:shadow-sm">
            <CardHeader className="px-0 pb-3 pt-1 md:p-6">
              <CardTitle className="text-base sm:text-lg">Demo Enquiries</CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Review incoming clinic demo requests and onboard approved clinics in one click.
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-slate-200 border-y border-slate-200 p-0 md:space-y-3 md:divide-y-0 md:border-y-0 md:p-5">
              {data.contactInquiries.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500 md:py-2 md:text-left">
                  No enquiries submitted yet.
                </p>
              ) : (
                data.contactInquiries.map((ci) => (
                  <div
                    key={ci.id}
                    className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm md:gap-4 md:rounded-2xl md:border md:border-slate-200 md:p-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-slate-900">
                          {ci.name} {ci.clinic_name ? `— ${ci.clinic_name}` : ""}
                        </p>
                        {ci.status === "closed" && (
                          <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">
                            Onboarded
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        {ci.city || "—"} · {ci.phone} · {formatDateTime(ci.created_at)}
                      </p>
                      <p className="text-slate-700">{ci.message}</p>
                    </div>
                    {ci.status !== "closed" && (
                      <Button size="sm" onClick={() => startOnboardFromInquiry(ci)}>
                        Onboard Clinic
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                ))
              )}
            </CardContent>
            {data.paging.inquiries.hasMore && (
              <div className="pt-3 text-center md:border-t md:border-slate-100 md:p-3">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={Boolean(loadingMore.inquiries)}
                  onClick={() => loadMore("inquiries")}
                >
                  {loadingMore.inquiries ? "Loading..." : "Show more"}
                </Button>
              </div>
            )}
          </Card>
        )}

        {tab === "users" && (
          <Card className="overflow-hidden rounded-none border-0 bg-transparent shadow-none md:rounded-2xl md:border md:border-slate-200 md:bg-white md:shadow-sm">
            {/* Mobile flat list */}
            <div className="divide-y divide-slate-200 border-y border-slate-200 md:hidden">
              {data.users.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">No users found.</p>
              ) : (
                data.users.map((u) => (
                  <div key={u.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="truncate text-sm font-semibold text-slate-900">
                          {u.full_name}
                        </span>
                        <span className="text-xs capitalize text-slate-500">
                          {u.role.replace("_", " ")}
                        </span>
                      </div>
                      <p className="truncate text-xs text-slate-500">
                        {u.phone ? `+${u.phone}` : u.email || "—"}
                        {u.clinic_name ? ` · ${u.clinic_name}` : ""}
                      </p>
                    </div>
                    <span
                      title={u.is_active ? "Active" : "Inactive"}
                      aria-label={u.is_active ? "Active" : "Inactive"}
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        u.is_active ? "bg-emerald-500" : "bg-slate-300"
                      }`}
                    />
                  </div>
                ))
              )}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Mobile / Email</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Clinic</th>
                    <th className="px-4 py-3">Active</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3 font-medium">{u.full_name}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">
                        {u.phone ? `+${u.phone}` : u.email || "—"}
                      </td>
                      <td className="px-4 py-3 text-xs capitalize">
                        {u.role.replace("_", " ")}
                      </td>
                      <td className="px-4 py-3 text-xs">{u.clinic_name}</td>
                      <td className="px-4 py-3 text-xs">{u.is_active ? "Yes" : "No"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data.paging.users.hasMore && (
              <div className="pt-3 text-center md:border-t md:border-slate-100 md:p-3">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={Boolean(loadingMore.users)}
                  onClick={() => loadMore("users")}
                >
                  {loadingMore.users ? "Loading..." : "Show more"}
                </Button>
              </div>
            )}
          </Card>
        )}

        {tab === "partners" && PILOT_FEATURES.marketplaceModules && (
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Diagnostic Laboratories</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.laboratories.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{l.name}</p>
                      <p className="text-slate-500">
                        {l.city} · License: {l.license_number}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant={l.approval_status === "approved" ? "outline" : "secondary"}
                      onClick={() =>
                        setPartnerStatus(
                          "laboratory",
                          l.id,
                          l.approval_status === "approved" ? "suspended" : "approved"
                        )
                      }
                    >
                      {l.approval_status === "approved" ? "Suspend" : "Approve"}
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Licensed Pharmacies</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.pharmacies.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{p.name}</p>
                      <p className="text-slate-500">
                        {p.city} · DL: {p.drug_license_number}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant={p.approval_status === "approved" ? "outline" : "secondary"}
                      onClick={() =>
                        setPartnerStatus(
                          "pharmacy",
                          p.id,
                          p.approval_status === "approved" ? "suspended" : "approved"
                        )
                      }
                    >
                      {p.approval_status === "approved" ? "Suspend" : "Approve"}
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        )}

        {tab === "audit" && (
          <Card className="overflow-hidden rounded-none border-0 bg-transparent shadow-none md:rounded-2xl md:border md:border-slate-200 md:bg-white md:shadow-sm">
            {/* Mobile flat list */}
            <div className="divide-y divide-slate-200 border-y border-slate-200 md:hidden">
              {data.auditLogs.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">No logs recorded yet.</p>
              ) : (
                data.auditLogs.map((l) => (
                  <div key={l.id} className="space-y-0.5 py-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-medium text-blue-800">{l.action}</span>
                      <span className="text-xs text-slate-400">
                        {formatDateTime(l.created_at)}
                      </span>
                    </div>
                    {l.details && <p className="text-slate-700">{l.details}</p>}
                    <p className="text-xs text-slate-500">
                      {l.actor_role || "system"} · {l.entity_type}
                    </p>
                  </div>
                ))
              )}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Details</th>
                    <th className="px-4 py-3">Actor Role</th>
                    <th className="px-4 py-3">Entity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.auditLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="whitespace-nowrap px-4 py-2.5 text-slate-500">
                        {formatDateTime(l.created_at)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono font-medium text-blue-800">
                        {l.action}
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">{l.details}</td>
                      <td className="whitespace-nowrap px-4 py-2.5">{l.actor_role || "system"}</td>
                      <td className="whitespace-nowrap px-4 py-2.5">{l.entity_type}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data.paging.audit.hasMore && (
              <div className="pt-3 text-center md:border-t md:border-slate-100 md:p-3">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={Boolean(loadingMore.audit)}
                  onClick={() => loadMore("audit")}
                >
                  {loadingMore.audit ? "Loading..." : "Show more"}
                </Button>
              </div>
            )}
          </Card>
        )}
      </main>

      {/* Mobile bottom navigation bar (reuses shared component) */}
      <MobileBottomNav
        ariaLabel="Admin mobile navigation"
        hiddenClass="md:hidden"
        items={[
          {
            key: "clinics",
            label: "Clinics",
            icon: LayoutGrid,
            active: tab === "clinics",
            onClick: () => setTab("clinics"),
          },
          {
            key: "inquiries",
            label: "Enquiries",
            icon: MessageSquare,
            badge: data.metrics.newInquiries ?? 0,
            active: tab === "inquiries",
            onClick: () => setTab("inquiries"),
          },
          {
            key: "users",
            label: "Users",
            icon: Users,
            active: tab === "users",
            onClick: () => setTab("users"),
          },
          {
            key: "audit",
            label: "Logs",
            icon: ClipboardList,
            active: tab === "audit",
            onClick: () => setTab("audit"),
          },
        ]}
      />

      {/* Reusable Onboard / Edit Clinic Modal */}
      {clinicModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-[1px] sm:p-4">
          <Card className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl shadow-2xl">
            <CardHeader className="flex shrink-0 flex-row items-start justify-between gap-3 border-b border-slate-100 p-4 sm:p-6">
              <div>
                <CardTitle className="text-base sm:text-lg">
                  {editingClinic ? `Edit ${editingClinic.name}` : "Onboard New Clinic"}
                </CardTitle>
                <CardDescription className="mt-0.5 text-xs sm:text-sm">
                  {editingClinic
                    ? "Update clinic details below. "
                    : "Creates the workspace, Add doctors anytime."}
                </CardDescription>
                {editingClinic && (
                  <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs">
                    <span className="text-slate-600">QR Code:</span>
                    <span className="font-mono font-semibold text-blue-800">
                      {editingClinic.clinic_code}
                    </span>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setClinicModalOpen(false)}
                className="shrink-0 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>

            <CardContent className="overflow-y-auto p-4 sm:p-6">
              <form
                id="clinic-upsert-form"
                noValidate
                onSubmit={handleSaveClinic}
                className="space-y-4"
              >
                {/* Facility Type Toggle */}
                <div className="space-y-1.5">
                  <Label>Facility Type</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setClinicForm({ ...clinicForm, organizationType: "clinic" })
                      }
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition ${clinicForm.organizationType === "clinic"
                        ? "border-blue-500 bg-blue-50 text-blue-900 ring-1 ring-blue-500"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                    >
                      <Building2 className="h-4 w-4 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold sm:text-sm"> Clinic</p>
                        <p className="truncate text-xs text-slate-500">1–2 doctors</p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setClinicForm({ ...clinicForm, organizationType: "hospital" })
                      }
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition ${clinicForm.organizationType === "hospital"
                        ? "border-blue-500 bg-blue-50 text-blue-900 ring-1 ring-blue-500"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                    >
                      <Hospital className="h-4 w-4 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold sm:text-sm">Hospital</p>
                        <p className="truncate text-xs text-slate-500">Multiple doctors</p>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Core Clinic Details */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="adm-clinic-name">
                      {clinicForm.organizationType === "hospital"
                        ? "Hospital Name"
                        : "Clinic Name"}
                      <Req />
                    </Label>
                    <Input
                      id="adm-clinic-name"
                      className={errCls(clinicErrors.clinicName)}
                      placeholder={
                        clinicForm.organizationType === "hospital"
                          ? "e.g. City Care Hospital"
                          : "e.g. Verma Care Clinic"
                      }
                      value={clinicForm.clinicName}
                      onChange={(e) => {
                        setClinicForm({ ...clinicForm, clinicName: e.target.value });
                        clearClinicError("clinicName");
                      }}
                    />
                    <FieldError message={clinicErrors.clinicName} />
                  </div>
                  <div>
                    <Label htmlFor="adm-phone">
                      Primary Mobile (OTP Login)
                      <Req />
                    </Label>
                    <Input
                      id="adm-phone"
                      type="tel"
                      className={errCls(clinicErrors.phone)}
                      placeholder="+91 98XXXXXXXX"
                      value={clinicForm.phone}
                      onChange={(e) => {
                        setClinicForm({ ...clinicForm, phone: e.target.value });
                        clearClinicError("phone");
                      }}
                    />
                    <FieldError message={clinicErrors.phone} />
                  </div>

                  <div>
                    <Label htmlFor="adm-city">
                      City
                      <Req />
                    </Label>
                    <Select
                      id="adm-city"
                      className={errCls(clinicErrors.city)}
                      value={clinicForm.citySelect}
                      onChange={(e) => {
                        handleCityChange(e.target.value);
                        clearClinicError("city");
                        clearClinicError("state");
                      }}
                    >
                      {INDIA_PILOT_CITIES.map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                      <option value={OTHER_VALUE}>Other (Enter manually)</option>
                    </Select>
                    {clinicForm.citySelect !== OTHER_VALUE && (
                      <FieldError message={clinicErrors.city} />
                    )}
                  </div>
                  <div>
                    <Label htmlFor="adm-state">
                      State
                      <Req />
                    </Label>
                    <Select
                      id="adm-state"
                      className={errCls(clinicErrors.state)}
                      value={clinicForm.stateSelect}
                      onChange={(e) => {
                        setClinicForm({
                          ...clinicForm,
                          stateSelect: e.target.value,
                          ...(e.target.value !== OTHER_VALUE ? { customState: "" } : {}),
                        });
                        clearClinicError("state");
                      }}
                    >
                      {INDIA_PILOT_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                      <option value={OTHER_VALUE}>Other (Enter manually)</option>
                    </Select>
                    {clinicForm.stateSelect !== OTHER_VALUE && (
                      <FieldError message={clinicErrors.state} />
                    )}
                  </div>

                  {clinicForm.citySelect === OTHER_VALUE && (
                    <div className="sm:col-span-2">
                      <Label htmlFor="adm-custom-city">
                        Enter City Name
                        <Req />
                      </Label>
                      <Input
                        id="adm-custom-city"
                        className={errCls(clinicErrors.city)}
                        placeholder="e.g. Sultanpur"
                        value={clinicForm.customCity}
                        onChange={(e) => {
                          setClinicForm({ ...clinicForm, customCity: e.target.value });
                          clearClinicError("city");
                        }}
                      />
                      <FieldError message={clinicErrors.city} />
                    </div>
                  )}

                  {clinicForm.stateSelect === OTHER_VALUE && (
                    <div className="sm:col-span-2">
                      <Label htmlFor="adm-custom-state">
                        Enter State Name
                        <Req />
                      </Label>
                      <Input
                        id="adm-custom-state"
                        className={errCls(clinicErrors.state)}
                        placeholder="e.g. Rajasthan"
                        value={clinicForm.customState}
                        onChange={(e) => {
                          setClinicForm({ ...clinicForm, customState: e.target.value });
                          clearClinicError("state");
                        }}
                      />
                      <FieldError message={clinicErrors.state} />
                    </div>
                  )}

                  <div className="sm:col-span-2">
                    <Label htmlFor="adm-addr">
                      Address
                      <Req />
                    </Label>
                    <Input
                      id="adm-addr"
                      className={errCls(clinicErrors.address)}
                      placeholder="Street, Locality, Landmark, PIN"
                      value={clinicForm.address}
                      onChange={(e) => {
                        setClinicForm({ ...clinicForm, address: e.target.value });
                        clearClinicError("address");
                      }}
                    />
                    <FieldError message={clinicErrors.address} />
                  </div>
                </div>

                {/* Collapsible Optional Details (initially closed) */}
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/60">
                  <button
                    type="button"
                    onClick={() => setShowOptionalDetails((prev) => !prev)}
                    className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition hover:bg-slate-100/70"
                    aria-expanded={showOptionalDetails}
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-800">
                        Optional Details
                      </p>
                      <p className="text-xs text-slate-500">
                        Email, specialization
                      </p>
                    </div>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${showOptionalDetails ? "rotate-180" : ""
                        }`}
                    />
                  </button>

                  {showOptionalDetails && (
                    <div className="grid gap-3 border-t border-slate-200 bg-white p-3.5 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="adm-email">Email</Label>
                        <Input
                          id="adm-email"
                          type="email"
                          className={errCls(clinicErrors.email)}
                          placeholder="clinic@example.com"
                          value={clinicForm.email}
                          onChange={(e) => {
                            setClinicForm({ ...clinicForm, email: e.target.value });
                            clearClinicError("email");
                          }}
                        />
                        <FieldError message={clinicErrors.email} />
                      </div>
                      <div>
                        <Label htmlFor="adm-spec">Specialization</Label>
                        <Select
                          id="adm-spec"
                          className={errCls(clinicErrors.specialization)}
                          value={clinicForm.specializationSelect}
                          onChange={(e) => {
                            setClinicForm({
                              ...clinicForm,
                              specializationSelect: e.target.value,
                              ...(e.target.value !== OTHER_VALUE
                                ? { customSpecialization: "" }
                                : {}),
                            });
                            clearClinicError("specialization");
                          }}
                        >
                          {COMMON_SPECIALIZATIONS.map((spec) => (
                            <option key={spec} value={spec}>
                              {spec}
                            </option>
                          ))}
                          <option value={OTHER_VALUE}>Other (Enter manually)</option>
                        </Select>
                      </div>

                      {clinicForm.specializationSelect === OTHER_VALUE && (
                        <div className="sm:col-span-2">
                          <Label htmlFor="adm-custom-spec">
                            Enter Specialization
                            <Req />
                          </Label>
                          <Input
                            id="adm-custom-spec"
                            className={errCls(clinicErrors.specialization)}
                            placeholder="e.g. Nephrology"
                            value={clinicForm.customSpecialization}
                            onChange={(e) => {
                              setClinicForm({
                                ...clinicForm,
                                customSpecialization: e.target.value,
                              });
                              clearClinicError("specialization");
                            }}
                          />
                          <FieldError message={clinicErrors.specialization} />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setClinicModalOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={savingClinic}>
                    {savingClinic
                      ? editingClinic
                        ? "Saving..."
                        : "Creating..."
                      : editingClinic
                        ? "Save Changes"
                        : "Create Clinic"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Add Doctor Modal */}
      {docModalClinic && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-[1px] sm:p-4">
          <Card className="w-full max-w-lg rounded-3xl shadow-2xl">
            <CardHeader className="flex flex-row items-center justify-between gap-2 p-4 sm:p-6">
              <div>
                <CardTitle className="text-base sm:text-lg">
                  Add Doctor to {docModalClinic.name}
                </CardTitle>
                <CardDescription className="text-xs sm:text-sm">
                  Doctor will sign in with this mobile number via OTP.
                </CardDescription>
              </div>
              <button
                type="button"
                onClick={() => setDocModalClinic(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
              <form
                noValidate
                onSubmit={handleAddDoctor}
                className="grid gap-3 sm:grid-cols-2"
              >
                <div className="sm:col-span-2">
                  <Label htmlFor="doc-full-name">
                    Doctor Full Name
                    <Req />
                  </Label>
                  <Input
                    id="doc-full-name"
                    className={errCls(docErrors.fullName)}
                    placeholder="Dr. Full Name"
                    value={docForm.fullName}
                    onChange={(e) => {
                      setDocForm({ ...docForm, fullName: e.target.value });
                      clearDocError("fullName");
                    }}
                  />
                  <FieldError message={docErrors.fullName} />
                </div>
                <div>
                  <Label htmlFor="doc-phone">
                    Mobile Number (OTP Login)
                    <Req />
                  </Label>
                  <Input
                    id="doc-phone"
                    type="tel"
                    className={errCls(docErrors.phone)}
                    placeholder="+91 98XXXXXXXX"
                    value={docForm.phone}
                    onChange={(e) => {
                      setDocForm({ ...docForm, phone: e.target.value });
                      clearDocError("phone");
                    }}
                  />
                  <FieldError message={docErrors.phone} />
                </div>
                <div>
                  <Label htmlFor="doc-spec">
                    Specialization
                    <Req />
                  </Label>
                  <Select
                    id="doc-spec"
                    className={errCls(docErrors.specialization)}
                    value={docForm.specializationSelect}
                    onChange={(e) => {
                      setDocForm({
                        ...docForm,
                        specializationSelect: e.target.value,
                        ...(e.target.value !== OTHER_VALUE
                          ? { customSpecialization: "" }
                          : {}),
                      });
                      clearDocError("specialization");
                    }}
                  >
                    {COMMON_SPECIALIZATIONS.map((spec) => (
                      <option key={spec} value={spec}>
                        {spec}
                      </option>
                    ))}
                    <option value={OTHER_VALUE}>Other (Enter manually)</option>
                  </Select>
                  {docForm.specializationSelect !== OTHER_VALUE && (
                    <FieldError message={docErrors.specialization} />
                  )}
                </div>
                {docForm.specializationSelect === OTHER_VALUE && (
                  <div className="sm:col-span-2">
                    <Label htmlFor="doc-custom-spec">
                      Enter Specialization
                      <Req />
                    </Label>
                    <Input
                      id="doc-custom-spec"
                      className={errCls(docErrors.specialization)}
                      placeholder="e.g. Nephrology"
                      value={docForm.customSpecialization}
                      onChange={(e) => {
                        setDocForm({
                          ...docForm,
                          customSpecialization: e.target.value,
                        });
                        clearDocError("specialization");
                      }}
                    />
                    <FieldError message={docErrors.specialization} />
                  </div>
                )}
                <div>
                  <Label>Qualification (optional)</Label>
                  <Input
                    value={docForm.qualification}
                    onChange={(e) =>
                      setDocForm({ ...docForm, qualification: e.target.value })
                    }
                  />
                </div>
                <div>
                  <Label>Reg. No. (optional)</Label>
                  <Input
                    placeholder="Medical Council No."
                    value={docForm.registrationNumber}
                    onChange={(e) =>
                      setDocForm({
                        ...docForm,
                        registrationNumber: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDocModalClinic(null)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={savingDoc}>
                    {savingDoc ? "Adding..." : "Add Doctor"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
      {/* Clinic Row 3-Dot Action Menu */}
      {clinicMenu && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setClinicMenu(null)}
        >
          <div
            role="menu"
            style={{ top: clinicMenu.top, right: clinicMenu.right }}
            className="fixed z-50 w-48 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-1 flex items-center justify-between border-b border-slate-100 px-3 py-1.5">
              <span className="text-xs font-medium text-slate-500">Status</span>
              <Badge
                className={
                  clinicMenu.clinic.status === "active"
                    ? "border-emerald-200 bg-emerald-50 px-2 py-0 text-[11px] text-emerald-700"
                    : "border-rose-200 bg-rose-50 px-2 py-0 text-[11px] text-rose-700"
                }
              >
                {clinicMenu.clinic.status}
              </Badge>
            </div>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                const target = clinicMenu.clinic;
                setClinicMenu(null);
                openClinicDashboard(target);
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-800 transition hover:bg-blue-50 hover:text-blue-700"
            >
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              View Dashboard
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                const target = clinicMenu.clinic;
                setClinicMenu(null);
                openEditClinicModal(target);
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-800 transition hover:bg-slate-100"
            >
              <Pencil className="h-3.5 w-3.5 shrink-0" />
              Edit Details
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                const target = clinicMenu.clinic;
                setClinicMenu(null);
                setDocModalClinic({ id: target.id, name: target.name });
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-800 transition hover:bg-slate-100"
            >
              <Stethoscope className="h-3.5 w-3.5 shrink-0" />
              Add Doctor
            </button>
            <div className="my-1 border-t border-slate-100" />
            {clinicMenu.clinic.status !== "active" ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const target = clinicMenu.clinic;
                  setClinicMenu(null);
                  setClinicStatus(target.id, "active");
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-emerald-700 transition hover:bg-emerald-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                Activate Clinic
              </button>
            ) : (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const target = clinicMenu.clinic;
                  setClinicMenu(null);
                  setClinicStatus(target.id, "suspended");
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-rose-600 transition hover:bg-rose-50"
              >
                <Ban className="h-3.5 w-3.5 shrink-0" />
                Suspend Clinic
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
