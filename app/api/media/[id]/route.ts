import { currentUser } from "@/lib/auth";
import { getMediaEntry } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user=await currentUser();if(!user)return new Response("Unauthorized",{status:401});
  const entry = await getMediaEntry(user.id,(await params).id);
  if (!entry?.media) return new Response("Media not found", { status: 404 });
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return new Response("Telegram is not configured", { status: 500 });

  const metadataResponse = await fetch(`https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(entry.media.telegram_file_id)}`, { cache: "no-store" });
  const metadata = await metadataResponse.json() as { ok: boolean; result?: { file_path?: string } };
  if (!metadata.ok || !metadata.result?.file_path) return new Response("Telegram could not provide this file", { status: 502 });

  const range = request.headers.get("range");
  const fileResponse = await fetch(`https://api.telegram.org/file/bot${token}/${metadata.result.file_path}`, {
    headers: range ? { range } : undefined,
    cache: "no-store"
  });
  if (!fileResponse.ok && fileResponse.status !== 206) return new Response("Media download failed", { status: 502 });
  const headers = new Headers();
  headers.set("Content-Type", entry.media.mime_type || fileResponse.headers.get("content-type") || "application/octet-stream");
  headers.set("Cache-Control", "private, max-age=3600");
  for (const name of ["content-length", "content-range", "accept-ranges"]) {
    const value = fileResponse.headers.get(name); if (value) headers.set(name, value);
  }
  return new Response(fileResponse.body, { status: fileResponse.status, headers });
}
