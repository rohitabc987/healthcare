import { NextResponse } from "next/server";
import QRCode from "qrcode";
import {
  assertRole,
  handleApiError,
  requireClinicContext,
  requireSession,
} from "@/lib/auth/guards";
import {
  buildClinicPrefillText,
  buildWhatsAppQrUrl,
} from "@/lib/constants";
import { getStore, hydratePilotDb } from "@/lib/repositories";

export async function GET() {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const clinicId = requireClinicContext(session);

    await hydratePilotDb(["clinics"]);
    const db = getStore();
    const clinic = db.clinics.find((c) => c.id === clinicId);
    if (!clinic) {
      return NextResponse.json({ error: "Clinic not found." }, { status: 404 });
    }

    const whatsappUrl = buildWhatsAppQrUrl(clinic.clinic_code);
    const prefillText = buildClinicPrefillText(clinic.clinic_code);
    const qrDataUrl = await QRCode.toDataURL(whatsappUrl, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 320,
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    });

    return NextResponse.json({
      clinicCode: clinic.clinic_code,
      clinicName: clinic.name,
      city: clinic.city,
      whatsappUrl,
      prefillText,
      qrDataUrl,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
