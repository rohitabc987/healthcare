"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  CalendarDays,
  Clock,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Pill,
  Settings,
  Shield,
  Stethoscope,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand/logo";
import { DemoBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PILOT_FEATURES, ROLE_LABELS, type UserRole } from "@/lib/constants";
import { cn } from "@/lib/utils";

const CLINIC_NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  ...(PILOT_FEATURES.whatsappInbox
    ? [{ href: "/dashboard/inbox", label: "WhatsApp Inbox", icon: MessageSquare }]
    : []),
  { href: "/dashboard/patients", label: "Patients", icon: Users },
  { href: "/dashboard/appointments", label: "Appointments", icon: CalendarDays },
  { href: "/dashboard/followups", label: "Follow-ups", icon: Clock },
  { href: "/dashboard/doctors", label: "Doctors", icon: Stethoscope },
  { href: "/dashboard/staff", label: "Staff", icon: UserCog },
  ...(PILOT_FEATURES.marketplaceModules
    ? [
        { href: "/dashboard/labs", label: "Lab Bookings", icon: FlaskConical },
        { href: "/dashboard/medicines", label: "Medicine Orders", icon: Pill },
      ]
    : []),
  ...(PILOT_FEATURES.extraAnalyticsTab
    ? [{ href: "/dashboard/analytics", label: "Analytics", icon: BarChart3 }]
    : []),
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

export interface ShellUser {
  userId: string;
  fullName: string;
  email: string;
  role: UserRole;
  clinicName: string | null;
  clinicCode: string | null;
  isDemo: boolean;
}

export function DashboardShell({
  user,
  demoMode,
  children,
}: {
  user: ShellUser;
  demoMode: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [exitingAdminView, setExitingAdminView] = React.useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  async function handleBackToAdmin() {
    setExitingAdminView(true);
    try {
      await fetch("/api/admin/clinics/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clinicId: null }),
      });
    } finally {
      window.location.assign("/admin");
    }
  }

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
        <BrandLogo href="/dashboard" />
        <button
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {user.clinicName && (
        <div className="mx-3 mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="truncate text-xs font-semibold text-slate-900">
            {user.clinicName}
          </p>
          {user.clinicCode && (
            <p className="mt-0.5 font-mono text-xs text-sky-700">
              QR Code: {user.clinicCode}
            </p>
          )}
        </div>
      )}

      <nav className="mt-4 flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
        {CLINIC_NAV.map((item) => {
          const isActive =
            item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href);
          return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex min-h-[42px] items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-700 hover:bg-slate-100 hover:text-slate-950"
                )}
              >
                <item.icon
                  aria-hidden="true"
                  className={cn(
                    "h-4 w-4 shrink-0",
                    isActive ? "text-blue-600" : "text-slate-500"
                  )}
                />
                <span>{item.label}</span>
              </Link>
          );
        })}

        {user.role === "super_admin" && (
          <button
            type="button"
            onClick={handleBackToAdmin}
            disabled={exitingAdminView}
            className="mt-3 flex w-full items-center gap-3 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2.5 text-left text-sm font-medium text-indigo-800 transition hover:bg-indigo-100 disabled:opacity-60"
          >
            <Shield className="h-4 w-4 shrink-0" />
            <span>{exitingAdminView ? "Returning..." : "Back to Admin"}</span>
          </button>
        )}
      </nav>

      <div className="border-t border-slate-200 p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-slate-900">
              {user.fullName}
            </p>
            <p className="truncate text-xs text-slate-500">
              {ROLE_LABELS[user.role]}
            </p>
          </div>
          {demoMode && <DemoBadge />}
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleLogout}
          className="w-full justify-center"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full overflow-x-clip bg-[#f8fafc]">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:fixed lg:inset-y-0 lg:flex lg:flex-col">
        {navContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            {navContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {user.role === "super_admin" && (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-indigo-600 px-4 py-2 text-xs text-white sm:px-6">
            <div className="flex items-center gap-2 font-medium">
              <Shield className="h-3.5 w-3.5 shrink-0" />
              <span>
                Super Admin view — managing{" "}
                <strong>{user.clinicName || "this clinic"}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={handleBackToAdmin}
              disabled={exitingAdminView}
              className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 font-semibold text-white transition hover:bg-white/25 disabled:opacity-60"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {exitingAdminView ? "Returning..." : "Back to Admin"}
            </button>
          </div>
        )}

        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-slate-700 hover:bg-slate-100 lg:hidden"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-semibold text-slate-900">
              {user.clinicName || "Clinic Workspace"}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {demoMode && (
              <span className="hidden items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900 sm:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                DEMO MODE — Simulated WhatsApp & local store active
              </span>
            )}
            <Link
              href="/dashboard/settings"
              aria-label="Settings"
              title="Settings"
              className={cn(
                "inline-flex h-9 w-9 items-center justify-center rounded-xl transition-colors",
                pathname.startsWith("/dashboard/settings")
                  ? "bg-blue-50 text-blue-600"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              )}
            >
              <Settings className="h-5 w-5" aria-hidden="true" />
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 pb-24 sm:p-6 lg:pb-6">{children}</main>
      </div>
    </div>
  );
}
