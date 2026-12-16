import { NextResponse } from "next/server";
import { sessionCookie } from "@/lib/auth";
export async function GET(request: Request) { const r=NextResponse.redirect(new URL("/login",request.url));r.cookies.delete(sessionCookie);return r; }
