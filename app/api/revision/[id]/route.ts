import { currentUser } from "@/lib/auth";
import { markEntryRevised } from "@/lib/db";
import { NextResponse } from "next/server";

export async function POST(request:Request,{params}:{params:Promise<{id:string}>}) {
  const user=await currentUser();if(!user)return NextResponse.redirect(new URL("/login",request.url),303);
  await markEntryRevised(user.id,(await params).id);
  const appUrl=new URL(request.url);
  const referer=request.headers.get("referer");
  const returnUrl=referer?new URL(referer):new URL("/",appUrl);
  if(returnUrl.origin!==appUrl.origin) returnUrl.href=new URL("/",appUrl).href;
  return NextResponse.redirect(returnUrl,303);
}
