import { NextResponse } from "next/server";
import { destroyCurrentSession, sessionCookie } from "@/lib/auth";
export async function GET(request: Request) { await destroyCurrentSession();const r=NextResponse.redirect(new URL("/login",request.url));r.cookies.delete(sessionCookie);return r; }
