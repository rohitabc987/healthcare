import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/auth/session";
import { isDemoMode } from "@/lib/env";
import { DashboardShell } from "@/components/dashboard/shell";
import { DoctorMobileBottomNav } from "@/components/ui/mobile-bottom-nav";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSessionFromCookies();
  if (!session) redirect("/login");
  if (session.role === "patient") redirect("/patient-portal");
  if (session.role === "super_admin" && !session.clinicId) redirect("/admin");

  return (
    <>
      <DashboardShell
        demoMode={isDemoMode()}
        user={{
          userId: session.userId,
          fullName: session.fullName,
          email: session.email,
          role: session.role,
          clinicName: session.clinicName,
          clinicCode: session.clinicCode,
          isDemo: session.isDemo,
        }}
      >
        {children}
      </DashboardShell>
      <DoctorMobileBottomNav />
    </>
  );
}
