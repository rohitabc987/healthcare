import { generateId } from "@/lib/auth/crypto";
import { commitStore, getStore } from "@/lib/repositories";
import type { AuditLogRecord } from "@/lib/types";

export function recordAuditLog(input: {
  actorUserId: string | null;
  actorRole: string | null;
  clinicId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}): AuditLogRecord {
  const db = getStore();
  const entry: AuditLogRecord = {
    id: generateId(),
    actor_user_id: input.actorUserId,
    actor_role: input.actorRole,
    clinic_id: input.clinicId,
    action: input.action,
    entity_type: input.entityType,
    entity_id: input.entityId ?? null,
    metadata: input.metadata ?? {},
    ip_address: input.ipAddress ?? null,
    created_at: new Date().toISOString(),
  };
  db.audit_logs.unshift(entry);
  if (db.audit_logs.length > 500) {
    db.audit_logs.length = 500;
  }
  commitStore();
  return entry;
}
