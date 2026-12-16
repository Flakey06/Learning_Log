import { notFound,redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { getEntries,getFriendByUsername } from "@/lib/db";

export const dynamic="force-dynamic";

export default async function FriendLearning({params}:{params:Promise<{username:string}>}){
  const viewer=await currentUser();if(!viewer)redirect("/login");
  const friend=await getFriendByUsername(viewer.id,decodeURIComponent((await params).username));if(!friend)notFound();
  const entries=await getEntries(friend.id,365);
  const topics=Array.from(new Set(entries.map(entry=>entry.topic||"Unfiled"))).sort();
  return <main><a className="back" href="/friends">← Friends</a><p className="eyebrow">Friend activity</p><h1>@{friend.username}</h1><p className="subtitle">What {friend.name} has been learning.</p><div className="friend-topics">{topics.map(topic=><span className="topic-badge" key={topic}>{topic}</span>)}</div><div className="entries">{entries.slice(0,50).map(entry=><article className="card entry" key={entry.id}><div className="entry-meta"><span className="topic-badge">{entry.topic||"Unfiled"}</span><span className="date">Learned {new Date(`${entry.learned_at}T00:00:00`).toLocaleDateString("en",{dateStyle:"medium"})}</span></div><p>{entry.content}</p>{entry.media&&<p className="label">Media attachment is private to its owner.</p>}</article>)}{entries.length===0&&<div className="card"><p>No learning logs shared yet.</p></div>}</div></main>;
}
