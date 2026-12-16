import { currentUser } from "@/lib/auth";
import { disconnectTelegram } from "@/lib/db";
import { NextResponse } from "next/server";
export async function POST(request:Request){const user=await currentUser();if(!user)return NextResponse.redirect(new URL("/login",request.url),303);await disconnectTelegram(user.id);return NextResponse.redirect(new URL("/connect-telegram",request.url),303);}
