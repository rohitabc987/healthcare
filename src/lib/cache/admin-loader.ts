import { FieldPath, type Firestore } from "firebase-admin/firestore";
import { CACHE_TAGS, cachedServerRead } from "@/lib/cache/server-cache";
import { getServerConfig } from "@/lib/env";
import { getFirebaseAdminDb } from "@/lib/firebase/admin";
import { getStore } from "@/lib/repositories";
import { getIstTodayKey, loadScalableAdminStats } from "@/lib/repositories/counters";
import type { ClinicRecord, ContactInquiryRecord, UserRecord } from "@/lib/types";

export const ADMIN_PAGE_SIZE = 10;

export type AdminPaginatedSection = "clinics" | "inquiries" | "users" | "audit";

export interface AdminClinicItem {
  id: string;
  clinic_code: string;
  name: string;
  organization_type?: "clinic" | "hospital";
  city: string;
  state?: string;
  address?: string;
  phone?: string;
  email?: string;
  specialization?: string;
  status: string;
  doctor_count?: number;
  patient_count: number;
  appointment_count: number;
  followup_count?: number;
  followups_today?: number;
  message_count: number;
  plan_name: string;
  subscription_status: string;
  created_at?: string;
}

export interface AdminUserItem {
  id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  role: string;
  clinic_name: string;
  is_active: boolean;
  is_demo?: boolean;
  last_login_at?: string | null;
}

export interface AdminInquiryItem {
  id: string;
  name: string;
  clinic_name: string | null;
  city: string | null;
  phone: string;
  email?: string | null;
  message: string;
  status?: string;
  created_at: string;
}

export interface AdminAuditItem {
  id: string;
  action: string;
  actor_role: string | null;
  entity_type: string;
  clinic_name: string | null;
  details: string;
  created_at: string;
}

export interface SectionPaging {
  hasMore: boolean;
  nextCursor: string | null;
}

export interface AdminOverviewPayload {
  appMode: string;
  whatsappMode: string;
  metrics: {
    totalClinics: number;
    totalDoctors?: number;
    totalPatients: number;
    totalAppointments: number;
    appointmentsToday?: number;
    totalFollowups?: number;
    followupsToday?: number;
    contactInquiries: number;
    newInquiries?: number;
  };
  clinics: AdminClinicItem[];
  users: AdminUserItem[];
  laboratories: Array<{
    id: string;
    name: string;
    city: string;
    license_number: string;
    approval_status: string;
  }>;
  pharmacies: Array<{
    id: string;
    name: string;
    city: string;
    drug_license_number: string;
    approval_status: string;
  }>;
  contactInquiries: AdminInquiryItem[];
  auditLogs: AdminAuditItem[];
  paging: Record<AdminPaginatedSection, SectionPaging>;
}

const STAFF_ROLES = ["super_admin", "clinic_owner", "doctor", "receptionist"];

async function resolveClinicNames(
  fsDb: Firestore,
  clinicIds: string[]
): Promise<Map<string, string>> {
  const uniqueIds = [...new Set(clinicIds.filter(Boolean))];
  if (uniqueIds.length === 0) return new Map();
  const docs = await fsDb.getAll(
    ...uniqueIds.map((id) => fsDb.collection("clinics").doc(id))
  );
  const map = new Map<string, string>();
  for (const d of docs) {
    if (d.exists) {
      map.set(d.id, String(d.data()?.name ?? "—"));
    }
  }
  return map;
}

function formatAuditItem(
  raw: {
    id: string;
    action: string;
    actor_role: string | null;
    entity_type: string;
    clinic_id?: string | null;
    entity_id?: string | null;
    metadata?: Record<string, unknown> | null;
    created_at: string;
  },
  clinicNameMap: Map<string, string>
): AdminAuditItem {
  const meta = raw.metadata && typeof raw.metadata === "object" ? raw.metadata : {};
  const metaClinicName =
    typeof meta.clinicName === "string" && meta.clinicName.trim()
      ? meta.clinicName.trim()
      : null;
  const clinicName =
    metaClinicName ?? (raw.clinic_id ? clinicNameMap.get(raw.clinic_id) ?? null : null);
  const clinicCode =
    typeof meta.clinicCode === "string" && meta.clinicCode.trim()
      ? meta.clinicCode.trim()
      : null;

  const parts: string[] = [];
  if (clinicName) {
    parts.push(clinicCode ? `${clinicName} (${clinicCode})` : clinicName);
  } else if (clinicCode) {
    parts.push(clinicCode);
  }

  if (
    typeof meta.previousStatus === "string" &&
    typeof meta.nextStatus === "string" &&
    meta.previousStatus !== meta.nextStatus
  ) {
    parts.push(`${meta.previousStatus} → ${meta.nextStatus}`);
  }
  if (Array.isArray(meta.changedFields) && meta.changedFields.length > 0) {
    parts.push(`Edited: ${meta.changedFields.join(", ")}`);
  }
  if (typeof meta.city === "string" && meta.city.trim()) {
    parts.push(meta.city.trim());
  }
  if (typeof meta.phone === "string" && meta.phone.trim()) {
    parts.push(`+${meta.phone.trim()}`);
  }
  if (parts.length === 0 && raw.entity_id) {
    parts.push(`ID: ${raw.entity_id.slice(0, 12)}`);
  }

  return {
    id: raw.id,
    action: raw.action,
    actor_role: raw.actor_role,
    entity_type: raw.entity_type,
    clinic_name: clinicName,
    details: parts.join(" · ") || "—",
    created_at: raw.created_at,
  };
}

function mapClinicWithStats(
  c: ClinicRecord,
  stats: Awaited<ReturnType<typeof loadScalableAdminStats>>["perClinic"][string] | undefined
): AdminClinicItem {
  return {
    ...c,
    doctor_count: stats?.doctors ?? 0,
    patient_count: stats?.patients ?? 0,
    appointment_count: stats?.appointments ?? 0,
    followup_count: stats?.followups ?? 0,
    followups_today: stats?.followupsToday ?? 0,
    message_count: 0,
    plan_name: "Pilot",
    subscription_status: "active",
  };
}

const getCachedProductionInitialAdmin = cachedServerRead(
  async () => {
    const fsDb = getFirebaseAdminDb();
    const fetchLimit = ADMIN_PAGE_SIZE + 1;

    // Fetch strictly first 10 docs per section + lightweight atomic counters!
    const [clinicsSnap, inquiriesSnap, auditSnap, staffUsersSnap] = await Promise.all([
      fsDb.collection("clinics").orderBy("created_at", "desc").limit(fetchLimit).get(),
      fsDb
        .collection("contact_inquiries")
        .orderBy("created_at", "desc")
        .limit(fetchLimit)
        .get(),
      fsDb.collection("audit_logs").orderBy("created_at", "desc").limit(fetchLimit).get(),
      fsDb
        .collection("users")
        .where("role", "in", STAFF_ROLES)
        .orderBy(FieldPath.documentId())
        .limit(fetchLimit)
        .get(),
    ]);

    const clinicHasMore = clinicsSnap.docs.length > ADMIN_PAGE_SIZE;
    const clinicDocs = clinicsSnap.docs.slice(0, ADMIN_PAGE_SIZE);
    const rawClinics = clinicDocs.map(
      (doc) => ({ ...doc.data(), id: doc.id }) as ClinicRecord
    );
    const clinicIds = rawClinics.map((c) => c.id);

    const inqHasMore = inquiriesSnap.docs.length > ADMIN_PAGE_SIZE;
    const inqDocs = inquiriesSnap.docs.slice(0, ADMIN_PAGE_SIZE);

    const auditHasMore = auditSnap.docs.length > ADMIN_PAGE_SIZE;
    const auditDocs = auditSnap.docs.slice(0, ADMIN_PAGE_SIZE);

    const userHasMore = staffUsersSnap.docs.length > ADMIN_PAGE_SIZE;
    const userDocs = staffUsersSnap.docs.slice(0, ADMIN_PAGE_SIZE);

    const stats = await loadScalableAdminStats(fsDb, clinicIds);

    const clinicNameMap = new Map(rawClinics.map((c) => [c.id, c.name]));
    const missingClinicIds = [
      ...userDocs.map((d) => d.data().clinic_id as string | undefined),
      ...auditDocs.map((d) => d.data().clinic_id as string | undefined),
    ].filter((cid): cid is string => Boolean(cid) && !clinicNameMap.has(cid!));
    if (missingClinicIds.length > 0) {
      const extraMap = await resolveClinicNames(fsDb, missingClinicIds);
      for (const [k, v] of extraMap.entries()) clinicNameMap.set(k, v);
    }

    const clinics = rawClinics.map((c) => mapClinicWithStats(c, stats.perClinic[c.id]));

    const users: AdminUserItem[] = userDocs.map((doc) => {
      const u = { ...doc.data(), id: doc.id } as UserRecord;
      return {
        id: u.id,
        full_name: u.full_name,
        email: u.email,
        phone: u.phone ?? null,
        role: u.role ?? "patient",
        clinic_name: u.clinic_id ? clinicNameMap.get(u.clinic_id) ?? "—" : "Platform",
        is_active: u.is_active,
        last_login_at: u.last_login_at,
      };
    });

    const contactInquiries: AdminInquiryItem[] = inqDocs.map(
      (doc) => ({ ...doc.data(), id: doc.id }) as ContactInquiryRecord
    );

    const auditLogs: AdminAuditItem[] = auditDocs.map((doc) => {
      const d = doc.data();
      return formatAuditItem(
        {
          id: doc.id,
          action: String(d.action ?? ""),
          actor_role: (d.actor_role as string | null) ?? null,
          entity_type: String(d.entity_type ?? ""),
          clinic_id: (d.clinic_id as string | null) ?? null,
          entity_id: (d.entity_id as string | null) ?? null,
          metadata: (d.metadata as Record<string, unknown> | null) ?? null,
          created_at: String(d.created_at ?? ""),
        },
        clinicNameMap
      );
    });

    return {
      metrics: {
        totalClinics: stats.global.totalClinics,
        totalDoctors: stats.global.totalDoctors,
        totalPatients: stats.global.totalPatients,
        totalAppointments: stats.global.totalAppointments,
        appointmentsToday: stats.today.appointments,
        totalFollowups: stats.global.totalFollowups,
        followupsToday: stats.today.followups,
        contactInquiries: stats.global.totalEnquiries,
        newInquiries: stats.global.pendingEnquiries,
      },
      clinics,
      users,
      laboratories: [],
      pharmacies: [],
      contactInquiries,
      auditLogs,
      paging: {
        clinics: {
          hasMore: clinicHasMore,
          nextCursor: clinicHasMore
            ? rawClinics[rawClinics.length - 1]?.created_at ?? null
            : null,
        },
        inquiries: {
          hasMore: inqHasMore,
          nextCursor: inqHasMore
            ? contactInquiries[contactInquiries.length - 1]?.created_at ?? null
            : null,
        },
        users: {
          hasMore: userHasMore,
          nextCursor: userHasMore ? users[users.length - 1]?.id ?? null : null,
        },
        audit: {
          hasMore: auditHasMore,
          nextCursor: auditHasMore
            ? auditLogs[auditLogs.length - 1]?.created_at ?? null
            : null,
        },
      },
    };
  },
  ["admin-overview-v3-paged"],
  () => [CACHE_TAGS.adminOverview()],
  120
);

function buildDemoInitialAdmin(): Omit<AdminOverviewPayload, "appMode" | "whatsappMode"> {
  const db = getStore();
  const todayIst = getIstTodayKey();

  const sortedClinics = [...db.clinics].sort((a, b) =>
    (b.created_at || "").localeCompare(a.created_at || "")
  );
  const clinicSlice = sortedClinics.slice(0, ADMIN_PAGE_SIZE);
  const clinics: AdminClinicItem[] = clinicSlice.map((c) => {
    const clinicFollowups = db.followups.filter((f) => f.clinic_id === c.id);
    return {
      ...c,
      doctor_count: db.doctors.filter((d) => d.clinic_id === c.id && d.is_active).length,
      patient_count: db.clinic_patients.filter((cp) => cp.clinic_id === c.id).length,
      appointment_count: db.appointments.filter((a) => a.clinic_id === c.id).length,
      followup_count: clinicFollowups.length,
      followups_today: clinicFollowups.filter(
        (f) => f.followup_date === todayIst && f.status !== "cancelled"
      ).length,
      message_count: 0,
      plan_name: "Pilot",
      subscription_status: "active",
    };
  });

  const staffUsers = db.users
    .filter((u) => {
      const role =
        u.role ?? db.user_roles.find((r) => r.user_id === u.id)?.role ?? "patient";
      return role !== "patient";
    })
    .sort((a, b) => a.id.localeCompare(b.id));
  const userSlice = staffUsers.slice(0, ADMIN_PAGE_SIZE);
  const users: AdminUserItem[] = userSlice.map((u) => {
    const role = db.user_roles.find((r) => r.user_id === u.id);
    const resolvedRole = u.role ?? role?.role ?? "patient";
    const resolvedClinicId = u.clinic_id ?? role?.clinic_id ?? null;
    return {
      id: u.id,
      full_name: u.full_name,
      email: u.email,
      phone: u.phone ?? null,
      role: resolvedRole,
      clinic_name: resolvedClinicId
        ? db.clinics.find((c) => c.id === resolvedClinicId)?.name ?? "—"
        : "Platform",
      is_active: u.is_active,
      last_login_at: u.last_login_at,
    };
  });

  const sortedInq = [...db.contact_inquiries].sort((a, b) =>
    (b.created_at || "").localeCompare(a.created_at || "")
  );
  const inqSlice = sortedInq.slice(0, ADMIN_PAGE_SIZE);

  const sortedAudit = [...db.audit_logs].sort((a, b) =>
    (b.created_at || "").localeCompare(a.created_at || "")
  );
  const auditSlice = sortedAudit.slice(0, ADMIN_PAGE_SIZE);
  const demoClinicNameMap = new Map(db.clinics.map((c) => [c.id, c.name]));

  return {
    metrics: {
      totalClinics: db.clinics.length,
      totalDoctors: db.doctors.filter((d) => d.is_active).length,
      totalPatients: db.patients.length,
      totalAppointments: db.appointments.length,
      appointmentsToday: db.appointments.filter(
        (a) =>
          a.appointment_date === todayIst &&
          a.status !== "cancelled" &&
          a.status !== "rejected"
      ).length,
      totalFollowups: db.followups.length,
      followupsToday: db.followups.filter(
        (f) => f.followup_date === todayIst && f.status !== "cancelled"
      ).length,
      contactInquiries: db.contact_inquiries.length,
      newInquiries: db.contact_inquiries.filter((i) => i.status !== "closed").length,
    },
    clinics,
    users,
    laboratories: db.laboratories,
    pharmacies: db.pharmacies,
    contactInquiries: inqSlice,
    auditLogs: auditSlice.map((l) => formatAuditItem(l, demoClinicNameMap)),
    paging: {
      clinics: {
        hasMore: sortedClinics.length > ADMIN_PAGE_SIZE,
        nextCursor:
          sortedClinics.length > ADMIN_PAGE_SIZE
            ? String(ADMIN_PAGE_SIZE)
            : null,
      },
      inquiries: {
        hasMore: sortedInq.length > ADMIN_PAGE_SIZE,
        nextCursor:
          sortedInq.length > ADMIN_PAGE_SIZE ? String(ADMIN_PAGE_SIZE) : null,
      },
      users: {
        hasMore: staffUsers.length > ADMIN_PAGE_SIZE,
        nextCursor:
          staffUsers.length > ADMIN_PAGE_SIZE ? String(ADMIN_PAGE_SIZE) : null,
      },
      audit: {
        hasMore: sortedAudit.length > ADMIN_PAGE_SIZE,
        nextCursor:
          sortedAudit.length > ADMIN_PAGE_SIZE ? String(ADMIN_PAGE_SIZE) : null,
      },
    },
  };
}

/**
 * Loads the initial Super Admin page (max 10 items per section).
 * Used directly by the Server Component `src/app/admin/page.tsx` AND by `GET /api/admin/overview`.
 */
export async function loadInitialAdminOverview(): Promise<AdminOverviewPayload> {
  const cfg = getServerConfig();
  const base =
    cfg.appMode === "production"
      ? await getCachedProductionInitialAdmin()
      : buildDemoInitialAdmin();

  return {
    appMode: cfg.appMode,
    whatsappMode: cfg.whatsappMode,
    ...base,
  };
}

/**
 * Cursor-paginated loader for "Show more" (+10 items) on any admin section.
 */
export async function loadMoreAdminSection(params: {
  section: AdminPaginatedSection;
  cursor: string;
  limit?: number;
}): Promise<{
  section: AdminPaginatedSection;
  items: unknown[];
  hasMore: boolean;
  nextCursor: string | null;
}> {
  const pageSize = Math.min(Math.max(params.limit ?? ADMIN_PAGE_SIZE, 1), 50);
  const cfg = getServerConfig();

  if (cfg.appMode !== "production") {
    const db = getStore();
    const todayIst = getIstTodayKey();
    const offset = Math.max(0, Number(params.cursor) || 0);

    if (params.section === "clinics") {
      const sorted = [...db.clinics].sort((a, b) =>
        (b.created_at || "").localeCompare(a.created_at || "")
      );
      const slice = sorted.slice(offset, offset + pageSize);
      const hasMore = offset + pageSize < sorted.length;
      const items = slice.map((c) => {
        const clinicFollowups = db.followups.filter((f) => f.clinic_id === c.id);
        return {
          ...c,
          doctor_count: db.doctors.filter((d) => d.clinic_id === c.id && d.is_active).length,
          patient_count: db.clinic_patients.filter((cp) => cp.clinic_id === c.id).length,
          appointment_count: db.appointments.filter((a) => a.clinic_id === c.id).length,
          followup_count: clinicFollowups.length,
          followups_today: clinicFollowups.filter(
            (f) => f.followup_date === todayIst && f.status !== "cancelled"
          ).length,
          message_count: 0,
          plan_name: "Pilot",
          subscription_status: "active",
        };
      });
      return {
        section: "clinics",
        items,
        hasMore,
        nextCursor: hasMore ? String(offset + pageSize) : null,
      };
    }

    if (params.section === "inquiries") {
      const sorted = [...db.contact_inquiries].sort((a, b) =>
        (b.created_at || "").localeCompare(a.created_at || "")
      );
      const items = sorted.slice(offset, offset + pageSize);
      const hasMore = offset + pageSize < sorted.length;
      return {
        section: "inquiries",
        items,
        hasMore,
        nextCursor: hasMore ? String(offset + pageSize) : null,
      };
    }

    if (params.section === "audit") {
      const sorted = [...db.audit_logs].sort((a, b) =>
        (b.created_at || "").localeCompare(a.created_at || "")
      );
      const demoClinicNameMap = new Map(db.clinics.map((c) => [c.id, c.name]));
      const items = sorted
        .slice(offset, offset + pageSize)
        .map((l) => formatAuditItem(l, demoClinicNameMap));
      const hasMore = offset + pageSize < sorted.length;
      return {
        section: "audit",
        items,
        hasMore,
        nextCursor: hasMore ? String(offset + pageSize) : null,
      };
    }

    const staffUsers = db.users
      .filter((u) => {
        const role =
          u.role ?? db.user_roles.find((r) => r.user_id === u.id)?.role ?? "patient";
        return role !== "patient";
      })
      .sort((a, b) => a.id.localeCompare(b.id));
    const items = staffUsers.slice(offset, offset + pageSize).map((u) => {
      const role = db.user_roles.find((r) => r.user_id === u.id);
      const resolvedRole = u.role ?? role?.role ?? "patient";
      const resolvedClinicId = u.clinic_id ?? role?.clinic_id ?? null;
      return {
        id: u.id,
        full_name: u.full_name,
        email: u.email,
        phone: u.phone ?? null,
        role: resolvedRole,
        clinic_name: resolvedClinicId
          ? db.clinics.find((c) => c.id === resolvedClinicId)?.name ?? "—"
          : "Platform",
        is_active: u.is_active,
        last_login_at: u.last_login_at,
      };
    });
    const hasMore = offset + pageSize < staffUsers.length;
    return {
      section: "users",
      items,
      hasMore,
      nextCursor: hasMore ? String(offset + pageSize) : null,
    };
  }

  // Production Firestore cursor query (fetches ONLY next pageSize + 1 docs!)
  const fsDb = getFirebaseAdminDb();
  const fetchLimit = pageSize + 1;

  if (params.section === "clinics") {
    const snap = await fsDb
      .collection("clinics")
      .orderBy("created_at", "desc")
      .startAfter(params.cursor)
      .limit(fetchLimit)
      .get();
    const hasMore = snap.docs.length > pageSize;
    const docs = snap.docs.slice(0, pageSize);
    const rawClinics = docs.map((d) => ({ ...d.data(), id: d.id }) as ClinicRecord);
    const stats = await loadScalableAdminStats(
      fsDb,
      rawClinics.map((c) => c.id)
    );
    const items = rawClinics.map((c) => mapClinicWithStats(c, stats.perClinic[c.id]));
    return {
      section: "clinics",
      items,
      hasMore,
      nextCursor: hasMore
        ? rawClinics[rawClinics.length - 1]?.created_at ?? null
        : null,
    };
  }

  if (params.section === "inquiries") {
    const snap = await fsDb
      .collection("contact_inquiries")
      .orderBy("created_at", "desc")
      .startAfter(params.cursor)
      .limit(fetchLimit)
      .get();
    const hasMore = snap.docs.length > pageSize;
    const docs = snap.docs.slice(0, pageSize);
    const items: AdminInquiryItem[] = docs.map(
      (d) => ({ ...d.data(), id: d.id }) as ContactInquiryRecord
    );
    return {
      section: "inquiries",
      items,
      hasMore,
      nextCursor: hasMore ? items[items.length - 1]?.created_at ?? null : null,
    };
  }

  if (params.section === "audit") {
    const snap = await fsDb
      .collection("audit_logs")
      .orderBy("created_at", "desc")
      .startAfter(params.cursor)
      .limit(fetchLimit)
      .get();
    const hasMore = snap.docs.length > pageSize;
    const docs = snap.docs.slice(0, pageSize);
    const clinicIds = docs
      .map((d) => d.data().clinic_id as string | undefined)
      .filter((cid): cid is string => Boolean(cid));
    const clinicNameMap = await resolveClinicNames(fsDb, clinicIds);
    const items: AdminAuditItem[] = docs.map((d) => {
      const data = d.data();
      return formatAuditItem(
        {
          id: d.id,
          action: String(data.action ?? ""),
          actor_role: (data.actor_role as string | null) ?? null,
          entity_type: String(data.entity_type ?? ""),
          clinic_id: (data.clinic_id as string | null) ?? null,
          entity_id: (data.entity_id as string | null) ?? null,
          metadata: (data.metadata as Record<string, unknown> | null) ?? null,
          created_at: String(data.created_at ?? ""),
        },
        clinicNameMap
      );
    });
    return {
      section: "audit",
      items,
      hasMore,
      nextCursor: hasMore ? items[items.length - 1]?.created_at ?? null : null,
    };
  }

  // users section (cursor = last user doc id)
  const snap = await fsDb
    .collection("users")
    .where("role", "in", STAFF_ROLES)
    .orderBy(FieldPath.documentId())
    .startAfter(params.cursor)
    .limit(fetchLimit)
    .get();
  const hasMore = snap.docs.length > pageSize;
  const docs = snap.docs.slice(0, pageSize);
  const clinicIds = docs
    .map((d) => d.data().clinic_id as string | undefined)
    .filter((cid): cid is string => Boolean(cid));
  const clinicNameMap = await resolveClinicNames(fsDb, clinicIds);
  const items: AdminUserItem[] = docs.map((doc) => {
    const u = { ...doc.data(), id: doc.id } as UserRecord;
    return {
      id: u.id,
      full_name: u.full_name,
      email: u.email,
      phone: u.phone ?? null,
      role: u.role ?? "patient",
      clinic_name: u.clinic_id ? clinicNameMap.get(u.clinic_id) ?? "—" : "Platform",
      is_active: u.is_active,
      last_login_at: u.last_login_at,
    };
  });
  return {
    section: "users",
    items,
    hasMore,
    nextCursor: hasMore ? items[items.length - 1]?.id ?? null : null,
  };
}
