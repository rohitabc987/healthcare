import { NextResponse } from "next/server";
import { z } from "zod";
import { generateId } from "@/lib/auth/crypto";
import { commitStore, flushPilotDb, getStore, hydratePilotDb } from "@/lib/repositories";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

const schema = z.object({
  name: z.string().min(2).max(100),
  clinicName: z.string().max(120).optional(),
  city: z.string().max(60).optional(),
  phone: z.string().min(8).max(20),
  email: z.string().email().optional().or(z.literal("")),
  message: z.string().min(5).max(1000),
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`contact:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many submissions. Please try again later." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please check all required fields." },
      { status: 400 }
    );
  }

  await hydratePilotDb(["contact_inquiries"]);
  const db = getStore();
  const inquiry = {
    id: generateId(),
    name: parsed.data.name.trim(),
    clinic_name: parsed.data.clinicName?.trim() || null,
    city: parsed.data.city?.trim() || null,
    phone: parsed.data.phone.trim(),
    email: parsed.data.email?.trim() || null,
    message: parsed.data.message.trim(),
    status: "new" as const,
    created_at: new Date().toISOString(),
  };
  db.contact_inquiries.unshift(inquiry);
  commitStore();
  await flushPilotDb(["contact_inquiries"]);

  return NextResponse.json(
    { ok: true, id: inquiry.id, message: "Inquiry received. Our team will reach out shortly." },
    { status: 201 }
  );
}
