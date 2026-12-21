import { notFound } from "next/navigation";
import { APP_BRAND } from "@/lib/constants";

const LEGAL_PAGES: Record<string, { title: string; updated: string; sections: Array<{ h: string; p: string }> }> = {
  "privacy-policy": {
    title: "Privacy Policy",
    updated: "Draft v1.0 (Requires Legal Review Prior to Production Launch)",
    sections: [
      {
        h: "1. Overview",
        p: `${APP_BRAND.legalEntityName} operates ${APP_BRAND.name}, a multi-tenant healthcare coordination platform. This draft policy outlines how personal and administrative data are collected, segregated by clinic, and protected in alignment with India's Digital Personal Data Protection Act (DPDP Act) principles.`,
      },
      {
        h: "2. Data Minimization & Segregation",
        p: "Clinics only collect data necessary for patient registration, appointment coordination, consent tracking, and follow-up reminders. Patient records are strictly isolated per clinic and are never automatically merged across independent clinics.",
      },
      {
        h: "3. WhatsApp Communications",
        p: "WhatsApp is used strictly for administrative communication, appointment coordination, and generic reminders with patient consent. Detailed diagnostic reports and sensitive prescriptions must be accessed through secure access-controlled channels.",
      },
      {
        h: "4. Security Measures",
        p: "Data access is protected by role-based access control (RBAC), clinic-level row-level security policies (PostgreSQL RLS in production), encryption in transit (HTTPS/TLS), signed webhook validation, and audit logging.",
      },
    ],
  },
  terms: {
    title: "Terms & Conditions",
    updated: "Draft v1.0 (Requires Legal Review Prior to Production Launch)",
    sections: [
      {
        h: "1. Platform Scope",
        p: `${APP_BRAND.name} provides software tools for clinic operations, patient communication, appointment scheduling, follow-up reminders, and partner coordination. ${APP_BRAND.name} is not a hospital, clinic, laboratory, pharmacy, or medical practitioner.`,
      },
      {
        h: "2. Clinical Responsibility",
        p: "All medical advice, diagnoses, prescriptions, test authorizations, and treatment decisions remain exclusively with appropriately registered medical practitioners. The platform does not generate automated clinical diagnoses or alter medications.",
      },
      {
        h: "3. Authorized Partner Workflows",
        p: "Diagnostic laboratories and pharmacies listed on the platform must undergo verification of applicable licenses and accreditations. Prescription-only medicines require valid prescription verification by a licensed pharmacist prior to fulfilment.",
      },
    ],
  },
  "consent-policy": {
    title: "Consent Policy",
    updated: "Draft v1.0 (Requires Legal Review Prior to Production Launch)",
    sections: [
      {
        h: "1. Explicit Clinic Association",
        p: "When a patient scans a clinic's QR code, they are explicitly prompted to confirm connecting with that specific clinic before ongoing WhatsApp reminders are enabled.",
      },
      {
        h: "2. Per-Clinic Consent Tracking",
        p: "Communication consent is recorded independently for each clinic-patient relationship and channel (WhatsApp, SMS, email, data processing). Granting consent to one clinic does not grant consent to any other clinic.",
      },
      {
        h: "3. Right to Withdraw Consent",
        p: "Patients may withdraw WhatsApp communication consent at any time by replying STOP on WhatsApp, updating preferences in the optional patient portal, or requesting withdrawal at the clinic reception desk. Reminder processing automatically skips withdrawn records.",
      },
    ],
  },
  "data-retention": {
    title: "Data Retention & Deletion Policy",
    updated: "Draft v1.0 (Requires Legal Review Prior to Production Launch)",
    sections: [
      {
        h: "1. Retention Principles",
        p: "Administrative and clinical records are retained according to applicable Indian medical record guidelines and clinic-configured retention policies. Webhook payloads are redacted and retained solely for idempotency and troubleshooting.",
      },
      {
        h: "2. Soft Deletion & Export",
        p: "Authorized clinic owners and doctors may export clinic-scoped patient records in structured format where legally permitted. Deletion requests are handled in accordance with applicable statutory retention duties and DPDP Act requirements.",
      },
    ],
  },
  grievance: {
    title: "Contact & Grievance Redressal",
    updated: "Draft v1.0 (Requires Legal Review Prior to Production Launch)",
    sections: [
      {
        h: "1. Grievance Officer Details",
        p: `Name/Designation: ${APP_BRAND.grievanceOfficerName} · Entity: ${APP_BRAND.legalEntityName} · Email: ${APP_BRAND.grievanceEmail} · Support Phone: ${APP_BRAND.supportPhone} · Address: ${APP_BRAND.officeAddress}.`,
      },
      {
        h: "2. Resolution Process",
        p: "Please include the name of the associated clinic, your registered phone number (last 4 digits where possible), and a brief summary of your privacy, consent, or service concern. Do not send sensitive medical reports by unencrypted email.",
      },
    ],
  },
};

export default async function LegalDocumentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = LEGAL_PAGES[slug];
  if (!page) notFound();

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
        Draft policy prepared for DPDP Act readiness. Have qualified legal counsel review and finalize entity details before production launch.
      </div>
      <h1 className="mt-6 text-3xl font-bold tracking-tight text-slate-900">{page.title}</h1>
      <p className="mt-1 text-xs text-slate-500">{page.updated}</p>

      <div className="mt-8 space-y-6 rounded-2xl border border-slate-200 bg-white p-7">
        {page.sections.map((s) => (
          <section key={s.h}>
            <h2 className="text-base font-semibold text-slate-900">{s.h}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{s.p}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
