import { NextResponse } from "next/server";
import { z } from "zod";
import { assertRole, handleApiError, requireSession } from "@/lib/auth/guards";
import { commitStore, getStore } from "@/lib/repositories";
import { recordAuditLog } from "@/lib/services/audit";

const schema = z.object({
  partnerType: z.enum(["laboratory", "pharmacy"]),
  partnerId: z.string().min(1),
  approvalStatus: z.enum(["pending", "approved", "suspended"]),
});

export async function PATCH(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["super_admin"]);

    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid partner update." }, { status: 400 });
    }

    const db = getStore();
    const target =
      parsed.data.partnerType === "laboratory"
        ? db.laboratories.find((l) => l.id === parsed.data.partnerId)
        : db.pharmacies.find((p) => p.id === parsed.data.partnerId);

    if (!target) {
      return NextResponse.json({ error: "Partner not found." }, { status: 404 });
    }

    target.approval_status = parsed.data.approvalStatus;
    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId: null,
      action: `${parsed.data.partnerType}.${parsed.data.approvalStatus}`,
      entityType: parsed.data.partnerType,
      entityId: target.id,
    });
    commitStore();
    return NextResponse.json({ partner: target });
  } catch (err) {
    return handleApiError(err);
  }
}
