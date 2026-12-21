# Security & DPDP Readiness Checklist

> **Disclaimer:** This checklist prepares the codebase for security and Indian DPDP Act readiness. It does **not** certify legal or regulatory compliance. Engage qualified legal and security counsel before production launch.

## Implemented Controls
- [x] **Multi-tenant clinic isolation** enforced in server guards (`assertClinicOwnership`), Firebase custom claims (`role`, `clinicId`), and Firestore Security Rules (`firestore.rules`).
- [x] **Zero client-trusted `clinic_id`** — always resolved from authenticated session.
- [x] **No cross-clinic patient auto-merging** — separate `clinic_patients` and `patient_consents` rows per clinic.
- [x] **Role-based access control (RBAC)** — `receptionist` accounts are blocked from `clinical_note` and `prescriptions` fields (enforced in both API routes and `firestore.rules` / `storage.rules`).
- [x] **Mobile Number + OTP Authentication** — Firebase Phone Auth (`verifyIdToken`) in production; rate-limited single-use Demo OTP (`123456`) strictly restricted to Demo Mode.
- [x] **Session security** — HMAC-SHA256 signed `HttpOnly`, `SameSite=Lax`, `Secure` (production) cookies.
- [x] **WhatsApp webhook authentication** — `GET` token verification and `POST` `X-Hub-Signature-256` verification against raw body.
- [x] **Idempotent webhook processing** — `webhook_events.event_key` prevents duplicate processing.
- [x] **Server-only secrets** — Meta access tokens, app secrets, and Supabase service-role key are never prefixed `NEXT_PUBLIC_`.
- [x] **Consent & opt-out enforcement** — `STOP` keyword or portal/desk withdrawal blocks outbound reminders and messages.
- [x] **24-hour Meta messaging window enforcement** — requires approved templates outside 24h.
- [x] **Security headers** in `next.config.ts` (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `HSTS`, `Permissions-Policy`).
- [x] **Rate limiting** on login, clinic registration, password reset, and public contact form.
- [x] **Audit logging** for logins, clinic status changes, staff invites, consent changes, exports, orders, and outbound messages.

## Pre-Production Checklist (External)
- [ ] Replace `SESSION_SECRET` and `CRON_SECRET` with cryptographically random 32+ byte values.
- [ ] Enable Supabase Auth & run `0001_initial_schema.sql` and `0002_rls_policies.sql` (do **not** run `0003_seed_data.sql` in production).
- [ ] Create private Supabase Storage buckets for prescriptions & diagnostic reports (signed URLs only).
- [ ] Swap in-memory rate limiter for Redis/Upstash across serverless instances.
- [ ] Register official Meta WhatsApp Business number and get all templates in `src/lib/constants.ts` approved in Meta Business Manager.
- [ ] Have legal counsel finalize Privacy Policy, Terms, Consent Policy, Retention Policy, and Grievance Officer details.
- [ ] Verify NABL/state lab accreditations and retail drug licenses before approving partners.
