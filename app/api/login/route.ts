import { NextResponse } from "next/server";
import { sessionCookie, sessionValue } from "@/lib/auth";

export async function POST(request: Request) {
  const data = await request.formData();
  if (!process.env.DASHBOARD_PASSWORD || data.get("password") !== process.env.DASHBOARD_PASSWORD) {
    return NextResponse.redirect(new URL("/login?error=1", request.url), 303);
  }
  const response = NextResponse.redirect(new URL("/", request.url), 303);
  response.cookies.set(sessionCookie, sessionValue(), { httpOnly:true, secure:process.env.NODE_ENV === "production", sameSite:"lax", maxAge:60*60*24*30, path:"/" });
  return response;
}
