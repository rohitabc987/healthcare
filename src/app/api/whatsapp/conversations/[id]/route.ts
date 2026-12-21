import { NextResponse } from "next/server";
import { z } from "zod";
import {
  assertClinicOwnership,
  assertRole,
  handleApiError,
  requireSession,
} from "@/lib/auth/guards";
import { commitStore, getStore } from "@/lib/repositories";
import { emitInboxEvent } from "@/lib/realtime/events";

const patchSchema = z.object({
  markRead: z.boolean().optional(),
  status: z.enum(["open", "resolved", "pending_clinic_confirm"]).optional(),
  internalNotes: z.string().max(2000).optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const { id } = await params;

    const db = getStore();
    const conv = db.conversations.find((c) => c.id === id);
    if (!conv) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }
    assertClinicOwnership(session, conv.clinic_id);

    const parsed = patchSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
    }

    if (parsed.data.markRead) conv.unread_count = 0;
    if (parsed.data.status) conv.status = parsed.data.status;
    if (parsed.data.internalNotes !== undefined) {
      conv.internal_notes = parsed.data.internalNotes;
    }
    conv.updated_at = new Date().toISOString();
    commitStore();

    emitInboxEvent({
      type: "conversation_updated",
      clinicId: conv.clinic_id,
      conversationId: conv.id,
      timestamp: conv.updated_at,
    });

    return NextResponse.json({ conversation: conv });
  } catch (err) {
    return handleApiError(err);
  }
}
