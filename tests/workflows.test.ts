import assert from "node:assert/strict";
import crypto from "node:crypto";
import { describe, it, beforeEach } from "node:test";

process.env.DEMO_STORE_IN_MEMORY = "1";
process.env.WHATSAPP_MODE = "demo";
process.env.APP_MODE = "demo";

import { APP_BRAND, buildWhatsAppQrUrl } from "../src/lib/constants";
import {
  hashPassword,
  verifyPassword,
  verifyMetaWebhookSignature,
  signSessionToken,
  verifySessionToken,
} from "../src/lib/auth/crypto";
import {
  assertClinicOwnership,
  canViewClinicalRecords,
} from "../src/lib/auth/guards";
import {
  DEMO_OTP_CODE,
  createDemoOtpChallenge,
  verifyDemoOtpChallenge,
} from "../src/lib/auth/otp";
import { resetDemoStore, getStore } from "../src/lib/repositories";
import {
  extractClinicCodeFromText,
  processInboundWhatsAppMessage,
  processStatusUpdate,
  sendClinicWhatsAppMessage,
} from "../src/lib/services/whatsapp";
import {
  checkAppointmentOverlap,
  scheduleFollowupWithReminder,
  processDueFollowupReminders,
} from "../src/lib/services/operations";
import { addDaysIsoDate, todayIsoDate } from "../src/lib/utils";

describe("Healthcare Platform Critical Workflows (17 checks)", () => {
  beforeEach(() => {
    resetDemoStore();
  });

  it("1. Brand name is parameterized in constants.ts and used in QR links", () => {
    const url = buildWhatsAppQrUrl("KNP_AASTHA_101");
    assert.ok(url.includes("KNP_AASTHA_101"));
    assert.ok(url.includes(encodeURIComponent(APP_BRAND.name)));
  });

  it("2. Password hashing uses salted scrypt and verifies securely", () => {
    const hash = hashPassword("ClinicPass#2026");
    assert.ok(hash.startsWith("scrypt:"));
    assert.equal(verifyPassword("ClinicPass#2026", hash), true);
    assert.equal(verifyPassword("WrongPassword", hash), false);
  });

  it("3. Session tokens reject tampering", () => {
    const token = signSessionToken({
      userId: "u1",
      email: "doc@test.local",
      fullName: "Dr Test",
      role: "doctor",
      clinicId: "c1",
      clinicName: "Test Clinic",
      clinicCode: "TST_1",
      isDemo: true,
      exp: Date.now() + 60_000,
    });
    assert.equal(verifySessionToken(token)?.userId, "u1");
    assert.equal(verifySessionToken(`${token}x`), null);
  });

  it("4. Meta webhook HMAC-SHA256 signature validation works", () => {
    const secret = "test-meta-secret";
    const body = JSON.stringify({ object: "whatsapp_business_account" });
    const sig =
      "sha256=" + crypto.createHmac("sha256", secret).update(body).digest("hex");
    assert.equal(verifyMetaWebhookSignature(body, sig, secret), true);
    assert.equal(verifyMetaWebhookSignature(body, "sha256=deadbeef", secret), false);
    assert.equal(verifyMetaWebhookSignature(body, null, secret), false);
  });

  it("5. QR-code onboarding extracts clinic code and routes to correct clinic", async () => {
    const text = `Hello ${APP_BRAND.name} KNP_AASTHA_101`;
    assert.equal(extractClinicCodeFromText(text), "KNP_AASTHA_101");

    const res = await processInboundWhatsAppMessage(
      {
        waMessageId: "wamid.TEST_QR_001",
        fromPhone: "919900001122",
        recipientPhoneNumberId: "demo-phone",
        text,
        messageType: "text",
        timestampIso: new Date().toISOString(),
        profileName: "New Kanpur Patient",
        isDemo: true,
      },
      { signatureValid: true, rawPayload: { object: "whatsapp_business_account" } }
    );

    assert.equal(res.status, "processed");
    assert.equal(res.clinicId, "20000000-0000-0000-0000-000000000001");
  });

  it("6. Same phone visiting Clinic A and Clinic B creates SEPARATE clinic records (no auto-merge)", async () => {
    await processInboundWhatsAppMessage(
      {
        waMessageId: "wamid.ISO_A",
        fromPhone: "919911112222",
        recipientPhoneNumberId: "demo-phone",
        text: `Hello ${APP_BRAND.name} KNP_AASTHA_101`,
        messageType: "text",
        timestampIso: new Date().toISOString(),
        isDemo: true,
      },
      { signatureValid: true, rawPayload: {} }
    );
    await processInboundWhatsAppMessage(
      {
        waMessageId: "wamid.ISO_B",
        fromPhone: "919911112222",
        recipientPhoneNumberId: "demo-phone",
        text: `Hello ${APP_BRAND.name} VNS_KASHI_202`,
        messageType: "text",
        timestampIso: new Date().toISOString(),
        isDemo: true,
      },
      { signatureValid: true, rawPayload: {} }
    );

    const db = getStore();
    const linksA = db.clinic_patients.filter(
      (cp) =>
        cp.clinic_id === "20000000-0000-0000-0000-000000000001" &&
        db.patients.find((p) => p.id === cp.patient_id)?.phone === "919911112222"
    );
    const linksB = db.clinic_patients.filter(
      (cp) =>
        cp.clinic_id === "20000000-0000-0000-0000-000000000002" &&
        db.patients.find((p) => p.id === cp.patient_id)?.phone === "919911112222"
    );
    assert.equal(linksA.length, 1);
    assert.equal(linksB.length, 1);
    assert.notEqual(linksA[0].patient_id, linksB[0].patient_id);
  });

  it("7. Duplicate webhook event is safely ignored (idempotency)", async () => {
    const msg = {
      waMessageId: "wamid.DUP_CHECK_1",
      fromPhone: "919839112233",
      recipientPhoneNumberId: "demo-phone",
      text: "Hello again",
      messageType: "text" as const,
      timestampIso: new Date().toISOString(),
      isDemo: true,
    };
    const first = await processInboundWhatsAppMessage(msg, {
      signatureValid: true,
      rawPayload: {},
    });
    const second = await processInboundWhatsAppMessage(msg, {
      signatureValid: true,
      rawPayload: {},
    });
    assert.equal(first.status, "processed");
    assert.equal(second.status, "duplicate");
  });

  it("8. Outbound reply works inside 24h window and updates delivery status without regression", async () => {
    const sendRes = await sendClinicWhatsAppMessage({
      clinicId: "20000000-0000-0000-0000-000000000001",
      conversationId: "70000000-0000-0000-0000-000000000001",
      senderUserId: "00000000-0000-0000-0000-000000000004",
      senderRole: "receptionist",
      messageType: "text",
      body: "Your 11:00 AM slot is confirmed.",
      forceDemo: true,
    });
    assert.equal(sendRes.message.delivery_status, "sent");

    const waId = sendRes.message.wa_message_id!;
    processStatusUpdate(
      { waMessageId: waId, status: "read", timestampIso: new Date().toISOString(), isDemo: true },
      { signatureValid: true, rawPayload: {} }
    );
    // Late out-of-order "delivered" event must NOT downgrade "read"
    processStatusUpdate(
      { waMessageId: waId, status: "delivered", timestampIso: new Date().toISOString(), isDemo: true },
      { signatureValid: true, rawPayload: {} }
    );

    const updated = getStore().messages.find((m) => m.id === sendRes.message.id);
    assert.equal(updated?.delivery_status, "read");
  });

  it("9. Free-form text outside Meta 24h window is blocked", async () => {
    await assert.rejects(
      () =>
        sendClinicWhatsAppMessage({
          clinicId: "20000000-0000-0000-0000-000000000001",
          conversationId: "70000000-0000-0000-0000-000000000002", // seeded 26h ago
          senderUserId: "00000000-0000-0000-0000-000000000004",
          senderRole: "receptionist",
          messageType: "text",
          body: "Should fail outside 24h",
          forceDemo: true,
        }),
      /24-hour/
    );
  });

  it("10. STOP reply withdraws consent and blocks outbound messages & reminders", async () => {
    await processInboundWhatsAppMessage(
      {
        waMessageId: "wamid.STOP_001",
        fromPhone: "919839112233",
        recipientPhoneNumberId: "demo-phone",
        text: "STOP",
        messageType: "text",
        timestampIso: new Date().toISOString(),
        isDemo: true,
      },
      { signatureValid: true, rawPayload: {} }
    );

    await assert.rejects(
      () =>
        sendClinicWhatsAppMessage({
          clinicId: "20000000-0000-0000-0000-000000000001",
          conversationId: "70000000-0000-0000-0000-000000000001",
          senderUserId: "00000000-0000-0000-0000-000000000004",
          senderRole: "receptionist",
          messageType: "template",
          templateName: "followup_reminder_v2",
          body: "Test",
          forceDemo: true,
        }),
      /withdrawn/
    );

    const reminderResult = await processDueFollowupReminders({
      clinicId: "20000000-0000-0000-0000-000000000001",
      actorUserId: "00000000-0000-0000-0000-000000000002",
      actorRole: "clinic_owner",
    });
    assert.ok(reminderResult.skippedNoConsent >= 1);
  });

  it("11. Cross-clinic data access is strictly denied by guard", () => {
    const clinicASession = {
      userId: "u-a",
      email: "a@demo.local",
      fullName: "Owner A",
      role: "clinic_owner" as const,
      clinicId: "20000000-0000-0000-0000-000000000001",
      clinicName: "Clinic A",
      clinicCode: "KNP_A",
      isDemo: true,
      exp: Date.now() + 60_000,
    };
    assert.throws(() =>
      assertClinicOwnership(clinicASession, "20000000-0000-0000-0000-000000000002")
    );
  });

  it("12. Receptionist cannot view restricted clinical records", () => {
    assert.equal(canViewClinicalRecords("receptionist"), false);
    assert.equal(canViewClinicalRecords("doctor"), true);
    assert.equal(canViewClinicalRecords("clinic_owner"), true);
    assert.equal(canViewClinicalRecords("super_admin"), true);
  });

  it("13. Appointment overlap detection blocks double-booking for the same doctor", () => {
    const conflict = checkAppointmentOverlap({
      clinicId: "20000000-0000-0000-0000-000000000001",
      doctorId: "50000000-0000-0000-0000-000000000001",
      appointmentDate: todayIsoDate(),
      startTime: "11:05",
      endTime: "11:20",
    });
    assert.ok(conflict !== null);
  });

  it("14. Follow-up scheduling creates a queued WhatsApp reminder", () => {
    const beforeCount = getStore().followup_reminders.length;
    const fu = scheduleFollowupWithReminder({
      clinicId: "20000000-0000-0000-0000-000000000001",
      patientId: "60000000-0000-0000-0000-000000000001",
      doctorId: "50000000-0000-0000-0000-000000000001",
      followupDate: addDaysIsoDate(todayIsoDate(), 7),
      reasonSummary: "Routine review",
      createdBy: "00000000-0000-0000-0000-000000000002",
    });
    assert.ok(fu.id);
    // Dual reminder engine schedules 1-day-before + due-date reminders
    assert.equal(getStore().followup_reminders.length, beforeCount + 2);
  });

  it("15. Reminder processor sends due reminders when consent is granted", async () => {
    const result = await processDueFollowupReminders({
      clinicId: "20000000-0000-0000-0000-000000000001",
      actorUserId: "00000000-0000-0000-0000-000000000002",
      actorRole: "clinic_owner",
    });
    assert.ok(result.sentCount >= 1);
  });

  it("16. Mobile OTP challenge accepts valid OTP and rejects wrong OTP", () => {
    const challenge = createDemoOtpChallenge("+91 98390 01101");
    assert.equal(challenge.phone, "919839001101");
    assert.equal(verifyDemoOtpChallenge("9839001101", "000000").valid, false);
    assert.equal(verifyDemoOtpChallenge("9839001101", DEMO_OTP_CODE).valid, true);
    // Single-use: reusing the same challenge fails
    assert.equal(verifyDemoOtpChallenge("9839001101", DEMO_OTP_CODE).valid, false);
  });

  it("17. Demo seed accounts all have normalized mobile numbers for OTP login", () => {
    const users = getStore().users;
    for (const user of users) {
      assert.ok(user.phone && user.phone.length >= 10, `Missing phone for ${user.full_name}`);
    }
  });
});
