"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  Clock,
  LayoutDashboard,
  Plus,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface BottomNavItem {
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  href?: string;
  onClick?: () => void;
  active?: boolean;
  badge?: number;
  isPrimary?: boolean;
}

/**
 * Shared mobile bottom navigation bar used across both the Doctor/Staff portal
 * (`/dashboard/layout.tsx`) and Super Admin console (`/admin`).
 */
export function MobileBottomNav({
  items,
  ariaLabel = "Mobile navigation",
  hiddenClass = "lg:hidden",
}: {
  items: BottomNavItem[];
  ariaLabel?: string;
  hiddenClass?: string;
}) {
  const colsClass =
    items.length === 4
      ? "grid-cols-4"
      : items.length === 3
      ? "grid-cols-3"
      : "grid-cols-5";

  return (
    <nav
      aria-label={ariaLabel}
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur",
        hiddenClass
      )}
    >
      <div className={cn("mx-auto grid max-w-lg items-center", colsClass)}>
        {items.map((item) => {
          const isActive = Boolean(item.active);

          if (item.isPrimary) {
            const primaryInner = (
              <>
                <span className="inline-flex h-11 w-11 -mt-5 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg shadow-blue-600/30 ring-4 ring-white transition-transform hover:bg-blue-700 active:scale-95">
                  <item.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="sr-only">{item.label}</span>
              </>
            );
            const primaryCls = "flex flex-col items-center justify-center py-1.5";
            if (item.href) {
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  prefetch={true}
                  onClick={item.onClick}
                  aria-label={item.label}
                  className={primaryCls}
                >
                  {primaryInner}
                </Link>
              );
            }
            return (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                aria-label={item.label}
                className={primaryCls}
              >
                {primaryInner}
              </button>
            );
          }

          const content = (
            <>
              <span
                className={cn(
                  "relative inline-flex h-7 w-11 items-center justify-center rounded-full transition-colors",
                  isActive ? "bg-blue-50" : "bg-transparent"
                )}
              >
                <item.icon className="h-4.5 w-4.5" aria-hidden="true" />
                {item.badge && item.badge > 0 ? (
                  <span className="absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                    {item.badge > 9 ? "9+" : item.badge}
                  </span>
                ) : null}
              </span>
              <span className="truncate">{item.label}</span>
            </>
          );

          const classes = cn(
            "flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition-colors",
            isActive ? "text-blue-600" : "text-slate-500 hover:text-slate-900"
          );

          if (item.href) {
            return (
              <Link
                key={item.key}
                href={item.href}
                prefetch={true}
                aria-current={isActive ? "page" : undefined}
                className={classes}
              >
                {content}
              </Link>
            );
          }

          return (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              aria-current={isActive ? "page" : undefined}
              className={classes}
            >
              {content}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/**
 * Mounted once in `src/app/dashboard/layout.tsx` so every doctor/staff page
 * automatically renders the mobile bottom navigation bar.
 */
export function DoctorMobileBottomNav() {
  const pathname = usePathname();
  const onPatientsPage = pathname.startsWith("/dashboard/patients");

  const items: BottomNavItem[] = [
    {
      key: "home",
      href: "/dashboard",
      label: "Home",
      icon: LayoutDashboard,
      active: pathname === "/dashboard",
    },
    {
      key: "patients",
      href: "/dashboard/patients",
      label: "Patients",
      icon: Users,
      active: onPatientsPage,
    },
    {
      key: "add-patient",
      label: "Add Patient",
      icon: Plus,
      isPrimary: true,
      href: onPatientsPage ? undefined : "/dashboard/patients?add=1",
      onClick: onPatientsPage
        ? () => {
            window.dispatchEvent(new CustomEvent("nivrog:open-add-patient"));
          }
        : undefined,
    },
    {
      key: "appointments",
      href: "/dashboard/appointments",
      label: "Appts",
      icon: CalendarDays,
      active: pathname.startsWith("/dashboard/appointments"),
    },
    {
      key: "followups",
      href: "/dashboard/followups",
      label: "Follow-ups",
      icon: Clock,
      active: pathname.startsWith("/dashboard/followups"),
    },
  ];

  return (
    <MobileBottomNav
      items={items}
      ariaLabel="Doctor portal mobile navigation"
      hiddenClass="lg:hidden"
    />
  );
}
