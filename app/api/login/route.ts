import { NextResponse } from "next/server";
import { findUserWithPassword } from "@/lib/db";
import { newSession, sessionCookie, sessionCookieOptions, verifyPassword } from "@/lib/auth";

export async function POST(request: Request) {
  const data=await request.formData();const username=String(data.get("username")||"").trim().toLowerCase();const password=String(data.get("password")||"");
  const user=await findUserWithPassword(username);
  if(!user||!(await verifyPassword(password,user.password_hash)))return NextResponse.redirect(new URL("/login?error=invalid",request.url),303);
  const response = NextResponse.redirect(new URL("/", request.url), 303);
  response.cookies.set(sessionCookie,await newSession(user._id.toHexString()),sessionCookieOptions());
  return response;
}
