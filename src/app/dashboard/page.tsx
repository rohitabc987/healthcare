import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/auth/session";
import { loadClinicOverview } from "@/lib/cache/clinic-overview-loader";
import { OverviewClient } from "./overview-client";

export const dynamic = "force-dynamic";

export default async function ClinicOverviewPage() {
  const session = await getSessionFromCookies();
  if (!session) redirect("/login");
  if (session.role === "patient") redirect("/patient-portal");
  if (!session.clinicId) redirect("/admin");

  const initialData = await loadClinicOverview(session.clinicId, 10, 30);
  if (!initialData) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Clinic workspace not found. Please contact support.
      </div>
    );
  }

  return <OverviewClient initialData={initialData} />;
}
