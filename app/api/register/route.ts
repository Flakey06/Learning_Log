import { NextResponse } from "next/server";
import { createUser } from "@/lib/db";
import { hashPassword, newSession, sessionCookie, sessionCookieOptions } from "@/lib/auth";

export async function POST(request:Request){
  const data=await request.formData();const username=String(data.get("username")||"").trim();const password=String(data.get("password")||"");
  if(!/^[a-zA-Z0-9_]{3,24}$/.test(username)||password.length<10)return NextResponse.redirect(new URL("/login?mode=register&error=validation",request.url),303);
  try{const user=await createUser(username,await hashPassword(password));const response=NextResponse.redirect(new URL("/connect-telegram",request.url),303);response.cookies.set(sessionCookie,await newSession(user.id),sessionCookieOptions());return response;}
  catch{return NextResponse.redirect(new URL("/login?mode=register&error=exists",request.url),303);}
}
