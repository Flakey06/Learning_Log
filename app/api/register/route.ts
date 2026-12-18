import { NextResponse } from "next/server";
import { createUser } from "@/lib/db";
import { databaseErrorCode, isDuplicateKeyError } from "@/lib/database-error";
import { hashPassword, newSession, sessionCookie, sessionCookieOptions } from "@/lib/auth";

export async function POST(request:Request){
  const data=await request.formData();const username=String(data.get("username")||"").trim();const password=String(data.get("password")||"");
  if(!/^[a-zA-Z0-9_]{3,24}$/.test(username)||password.length<10)return NextResponse.redirect(new URL("/login?mode=register&error=validation",request.url),303);
  let user;
  try{user=await createUser(username,await hashPassword(password));}
  catch(error){
    console.error("Registration database error",error);
    const code=isDuplicateKeyError(error)?"exists":databaseErrorCode(error);
    return NextResponse.redirect(new URL(`/login?mode=register&error=${code}`,request.url),303);
  }
  try{const response=NextResponse.redirect(new URL("/connect-telegram",request.url),303);response.cookies.set(sessionCookie,await newSession(user.id),sessionCookieOptions());return response;}
  catch(error){
    console.error("Registration session error",error);
    return NextResponse.redirect(new URL(`/login?mode=register&error=${databaseErrorCode(error)}`,request.url),303);
  }
}
