# Healthcare Platform (Default Brand: Caresolt)

> **Brand Parameterization:** The platform name is intentionally **not hardcoded**. Change `NEXT_PUBLIC_APP_NAME` in `.env.local` (or edit `src/lib/constants.ts`) to rename the entire application — navigation, metadata, legal pages, WhatsApp QR links, templates, and dashboards.

A multi-tenant, WhatsApp-first healthcare clinic retention and care coordination platform built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Firebase (Phone Auth OTP + Cloud Firestore + Storage)**, and the **official Meta WhatsApp Business Cloud API**.

All user authentication happens strictly by **Mobile Number + OTP** (no passwords).

---

## Key Capabilities

1. **Mobile Number + OTP Authentication (Firebase Phone Auth)** — Passwordless SMS OTP login & clinic registration for Super Admin, Clinic Owner, Doctor, Receptionist, and optional Patient Portal. Includes custom Firebase claims (`role`, `clinicId`) for Firestore/Storage rules isolation.
2. **Official WhatsApp Cloud API Integration** — `GET`/`POST /api/whatsapp/webhook` with `X-Hub-Signature-256` verification, idempotent webhook deduplication, `STOP` consent withdrawal, Meta 24h customer service window enforcement, clinic-specific QR code generator, and 3-panel real-time WhatsApp inbox.
3. **Clinic Operations & Marketplace** — Live KPI dashboard, clinic-scoped patient management, conflict-checked appointments, follow-up reminder queue, doctors & availability, mobile-based staff invites, diagnostic lab bookings, prescription-based pharmacy ordering, and Super Admin console.
4. **Firebase Rules & Indexes Included** — `firestore.rules`, `firestore.indexes.json`, `storage.rules`, and `firebase.json` ready to deploy.

---

## Demo Mode vs Production Mode

| Mode | When Active | Behaviour |
|---|---|---|
| **DEMO MODE** | Default when Firebase/Meta env vars are empty | Persists to `.data/demo-store.json`, enables live SSE inbox updates, clearly tags simulated records `DEMO`, and uses Demo OTP **`123456`** with listed demo mobile numbers. |
| **PRODUCTION MODE** | When Firebase & Meta env vars are configured | Uses Firebase Phone Auth SMS OTP, Cloud Firestore + Security Rules, Storage rules, and official Meta WhatsApp Cloud API. Demo simulation is disabled. |

> **Honesty Note:** Live Meta WhatsApp delivery and live Firebase SMS OTP/Firestore rules cannot be claimed verified until tested with your real Firebase project and Meta Business credentials.

---

## Local Quick Start

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000/login` and click any demo mobile number (OTP: `123456`) to explore every role.

## Step-by-Step Setup Guides
- **[WhatsApp → Firebase → Vercel Setup Guide](docs/DEPLOYMENT.md)**
- [REST API Documentation](docs/API.md)
- [Security & DPDP Checklist](docs/SECURITY.md)
- [Testing Documentation](docs/TESTING.md)

## Verification

```bash
npm run typecheck
npm test
npm run build
```
