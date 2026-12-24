import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/auth/session";
import {
  getCachedClinicDoctors,
  getCachedClinicPatients,
} from "@/lib/cache/server-loaders";
import { PatientsClient } from "./patients-client";

export const dynamic = "force-dynamic";

export default async function PatientsPage() {
  const session = await getSessionFromCookies();
  if (!session) redirect("/login");
  if (!session.clinicId) redirect(session.role === "super_admin" ? "/admin" : "/login");

  const [patients, doctors] = await Promise.all([
    getCachedClinicPatients(session.clinicId),
    getCachedClinicDoctors(session.clinicId),
  ]);

  return <PatientsClient initialPatients={patients} initialDoctors={doctors} />;
}
