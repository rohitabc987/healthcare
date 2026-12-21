# REST API Documentation

All authenticated endpoints enforce `HttpOnly` session authentication, role-based access control (RBAC), and strict server-side `clinic_id` isolation.

## Authentication (Mobile Number + OTP — Firebase Phone Auth)
- `POST /api/auth/otp/request` — Validates mobile number; issues a simulated OTP (`123456`) in Demo Mode or signals client to run Firebase Phone Auth SMS OTP in Production Mode.
- `POST /api/auth/otp/verify` — Verifies either a Firebase Phone Auth `idToken` (Production) or Demo OTP (Demo Mode), syncs Firebase custom claims (`role`, `clinicId`), and sets an `HttpOnly` session cookie.
- `POST /api/auth/logout` — Clear session cookie & log audit event.
- `POST /api/auth/register-clinic` — Create a new isolated clinic tenant, owner user, doctor profile, and unique `clinic_code` using a verified mobile number (no passwords).
- `GET /api/auth/me` — Current session & runtime mode.
- `POST /api/auth/login` — Returns `410 Gone` directing clients to Mobile OTP auth endpoints.

## WhatsApp Integration (Official Meta Cloud API)
- `GET /api/whatsapp/webhook` — Meta webhook subscription verification (`hub.mode`, `hub.verify_token`, `hub.challenge`).
- `POST /api/whatsapp/webhook` — Receives inbound messages and delivery/read/failure status events. Validates `X-Hub-Signature-256` against raw body; stores redacted events idempotently; returns `200` promptly.
- `POST /api/whatsapp/send` — Sends text (inside 24h window) or approved template messages (checks consent withdrawal + tenant ownership).
- `POST /api/whatsapp/simulate` — **Demo Mode only (disabled in Production)** to test inbound QR messages and delivery status updates.
- `GET /api/whatsapp/conversations` — 3-panel inbox data filtered by authenticated clinic.
- `PATCH /api/whatsapp/conversations/:id` — Mark read, update status, save internal staff notes.
- `GET /api/realtime/inbox` — Server-Sent Events stream for real-time clinic inbox updates in Demo Mode.

## Clinic Operations
- `GET /api/clinic/overview?days=30` — Real database KPIs, 7-day trend, follow-up breakdown, today's schedule.
- `GET /api/clinic/settings` | `PATCH /api/clinic/settings` — Clinic profile, reminder timing, overlap rule, optional dedicated `whatsapp_phone_number_id`.
- `GET /api/clinic/qr` — Generates clinic-specific WhatsApp QR code PNG data URL (`Hello <APP_BRAND.name> <CLINIC_CODE>`).
- `GET /api/patients` | `POST /api/patients` — Clinic-scoped patients (no cross-clinic auto-merge).
- `GET /api/patients/:id` | `PATCH /api/patients/:id` — Role-filtered profile (clinical notes hidden from receptionists).
- `PATCH /api/patients/:id/consent` — Grant or withdraw channel consent.
- `GET /api/patients/:id/export` — Authorised clinic-scoped JSON export (Doctors / Owners / Super Admin).
- `GET /api/doctors` | `POST /api/doctors` — Doctors and availability schedules.
- `GET /api/staff` | `POST /api/staff` | `PATCH /api/staff` — Owner-only staff invitations and activation/deactivation.
- `GET /api/appointments` | `POST /api/appointments` | `PATCH /api/appointments/:id` — Conflict-checked appointments with optional WhatsApp confirmation/cancellation templates.
- `GET /api/followups` | `POST /api/followups` | `PATCH /api/followups/:id` — Follow-ups with restricted `clinical_note`.
- `POST /api/followups/process-reminders` — Processes due reminders (authenticated staff or `Authorization: Bearer <CRON_SECRET>`). Skips withdrawn consent.

## Healthcare Marketplace & Super Admin
- `GET /api/labs` | `POST /api/labs` — Approved diagnostic laboratories & test catalogues.
- `GET /api/lab-orders` | `POST /api/lab-orders` | `PATCH /api/lab-orders/:id` — Lab bookings (requires clinical authorization confirmation where applicable).
- `GET /api/pharmacies` | `POST /api/pharmacies` — Approved licensed pharmacies.
- `GET /api/medicine-orders` | `POST /api/medicine-orders` | `PATCH /api/medicine-orders/:id` — Prescription-based medicine ordering.
- `GET /api/admin/overview` — Super Admin metrics, clinics, partners, users, inquiries, audit logs, env readiness checklist.
- `PATCH /api/admin/clinics/:id` — Activate, suspend, or deactivate a clinic (audited).
- `PATCH /api/admin/partners` — Approve or suspend lab/pharmacy partners.
- `GET /api/patient-portal` | `PATCH /api/patient-portal` — Optional patient portal & self-service consent toggle.
- `POST /api/contact` — Public website contact inquiry submission (rate limited).
