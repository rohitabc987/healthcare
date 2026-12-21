import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { APP_BRAND } from "@/lib/constants";
import { signSessionToken, verifySessionToken } from "./crypto";
import type { SessionPayload } from "@/lib/types";

export const SESSION_COOKIE_NAME = `${APP_BRAND.slug}_session`;

export async function getSessionFromCookies(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function attachSessionCookie(response: NextResponse, payload: SessionPayload): void {
  const token = signSessionToken(payload);
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export function buildSessionPayload(params: Omit<SessionPayload, "exp">): SessionPayload {
  return {
    ...params,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
}
