import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { cookies } from "next/headers";
import { createSession, deleteSession, getUserBySession } from "@/lib/db";

const scrypt=promisify(scryptCallback);
export const sessionCookie="learning_log_session";
const sessionSeconds=60*60*24*30;

function tokenHash(token:string){return createHash("sha256").update(token).digest("hex");}
export async function hashPassword(password:string){const salt=randomBytes(16).toString("hex");const derived=await scrypt(password,salt,64) as Buffer;return`${salt}:${derived.toString("hex")}`;}
export async function verifyPassword(password:string,stored:string){const[salt,keyHex]=stored.split(":");if(!salt||!keyHex)return false;const expected=Buffer.from(keyHex,"hex");const actual=await scrypt(password,salt,64) as Buffer;return expected.length===actual.length&&timingSafeEqual(expected,actual);}
export async function newSession(userId:string){const token=randomBytes(32).toString("base64url");await createSession(userId,tokenHash(token),new Date(Date.now()+sessionSeconds*1000));return token;}
export function sessionCookieOptions(){return{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax" as const,maxAge:sessionSeconds,path:"/"};}
export async function currentUser(){const token=(await cookies()).get(sessionCookie)?.value;if(!token)return null;return getUserBySession(tokenHash(token));}
export async function destroyCurrentSession(){const token=(await cookies()).get(sessionCookie)?.value;if(token)await deleteSession(tokenHash(token));}
export async function isAuthenticated(){return Boolean(await currentUser());}
