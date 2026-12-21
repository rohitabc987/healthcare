import { NextResponse } from "next/server";
import type { UserRole } from "@/lib/constants";
import type { SessionPayload } from "@/lib/types";
import { getSessionFromCookies } from "./session";

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function requireSession(): Promise<SessionPayload> {
  const session = await getSessionFromCookies();
  if (!session) {
    throw new HttpError(401, "Authentication required.");
  }
  return session;
}

export function assertRole(session: SessionPayload, allowed: UserRole[]): void {
  if (!allowed.includes(session.role)) {
    throw new HttpError(403, "You do not have permission to perform this action.");
  }
}

export function requireClinicContext(session: SessionPayload): string {
  if (session.role === "super_admin" && session.clinicId) {
    return session.clinicId;
  }
  if (!session.clinicId) {
    throw new HttpError(403, "No authorized clinic is associated with this account.");
  }
  return session.clinicId;
}

export function assertClinicOwnership(
  session: SessionPayload,
  targetClinicId: string
): void {
  if (session.role === "super_admin") return;
  if (!session.clinicId || session.clinicId !== targetClinicId) {
    throw new HttpError(403, "Access denied: cross-clinic data access is prohibited.");
  }
}

export function canViewClinicalRecords(role: UserRole): boolean {
  return role === "doctor" || role === "clinic_owner" || role === "super_admin";
}

export function handleApiError(err: unknown) {
  if (err instanceof HttpError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  const message =
    err instanceof Error ? err.message : "An unexpected server error occurred.";
  return NextResponse.json({ error: message }, { status: 500 });
}
