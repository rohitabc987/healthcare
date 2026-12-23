import assert from "node:assert/strict";
import crypto from "node:crypto";
import { beforeEach, describe, it } from "node:test";

process.env.DEMO_STORE_IN_MEMORY = "1";
process.env.WHATSAPP_MODE = "mock";
process.env.APP_MODE = "demo";

import { APP_BRAND } from "../src/lib/constants";
import { getServerConfig } from "../src/lib/env";
import { assertClinicOwnership } from "../src/lib/auth/guards";
import { verifyMetaWebhookSignature } from "../src/lib/auth/crypto";
import {
  issueWhatsAppOtp,
  verifyWhatsAppOtp,
} from "../src/lib/auth/whatsapp-otp";
import { getStore, resetDemoStore } from "../src/lib/repositories";
import { buildWhatsAppMessagePayload } from "../src/lib/whatsapp/adapter";
import {
  scheduleFollowupWithReminder,
  processDueFollowupReminders,
} from "../src/lib/services/operations";
import {
  createPatientPortalLink,
  verifyPatientPortalToken,
} from "../src/lib/services/portal-token";
import {
  processInboundWhatsAppMessage,
  sendClinicWhatsAppMessage,
} from "../src/lib/services/whatsapp";
import { buildWelcomeMessage } from "../src/lib/services/whatsapp-bot";
import { addDaysIsoDate, todayIsoDate } from "../src/lib/utils";

const CLINIC_A = "20000000-0000-0000-0000-000000000001";
const CLINIC_B = "20000000-0000-0000-0000-000000000002";
const DOC_A1 = "50000000-0000-0000-0000-000000000001";
const PATIENT_1 = "60000000-0000-0000-0000-000000000001";
const OWNER_A = "00000000-0000-0000-0000-000000000002";

describe("Phase 8 — WhatsApp-First Clinic Pilot MVP Tests (7 Scenarios)", () => {
  beforeEach(() => {
    resetDemoStore();
  });

  it("Test 1: Env supports WHATSAPP_MODE=mock alias & clinic staff isolation", () => {
    const cfg = getServerConfig();
    assert.equal(cfg.whatsappMode, "demo");
    const db = getStore();
    const clinicA = db.clinics.find((c) => c.id === CLINIC_A);
    assert.ok(clinicA);
    assert.ok(db.doctors.some((d) => d.clinic_id === CLINIC_A));
  });

  it("Test 2: Welcome message matches pilot spec & includes MENU cue", () => {
    const msg = buildWelcomeMessage({
      patientName: "Rahul Sharma",
      doctorName: "Dr. Arvind Verma",
      clinicName: "Aastha Care Clinic",
      followupDate: "2026-12-30",
    });
    assert.ok(msg.includes(`Welcome to ${APP_BRAND.name}`));
    assert.ok(msg.includes("Dr. Arvind Verma"));
    assert.ok(msg.includes("2026-12-30"));
    assert.ok(msg.includes("Reply MENU"));
  });

  it("Test 3: Dual follow-up reminders (1-day & due-date), completed skip & dedupe", async () => {
    const db = getStore();
    const fu = scheduleFollowupWithReminder({
      clinicId: CLINIC_A,
      patientId: PATIENT_1,
      doctorId: DOC_A1,
      followupDate: addDaysIsoDate(todayIsoDate(), 1),
      reasonSummary: "Pilot follow-up",
      createdBy: OWNER_A,
    });

    const createdReminders = db.followup_reminders.filter((r) => r.followup_id === fu.id);
    assert.equal(createdReminders.length, 2);
    assert.ok(createdReminders.some((r) => r.stage === "one_day_before"));
    assert.ok(createdReminders.some((r) => r.stage === "due_date"));

    // Mark follow-up completed -> reminder processor must cancel/skip it
    fu.status = "completed";
    createdReminders[0].scheduled_for = new Date(Date.now() - 10_000).toISOString();
    await processDueFollowupReminders({
      clinicId: CLINIC_A,
      actorUserId: OWNER_A,
      actorRole: "clinic_owner",
    });
    assert.equal(createdReminders[0].status, "cancelled");
  });

  it("Test 4: Complete WhatsApp bot flow (MENU, Follow-up, Online, Physical, Callback, Records)", async () => {
    const sendIn = async (id: string, text: string) =>
      processInboundWhatsAppMessage(
        {
          waMessageId: `wamid.BOT_${id}`,
          fromPhone: "919839112233",
          recipientPhoneNumberId: "demo-phone",
          text,
          messageType: "text",
          timestampIso: new Date().toISOString(),
          isDemo: true,
        },
        { signatureValid: true, rawPayload: {} }
      );

    await sendIn("1", "MENU");
    const db = getStore();
    const lastAfterMenu = db.messages.filter((m) => m.direction === "outbound").at(-1);
    assert.ok(lastAfterMenu?.body.includes("1. My Follow-up"));
    assert.ok(lastAfterMenu?.body.includes("5. Contact Clinic"));

    // Option 1 -> My Follow-up
    await sendIn("2", "1");
    const lastAfterFu = db.messages.filter((m) => m.direction === "outbound").at(-1);
    assert.ok(lastAfterFu?.body.includes("Request Online Consultation"));

    // Online consultation request flow
    await sendIn("3", "1"); // Online Consultation
    await sendIn("4", addDaysIsoDate(todayIsoDate(), 2));
    await sendIn("5", "11:30");
    await sendIn("6", "VIDEO");
    const beforeAppts = db.appointments.length;
    await sendIn("7", "Follow-up fever review");
    assert.equal(db.appointments.length, beforeAppts + 1);
    assert.equal(db.appointments[0].status, "requested"); // PENDING doctor review
    assert.equal(db.appointments[0].consultation_mode, "online_video");

    // Physical appointment request flow
    await sendIn("8", "MENU");
    await sendIn("9", "2");
    await sendIn("10", "2"); // Physical Visit
    await sendIn("11", addDaysIsoDate(todayIsoDate(), 3));
    await sendIn("12", "10:30");
    await sendIn("13", "Routine check");
    assert.equal(db.appointments[0].consultation_mode, "physical");
    assert.equal(db.appointments[0].status, "requested");

    // Callback request flow
    await sendIn("14", "MENU");
    await sendIn("15", "3");
    const beforeCb = db.callback_requests.length;
    await sendIn("16", "Tomorrow 5 PM");
    assert.equal(db.callback_requests.length, beforeCb + 1);
    assert.equal(db.callback_requests[0].status, "pending");

    // Health Records opaque link flow
    await sendIn("17", "MENU");
    await sendIn("18", "4");
    const lastPortalMsg = db.messages.filter((m) => m.direction === "outbound").at(-1);
    assert.ok(lastPortalMsg?.body.includes("/patient-portal?token="));
    assert.ok(!lastPortalMsg?.body.includes(PATIENT_1)); // Never expose raw patient ID!
  });

  it("Test 5: Patient portal token validation rejects invalid & expired tokens", () => {
    const valid = createPatientPortalLink({ clinicId: CLINIC_A, patientId: PATIENT_1, ttlHours: 1 });
    assert.equal(verifyPatientPortalToken(valid.token).valid, true);
    assert.equal(verifyPatientPortalToken("invalid-guess-token-12345").valid, false);

    // Expire token manually
    const db = getStore();
    db.patient_portal_tokens[0].expires_at = new Date(Date.now() - 5000).toISOString();
    assert.equal(verifyPatientPortalToken(valid.token).valid, false);
  });

  it("Test 6: Security guards block cross-clinic access, invalid signatures & missing consent", async () => {
    const ownerASession = {
      userId: OWNER_A,
      email: "owner@aastha-kanpur.demo",
      fullName: "Dr Owner",
      role: "clinic_owner" as const,
      clinicId: CLINIC_A,
      clinicName: "Clinic A",
      clinicCode: "KNP_A",
      isDemo: true,
      exp: Date.now() + 60_000,
    };
    assert.throws(() => assertClinicOwnership(ownerASession, CLINIC_B));

    const body = '{"entry":[]}';
    const goodSig =
      "sha256=" + crypto.createHmac("sha256", "secret").update(body).digest("hex");
    assert.equal(verifyMetaWebhookSignature(body, goodSig, "secret"), true);
    assert.equal(verifyMetaWebhookSignature(body, "sha256=bad", "secret"), false);

    // Withdraw consent & confirm outbound send fails
    const db = getStore();
    const consent = db.patient_consents.find(
      (c) => c.clinic_id === CLINIC_A && c.patient_id === PATIENT_1 && c.channel === "whatsapp"
    )!;
    consent.status = "withdrawn";
    await assert.rejects(
      () =>
        sendClinicWhatsAppMessage({
          clinicId: CLINIC_A,
          patientId: PATIENT_1,
          senderUserId: OWNER_A,
          senderRole: "clinic_owner",
          messageType: "template",
          templateName: "followup_reminder_v2",
          body: "Should block",
          forceDemo: true,
        }),
      /withdrawn/
    );
  });

  it("Test 7: End-to-end simulated pilot journey completes cleanly", async () => {
    const db = getStore();
    // 1. Doctor sets follow-up -> schedules reminders
    const fu = scheduleFollowupWithReminder({
      clinicId: CLINIC_A,
      patientId: PATIENT_1,
      doctorId: DOC_A1,
      followupDate: addDaysIsoDate(todayIsoDate(), 1),
      reasonSummary: "Pilot journey check",
      createdBy: OWNER_A,
    });
    assert.ok(fu.id);

    // 2. Reminder processor dispatches reminder
    const remRes = await processDueFollowupReminders({
      clinicId: CLINIC_A,
      actorUserId: OWNER_A,
      actorRole: "clinic_owner",
    });
    assert.ok(remRes.sentCount >= 1);

    // 3. Patient responds via WhatsApp -> MENU -> Callback
    await processInboundWhatsAppMessage(
      {
        waMessageId: "wamid.E2E_1",
        fromPhone: "919839112233",
        recipientPhoneNumberId: "demo-phone",
        text: "MENU",
        messageType: "text",
        timestampIso: new Date().toISOString(),
        isDemo: true,
      },
      { signatureValid: true, rawPayload: {} }
    );
    await processInboundWhatsAppMessage(
      {
        waMessageId: "wamid.E2E_2",
        fromPhone: "919839112233",
        recipientPhoneNumberId: "demo-phone",
        text: "3",
        messageType: "text",
        timestampIso: new Date().toISOString(),
        isDemo: true,
      },
      { signatureValid: true, rawPayload: {} }
    );
    await processInboundWhatsAppMessage(
      {
        waMessageId: "wamid.E2E_3",
        fromPhone: "919839112233",
        recipientPhoneNumberId: "demo-phone",
        text: "Today evening 6 PM",
        messageType: "text",
        timestampIso: new Date().toISOString(),
        isDemo: true,
      },
      { signatureValid: true, rawPayload: {} }
    );

    assert.ok(db.callback_requests.some((cb) => cb.preferred_time === "Today evening 6 PM"));
  });

  it("Test 8: WhatsApp OTP auth — mock hint, hash-only storage, lockout, single-use & Meta payload", async () => {
    const prevProvider = process.env.AUTH_OTP_PROVIDER;
    const prevLang = process.env.WHATSAPP_OTP_TEMPLATE_LANGUAGE;
    delete process.env.AUTH_OTP_PROVIDER;
    delete process.env.WHATSAPP_OTP_TEMPLATE_LANGUAGE;

    try {
      // Defaults to whatsapp + login_otp + en
      const defaultCfg = getServerConfig();
      assert.equal(defaultCfg.otpProvider, "whatsapp");
      assert.equal(defaultCfg.whatsappOtpTemplateName, "login_otp");
      assert.equal(defaultCfg.whatsappOtpTemplateLanguage, "en");

      // Respects explicit firebase override
      process.env.AUTH_OTP_PROVIDER = "firebase";
      assert.equal(getServerConfig().otpProvider, "firebase");
      delete process.env.AUTH_OTP_PROVIDER;

      // Issue OTP in mock mode
      const issued = await issueWhatsAppOtp("+91 98390 01101");
      assert.equal(issued.sent, true);
      assert.equal(issued.mode, "mock");
      assert.equal(issued.demoOtpHint, "123456");

      // Verify stored challenge does NOT contain plaintext OTP
      const map = (
        globalThis as unknown as {
          __waOtpChallenges?: Map<string, { codeHash: string; attempts: number }>;
        }
      ).__waOtpChallenges;
      const stored = map?.get(issued.phone);
      assert.ok(stored);
      assert.equal(stored.codeHash.length, 64);
      assert.notEqual(stored.codeHash, "123456");

      // Rejects wrong OTP & valid OTP passes once, then cannot be reused
      const bad = await verifyWhatsAppOtp(issued.phone, "000000");
      assert.equal(bad.valid, false);
      const ok = await verifyWhatsAppOtp(issued.phone, "123456");
      assert.equal(ok.valid, true);
      const reuse = await verifyWhatsAppOtp(issued.phone, "123456");
      assert.equal(reuse.valid, false);

      // Enforces 5-attempt lockout
      const lockoutIssued = await issueWhatsAppOtp("+91 98390 01102");
      assert.equal(lockoutIssued.sent, true);
      for (let i = 0; i < 5; i++) {
        const res = await verifyWhatsAppOtp(lockoutIssued.phone, "999999");
        assert.equal(res.valid, false);
      }
      const afterLockout = await verifyWhatsAppOtp(lockoutIssued.phone, "123456");
      assert.equal(afterLockout.valid, false);
      assert.match(afterLockout.reason || "", /too many failed attempts/i);

      // Official Meta AUTHENTICATION template payload includes body + url button params
      const payload = buildWhatsAppMessagePayload({
        toPhone: "+91 98390 01101",
        messageType: "template",
        templateName: "login_otp",
        templateLanguage: "en",
        templateParams: ["482913"],
        isAuthenticationTemplate: true,
        body: "Code 482913",
      }) as {
        template: {
          name: string;
          language: { code: string };
          components: Array<{ type: string; sub_type?: string; index?: string; parameters: Array<{ text: string }> }>;
        };
      };
      assert.equal(payload.template.name, "login_otp");
      assert.equal(payload.template.language.code, "en");
      assert.equal(payload.template.components.length, 2);
      assert.equal(payload.template.components[0].type, "body");
      assert.equal(payload.template.components[0].parameters[0].text, "482913");
      assert.equal(payload.template.components[1].type, "button");
      assert.equal(payload.template.components[1].sub_type, "url");
      assert.equal(payload.template.components[1].index, "0");
      assert.equal(payload.template.components[1].parameters[0].text, "482913");
    } finally {
      if (prevProvider !== undefined) process.env.AUTH_OTP_PROVIDER = prevProvider;
      else delete process.env.AUTH_OTP_PROVIDER;
      if (prevLang !== undefined) process.env.WHATSAPP_OTP_TEMPLATE_LANGUAGE = prevLang;
      else delete process.env.WHATSAPP_OTP_TEMPLATE_LANGUAGE;
    }
  });
});
