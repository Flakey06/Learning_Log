import { NextResponse } from "next/server";
import { z } from "zod";
import { addEntry, addMediaEntry, createTopic, getActiveTopic, getTodayCount, getTopics, getUserByTelegramId, getWeekCount, linkTelegramAccount, setActiveTopic } from "@/lib/db";

const MediaFile = z.object({ file_id:z.string(), file_name:z.string().optional(), mime_type:z.string().optional() });
const Message = z.object({
  text:z.string().optional(), caption:z.string().optional(), chat:z.object({id:z.number()}),
  from:z.object({id:z.number()}).optional(), video:MediaFile.optional(), audio:MediaFile.optional(),
  voice:MediaFile.optional(), document:MediaFile.optional()
});
const Update = z.object({
  message:Message.optional(),
  callback_query:z.object({ id:z.string(), data:z.string().optional(), from:z.object({id:z.number()}), message:z.object({chat:z.object({id:z.number()})}).optional() }).optional()
});

async function telegram(method:string,body:Record<string,unknown>) {
  const token=process.env.TELEGRAM_BOT_TOKEN;
  if(!token) throw new Error("TELEGRAM_BOT_TOKEN is not configured");
  const response=await fetch(`https://api.telegram.org/bot${token}/${method}`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
  if(!response.ok) throw new Error(`Telegram ${method} failed: ${response.status}`);
}

async function reply(chatId:number,text:string,replyMarkup?:Record<string,unknown>) {
  await telegram("sendMessage",{chat_id:chatId,text,...(replyMarkup?{reply_markup:replyMarkup}:{})});
}

export async function POST(request:Request) {
  const secret=request.headers.get("x-telegram-bot-api-secret-token");
  if(!process.env.TELEGRAM_WEBHOOK_SECRET || secret!==process.env.TELEGRAM_WEBHOOK_SECRET) return NextResponse.json({ok:false},{status:401});
  const parsed=Update.safeParse(await request.json()); if(!parsed.success) return NextResponse.json({ok:true});
  const callback=parsed.data.callback_query;
  if(callback) {
    const user=await getUserByTelegramId(String(callback.from.id));
    if(!user){await telegram("answerCallbackQuery",{callback_query_id:callback.id,text:"Connect your account on the website first."});return NextResponse.json({ok:true});}
    const topicId=callback.data?.startsWith("topic:")?callback.data.slice(6):"";
    const selected=await setActiveTopic(user.id,topicId);
    await telegram("answerCallbackQuery",{callback_query_id:callback.id,text:selected?`Folder: ${selected}`:"Folder not found"});
    if(selected&&callback.message) await reply(callback.message.chat.id,`Active folder changed to: ${selected}\nYour next logs will be saved here.`);
    return NextResponse.json({ok:true});
  }
  const message=parsed.data.message; const text=message?.text?.trim(); const telegramUserId=message?.from?.id;
  if(!message||!telegramUserId) return NextResponse.json({ok:true});
  if(text?.startsWith("/start ")){
    const linked=await linkTelegramAccount(text.slice(7).trim(),String(telegramUserId));
    await reply(message.chat.id,linked?`Connected ✓ Welcome, ${linked.name}. Your learning logs will now appear in your dashboard.`:"This connection link is invalid, expired, or already belongs to another account. Generate a new link on the website.");
    return NextResponse.json({ok:true});
  }
  const user=await getUserByTelegramId(String(telegramUserId));
  if(!user){await reply(message.chat.id,"Your Telegram is not connected yet. Sign in to the Learning Log website and choose Connect Telegram.");return NextResponse.json({ok:true});}
  const userId=user.id;
  const documentType=message.document?.mime_type?.startsWith("video/") ? "video" : message.document?.mime_type?.startsWith("audio/") ? "audio" : undefined;
  const mediaFile=message.video ?? message.audio ?? message.voice ?? (documentType ? message.document : undefined);
  const mediaType: "video"|"audio"|undefined=message.video ? "video" : (message.audio||message.voice) ? "audio" : documentType;
  if(text?.startsWith("/newtopic ")||text?.startsWith("/newfolder ")) {
    const name=text.replace(/^\/(newtopic|newfolder)\s+/,"");
    const created=await createTopic(userId,name);
    await reply(message.chat.id,`Folder created and selected: ${created}\nSend your learning log now.`);
  }
  else if(text==="/topics"||text==="/folders") {
    const available=await getTopics(userId);
    if(!available.length) await reply(message.chat.id,"You have no folders yet. Create one with:\n/newfolder Computing / Database");
    else await reply(message.chat.id,`Choose a folder. Current: ${await getActiveTopic(userId)}`,{inline_keyboard:available.map(topic=>[{text:topic.name,callback_data:`topic:${topic._id.toHexString()}`}])});
  }
  else if(text==="/topic") await reply(message.chat.id,`Current folder: ${await getActiveTopic(userId)}\nUse /topics to change it.`);
  else if(mediaFile&&mediaType) {
    await addMediaEntry(userId,message.caption?.trim()||mediaFile.file_name||`${mediaType} learning note`,{
      type:mediaType, telegram_file_id:mediaFile.file_id, file_name:mediaFile.file_name, mime_type:mediaFile.mime_type
    });
    const count=await getTodayCount(userId);
    await reply(message.chat.id,`${mediaType==="video"?"Video":"Audio"} saved ✓\nFolder: ${await getActiveTopic(userId)}\nYou have ${count} note${count===1?"":"s"} today.`);
  }
  else if(!text) await reply(message.chat.id,"Please send text, a video, or an MP3/audio file.");
  else if(text==="/start"||text==="/help") await reply(message.chat.id,"I save learning logs into folders.\n\n/newfolder Computing / Database — create and select a folder\n/topics — choose an existing folder\n/topic — show the active folder\n/today — today's count\n/week — last 7 days\n/help — show this message\n\nAfter selecting a folder, send text, video, MP3, audio, or a voice note.");
  else if(text==="/today") await reply(message.chat.id,`You saved ${await getTodayCount(userId)} learning note(s) today.`);
  else if(text==="/week") await reply(message.chat.id,`You saved ${await getWeekCount(userId)} learning note(s) in the last 7 days.`);
  else if(text.startsWith("/")) await reply(message.chat.id,"I don’t know that command. Try /help.");
  else { await addEntry(userId,text); const count=await getTodayCount(userId); await reply(message.chat.id,`Saved ✓\nFolder: ${await getActiveTopic(userId)}\nYou have ${count} note${count===1?"":"s"} today.`); }
  return NextResponse.json({ok:true});
}
