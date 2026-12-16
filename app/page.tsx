import { redirect } from "next/navigation";
import { getEntries } from "@/lib/db";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

function dateKey(date: Date) { return date.toISOString().slice(0,10); }
const revisionIntervals = [1,3,7,14,30];

function revisionInfo(entry: { learned_at:string; revision_dates?:Date[] }) {
  const completed=entry.revision_dates?.length??0;
  if(completed>=revisionIntervals.length) return {completed,next:null,due:false};
  const next=new Date(`${entry.learned_at}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate()+revisionIntervals[completed]);
  return {completed,next:dateKey(next),due:dateKey(next)<=dateKey(new Date())};
}

export default async function Dashboard({searchParams}:{searchParams:Promise<{topic?:string}>}) {
  const user=await currentUser();if(!user)redirect("/login");
  const entries = await getEntries(user.id,365);
  const selectedTopic=(await searchParams).topic;
  const topicNames=Array.from(new Set(entries.map(entry=>entry.topic||"Unfiled"))).sort();
  const visibleEntries=selectedTopic?entries.filter(entry=>(entry.topic||"Unfiled")===selectedTopic):entries;
  const dueCount=entries.filter(entry=>revisionInfo(entry).due).length;
  const today = new Date();
  const counts = new Map<string,number>();
  for (const entry of entries) counts.set(String(entry.learned_at).slice(0,10),(counts.get(String(entry.learned_at).slice(0,10)) ?? 0)+1);
  let streak=0; for(let i=0;i<365;i++){const d=new Date(today);d.setUTCDate(d.getUTCDate()-i);if(counts.has(dateKey(d))) streak++;else if(i>0 || !counts.has(dateKey(d))) break;}
  const heatmap = Array.from({length:84},(_,i)=>{const d=new Date(today);d.setUTCDate(d.getUTCDate()-(83-i));const count=counts.get(dateKey(d))??0;return { key:dateKey(d), count };});
  return <main>
    <div className="account-links"><a href="/friends">Friends</a><a href="/connect-telegram">{user.telegram_user_id?"Telegram connected":"Connect Telegram"}</a><a href="/api/logout">Log out</a></div><p className="eyebrow">{user.name}&apos;s dashboard</p><h1>Keep learning.</h1><p className="subtitle">Small notes become visible progress.</p>
    <section className="stats"><div className="card"><span className="label">Current streak</span><span className="number">{streak} days</span></div><div className="card"><span className="label">Due for revision</span><span className="number">{dueCount}</span></div><div className="card"><span className="label">Total notes</span><span className="number">{entries.length}</span></div></section>
    <section className="card"><h2>Last 12 weeks</h2><div className="grid">{heatmap.map(d=><div key={d.key} className="day" data-level={Math.min(3,d.count)} title={`${d.key}: ${d.count} note${d.count===1?"":"s"}`} />)}</div></section>
    <section className="library"><aside className="folders card"><h2>Folders</h2><a className={!selectedTopic?"active":""} href="/">All learning <span>{entries.length}</span></a>{topicNames.map(topic=><a className={selectedTopic===topic?"active":""} href={`/?topic=${encodeURIComponent(topic)}`} key={topic}><span className="folder-name">{topic.split(" / ").map((part,index)=><span className="folder-level" style={{paddingLeft:index*12}} key={`${topic}-${part}`}>{index?"↳ ":""}{part}</span>)}</span><span>{entries.filter(entry=>(entry.topic||"Unfiled")===topic).length}</span></a>)}</aside>
      <section><div className="section-title"><div><p className="eyebrow">Study library</p><h2>{selectedTopic||"All learning"}</h2></div><span className="label">{visibleEntries.length} entries</span></div><div className="entries">{visibleEntries.slice(0,50).map(entry=>{const revision=revisionInfo(entry);return <article className="card entry" key={entry.id}><div className="entry-meta"><span className="topic-badge">{entry.topic||"Unfiled"}</span><span className="date">Learned {new Date(`${entry.learned_at}T00:00:00`).toLocaleDateString("en",{dateStyle:"medium"})}</span></div>{entry.media?.type==="video"&&<video className="media" controls preload="metadata" src={`/api/media/${entry.id}`} />}{entry.media?.type==="audio"&&<audio className="media audio" controls preload="metadata" src={`/api/media/${entry.id}`} />}<p>{entry.content}</p><div className="revision"><div><span className="label">Revisions: {revision.completed}/5</span><strong className={revision.due?"due":""}>{revision.next?`${revision.due?"Due":"Next"}: ${new Date(`${revision.next}T00:00:00`).toLocaleDateString("en",{dateStyle:"medium"})}`:"Revision cycle complete"}</strong></div>{revision.next&&<form className="revision-form" action={`/api/revision/${entry.id}`} method="post"><button type="submit">Mark revised</button></form>}</div></article>})}{visibleEntries.length===0&&<div className="card"><p>No learning logs in this folder yet. Choose the folder in Telegram and send a message.</p></div>}</div></section>
    </section>
  </main>;
}
