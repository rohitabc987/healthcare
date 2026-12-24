import { redirect } from "next/navigation";
import { canViewClinicalRecords } from "@/lib/auth/guards";
import { getSessionFromCookies } from "@/lib/auth/session";
import {
  getCachedClinicDoctors,
  getCachedClinicPatients,
  getClinicFollowupsForRole,
} from "@/lib/cache/server-loaders";
import { FollowupsClient } from "./followups-client";

export const dynamic = "force-dynamic";

export default async function FollowupsPage() {
  const session = await getSessionFromCookies();
  if (!session) redirect("/login");
  if (!session.clinicId) redirect(session.role === "super_admin" ? "/admin" : "/login");

  const [followups, patients, doctors] = await Promise.all([
    getClinicFollowupsForRole(session.clinicId, session.role),
    getCachedClinicPatients(session.clinicId),
    getCachedClinicDoctors(session.clinicId),
  ]);

  return (
    <FollowupsClient
      initialFollowups={followups}
      initialPatients={patients}
      initialDoctors={doctors}
      initialClinicalVisible={canViewClinicalRecords(session.role)}
    />
  );
}
