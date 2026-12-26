import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/auth/session";
import {
  getCachedClinicAppointments,
  getCachedClinicDoctors,
  getCachedClinicPatients,
} from "@/lib/cache/server-loaders";
import { AppointmentsClient } from "./appointments-client";

export const dynamic = "force-dynamic";

export default async function AppointmentsPage() {
  const session = await getSessionFromCookies();
  if (!session) redirect("/login");
  if (!session.clinicId) redirect(session.role === "super_admin" ? "/admin" : "/login");

  const [{ appointments, callbacks }, patients, doctors] = await Promise.all([
    getCachedClinicAppointments(session.clinicId),
    getCachedClinicPatients(session.clinicId),
    getCachedClinicDoctors(session.clinicId),
  ]);

  return (
    <AppointmentsClient
      initialAppointments={appointments}
      initialCallbacks={callbacks.filter((cb) => cb.status === "pending")}
      initialPatients={patients}
      initialDoctors={doctors}
    />
  );
}
