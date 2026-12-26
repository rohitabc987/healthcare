import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/auth/session";
import { loadInitialAdminOverview } from "@/lib/cache/admin-loader";
import { AdminClient } from "./admin-client";

export const dynamic = "force-dynamic";

export default async function SuperAdminPage() {
  const session = await getSessionFromCookies();
  if (!session) redirect("/login");
  if (session.role !== "super_admin") {
    redirect(session.role === "patient" ? "/patient-portal" : "/dashboard");
  }

  const initialData = await loadInitialAdminOverview();
  return (
    <AdminClient
      initialData={initialData}
      currentUser={{
        fullName: session.fullName,
        role: session.role,
      }}
    />
  );
}
