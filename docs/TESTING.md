# Testing Documentation

## Running Automated Tests

```bash
npm test
```

The automated test suite (`tests/workflows.test.ts`) uses Node's built-in test runner (`node:test`) with `tsx` and runs against an isolated in-memory store (`DEMO_STORE_IN_MEMORY=1`).

### Covered Workflows
1. Parameterized brand constants & clinic QR URL generation
2. Salted scrypt password hashing & verification
3. HMAC session token signing & tamper rejection
4. Meta `X-Hub-Signature-256` webhook signature validation
5. QR-code onboarding clinic identification
6. Multi-clinic patient isolation (same phone visiting Clinic A & B never auto-merges)
7. Duplicate webhook event idempotency
8. Outbound reply + out-of-order status protection (`read` never downgraded to `delivered`)
9. Meta 24-hour customer service window enforcement
10. `STOP` consent withdrawal blocking outbound messages & reminders
11. Cross-clinic access denial guard
12. Receptionist clinical record restriction
13. Appointment overlap conflict detection
14. Follow-up scheduling & reminder queue creation
15. Automated due reminder processor with consent check

### Production Verification Still Required
- Live Meta WhatsApp Cloud API verification with real credentials, registered business number, and approved templates.
- Live Supabase PostgreSQL migration + RLS verification across multiple authenticated JWT sessions.
