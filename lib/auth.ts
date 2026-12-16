import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "learning_log_session";

function signature(value: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) return "";
  return createHmac("sha256", secret).update(value).digest("hex");
}

export function sessionValue() {
  const value = "authenticated";
  return `${value}.${signature(value)}`;
}

export async function isAuthenticated() {
  const token = (await cookies()).get(COOKIE_NAME)?.value ?? "";
  const expected = sessionValue();
  if (!token || token.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(token), Buffer.from(expected));
}

export const sessionCookie = COOKIE_NAME;
