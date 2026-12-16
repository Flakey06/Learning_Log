import { randomBytes } from "crypto";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { createTelegramLinkCode } from "@/lib/db";

export const dynamic="force-dynamic";

async function botUsername(){
  const token=process.env.TELEGRAM_BOT_TOKEN;if(!token)return null;
  const response=await fetch(`https://api.telegram.org/bot${token}/getMe`,{next:{revalidate:3600}});
  if(!response.ok)return null;
  const data=await response.json() as {ok:boolean;result?:{username?:string}};
  return data.ok?data.result?.username||null:null;
}

export default async function ConnectTelegram(){
  const user=await currentUser();if(!user)redirect("/login");
  const username=await botUsername();
  let link="";
  if(!user.telegram_user_id&&username){const code=randomBytes(18).toString("base64url");await createTelegramLinkCode(user.id,code);link=`https://t.me/${username}?start=${code}`;}
  return <main className="narrow"><a className="back" href="/">← Dashboard</a><section className="card connect-card"><p className="eyebrow">Account connection</p><h1>Connect Telegram</h1>{user.telegram_user_id?<><p className="subtitle">Telegram is connected to your account.</p><div className="connected">Connected ✓</div><form action="/api/telegram/disconnect" method="post"><button className="secondary" type="submit">Disconnect Telegram</button></form></>:username?<><p className="subtitle">Use this private, one-time link to connect your Telegram account. It expires in 10 minutes.</p><a className="telegram-button" href={link}>Open @{username} in Telegram</a><p className="hint">Press Start in Telegram, then return to your dashboard.</p></>:<p className="error">The shared Telegram bot could not be loaded. Check TELEGRAM_BOT_TOKEN.</p>}</section></main>;
}
