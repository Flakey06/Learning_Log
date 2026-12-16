import { MongoClient, ObjectId, type Collection } from "mongodb";

export type User = { id:string; username:string; name:string; telegram_user_id?:string; social_enabled:boolean };
type UserDocument = { username:string; name:string; password_hash:string; telegram_user_id?:string; social_enabled?:boolean; created_at:Date };
type SessionDocument = { user_id:ObjectId; token_hash:string; expires_at:Date; created_at:Date };
type LinkCodeDocument = { user_id:ObjectId; code:string; expires_at:Date; created_at:Date };
type TopicDocument = { user_id:ObjectId; name:string; created_at:Date };
type SettingsDocument = { user_id:ObjectId; active_topic?:string };
type FriendshipDocument = { pair_key:string; users:ObjectId[]; requested_by:ObjectId; status:"pending"|"accepted"; created_at:Date; updated_at:Date };
type Media = { type:"video"|"audio"; telegram_file_id:string; file_name?:string; mime_type?:string };
type EntryDocument = { user_id:ObjectId; content:string; topic?:string; revision_dates?:Date[]; media?:Media; learned_at:string; created_at:Date };

export type Entry = {
  id:string; user_id:string; content:string; topic?:string; revision_dates?:Date[];
  media?:Media; learned_at:string; created_at:string;
};

const globalForMongo=globalThis as typeof globalThis&{learningLogMongoClient?:MongoClient;learningLogIndexes?:Promise<void>};
function client(){const uri=process.env.MONGODB_URI;if(!uri)throw new Error("MONGODB_URI is not configured");globalForMongo.learningLogMongoClient??=new MongoClient(uri);return globalForMongo.learningLogMongoClient;}
function database(){return client().db(process.env.MONGODB_DB||"learning_log");}
function users():Collection<UserDocument>{return database().collection("users");}
function sessions():Collection<SessionDocument>{return database().collection("sessions");}
function linkCodes():Collection<LinkCodeDocument>{return database().collection("telegram_link_codes");}
function topics():Collection<TopicDocument>{return database().collection("topics");}
function settings():Collection<SettingsDocument>{return database().collection("user_settings");}
function friendships():Collection<FriendshipDocument>{return database().collection("friendships");}
function entries():Collection<EntryDocument>{return database().collection("learning_entries");}

async function ensureIndexes(){
  globalForMongo.learningLogIndexes??=(async()=>{await users().dropIndex("email_1").catch(()=>undefined);await Promise.all([
    users().createIndex({username:1},{unique:true}), users().createIndex({telegram_user_id:1},{unique:true,sparse:true}),
    sessions().createIndex({token_hash:1},{unique:true}), sessions().createIndex({expires_at:1},{expireAfterSeconds:0}),
    linkCodes().createIndex({code:1},{unique:true}), linkCodes().createIndex({expires_at:1},{expireAfterSeconds:0}),
    topics().createIndex({user_id:1,name:1},{unique:true}), entries().createIndex({user_id:1,learned_at:-1,created_at:-1}),
    friendships().createIndex({pair_key:1},{unique:true}), friendships().createIndex({users:1,status:1})
  ]);})();
  await globalForMongo.learningLogIndexes;
}

function userFrom(document:UserDocument&{_id:ObjectId}):User{return{id:document._id.toHexString(),username:document.username,name:document.name,telegram_user_id:document.telegram_user_id,social_enabled:document.social_enabled??false};}
function entryFrom(document:EntryDocument&{_id:ObjectId}):Entry{return{id:document._id.toHexString(),user_id:document.user_id.toHexString(),content:document.content,topic:document.topic,revision_dates:document.revision_dates,media:document.media,learned_at:document.learned_at,created_at:document.created_at.toISOString()};}
function oid(id:string){return ObjectId.isValid(id)?new ObjectId(id):null;}
function dayKey(date=new Date()){return date.toISOString().slice(0,10);}
function daysAgo(days:number){const date=new Date();date.setUTCDate(date.getUTCDate()-days);return dayKey(date);}

export async function createUser(username:string,passwordHash:string){await ensureIndexes();const normalized=username.toLowerCase();const result=await users().insertOne({username:normalized,name:username,password_hash:passwordHash,social_enabled:false,created_at:new Date()});return{id:result.insertedId.toHexString(),username:normalized,name:username,social_enabled:false};}
export async function findUserWithPassword(username:string){await ensureIndexes();return users().findOne({username:username.toLowerCase()});}
export async function createSession(userId:string,tokenHash:string,expiresAt:Date){const id=oid(userId);if(!id)throw new Error("Invalid user");await sessions().insertOne({user_id:id,token_hash:tokenHash,expires_at:expiresAt,created_at:new Date()});}
export async function getUserBySession(tokenHash:string){const session=await sessions().findOne({token_hash:tokenHash,expires_at:{$gt:new Date()}});if(!session)return null;const user=await users().findOne({_id:session.user_id});return user?userFrom(user):null;}
export async function deleteSession(tokenHash:string){await sessions().deleteOne({token_hash:tokenHash});}
export async function getUserByTelegramId(telegramId:string){const user=await users().findOne({telegram_user_id:telegramId});return user?userFrom(user):null;}

export async function createTelegramLinkCode(userId:string,code:string){const id=oid(userId);if(!id)throw new Error("Invalid user");await linkCodes().deleteMany({user_id:id});const expires=new Date(Date.now()+10*60*1000);await linkCodes().insertOne({user_id:id,code,expires_at:expires,created_at:new Date()});return expires;}
export async function linkTelegramAccount(code:string,telegramId:string){await ensureIndexes();const link=await linkCodes().findOne({code,expires_at:{$gt:new Date()}});if(!link)return null;const existing=await users().findOne({telegram_user_id:telegramId});if(existing&&!existing._id.equals(link.user_id))return null;await users().updateOne({_id:link.user_id},{$set:{telegram_user_id:telegramId}});await linkCodes().deleteOne({_id:link._id});const user=await users().findOne({_id:link.user_id});return user?userFrom(user):null;}
export async function disconnectTelegram(userId:string){const id=oid(userId);if(id)await users().updateOne({_id:id},{$unset:{telegram_user_id:""}});}

function pairKey(first:ObjectId,second:ObjectId){return[first.toHexString(),second.toHexString()].sort().join(":");}
export async function setSocialEnabled(userId:string,enabled:boolean){const id=oid(userId);if(id)await users().updateOne({_id:id},{$set:{social_enabled:enabled}});}
export async function searchDiscoverableUsers(userId:string,query:string){const id=oid(userId);if(!id||query.trim().length<2)return[];const escaped=query.trim().replace(/[.*+?^${}()|[\]\\]/g,"\\$&");const found=await users().find({_id:{$ne:id},social_enabled:true,username:{$regex:`^${escaped}`,$options:"i"}}).limit(12).toArray();return found.map(userFrom);}
export async function sendFriendRequest(userId:string,targetId:string){const from=oid(userId),to=oid(targetId);if(!from||!to||from.equals(to))return false;const target=await users().findOne({_id:to,social_enabled:true});if(!target)return false;const now=new Date();await friendships().updateOne({pair_key:pairKey(from,to)},{$setOnInsert:{pair_key:pairKey(from,to),users:[from,to],requested_by:from,status:"pending",created_at:now,updated_at:now}},{upsert:true});return true;}
export async function respondToFriendRequest(userId:string,requestId:string,accept:boolean){const uid=oid(userId),rid=oid(requestId);if(!uid||!rid)return false;const request=await friendships().findOne({_id:rid,status:"pending",users:uid,requested_by:{$ne:uid}});if(!request)return false;if(accept)await friendships().updateOne({_id:rid},{$set:{status:"accepted",updated_at:new Date()}});else await friendships().deleteOne({_id:rid});return true;}
export async function removeFriend(userId:string,friendId:string){const uid=oid(userId),fid=oid(friendId);if(uid&&fid)await friendships().deleteOne({pair_key:pairKey(uid,fid),status:"accepted"});}
export async function getFriendDashboard(userId:string){const uid=oid(userId);if(!uid)return{friends:[],incoming:[],outgoing:[]};const records=await friendships().find({users:uid}).toArray();const otherIds=records.map(record=>record.users.find(id=>!id.equals(uid))).filter((id):id is ObjectId=>Boolean(id));const people=await users().find({_id:{$in:otherIds}}).toArray();const map=new Map(people.map(person=>[person._id.toHexString(),userFrom(person)]));const item=(record:FriendshipDocument&{_id:ObjectId})=>{const other=record.users.find(id=>!id.equals(uid));return other&&map.get(other.toHexString())?{id:record._id.toHexString(),user:map.get(other.toHexString())!}:null;};return{friends:records.filter(r=>r.status==="accepted").map(item).filter(Boolean),incoming:records.filter(r=>r.status==="pending"&&!r.requested_by.equals(uid)).map(item).filter(Boolean),outgoing:records.filter(r=>r.status==="pending"&&r.requested_by.equals(uid)).map(item).filter(Boolean)};}
export async function getFriendByUsername(viewerId:string,username:string){const viewer=oid(viewerId);if(!viewer)return null;const viewerUser=await users().findOne({_id:viewer,social_enabled:true});if(!viewerUser)return null;const target=await users().findOne({username:username.toLowerCase(),social_enabled:true});if(!target)return null;const relation=await friendships().findOne({pair_key:pairKey(viewer,target._id),status:"accepted"});return relation?userFrom(target):null;}

export async function getActiveTopic(userId:string){const id=oid(userId);if(!id)return"Unfiled";return(await settings().findOne({user_id:id}))?.active_topic||"Unfiled";}
export async function createTopic(userId:string,name:string){const id=oid(userId);if(!id)throw new Error("Invalid user");const clean=name.split("/").map(p=>p.trim()).filter(Boolean).join(" / ").slice(0,80);if(!clean)throw new Error("Topic name is required");await topics().updateOne({user_id:id,name:clean},{$setOnInsert:{user_id:id,name:clean,created_at:new Date()}},{upsert:true});await settings().updateOne({user_id:id},{$set:{active_topic:clean}},{upsert:true});return clean;}
export async function getTopics(userId:string){const id=oid(userId);if(!id)return[];return topics().find({user_id:id}).sort({name:1}).toArray();}
export async function setActiveTopic(userId:string,topicId:string){const id=oid(userId),tid=oid(topicId);if(!id||!tid)return null;const topic=await topics().findOne({_id:tid,user_id:id});if(!topic)return null;await settings().updateOne({user_id:id},{$set:{active_topic:topic.name}},{upsert:true});return topic.name;}

export async function addEntry(userId:string,content:string){const id=oid(userId);if(!id)throw new Error("Invalid user");await ensureIndexes();const document:EntryDocument={user_id:id,content,topic:await getActiveTopic(userId),revision_dates:[],learned_at:dayKey(),created_at:new Date()};const result=await entries().insertOne(document);return entryFrom({...document,_id:result.insertedId});}
export async function addMediaEntry(userId:string,content:string,media:Media){const id=oid(userId);if(!id)throw new Error("Invalid user");await ensureIndexes();const document:EntryDocument={user_id:id,content,media,topic:await getActiveTopic(userId),revision_dates:[],learned_at:dayKey(),created_at:new Date()};const result=await entries().insertOne(document);return entryFrom({...document,_id:result.insertedId});}
export async function getEntries(userId:string,days=365){const id=oid(userId);if(!id)return[];await ensureIndexes();return(await entries().find({user_id:id,learned_at:{$gte:daysAgo(days)}}).sort({learned_at:-1,created_at:-1}).toArray()).map(entryFrom);}
export async function getMediaEntry(userId:string,entryId:string){const uid=oid(userId),eid=oid(entryId);if(!uid||!eid)return null;return entries().findOne({_id:eid,user_id:uid,media:{$exists:true}});}
export async function markEntryRevised(userId:string,entryId:string){const uid=oid(userId),eid=oid(entryId);if(!uid||!eid)return false;return(await entries().updateOne({_id:eid,user_id:uid},{$push:{revision_dates:new Date()}})).modifiedCount===1;}
export async function getTodayCount(userId:string){const id=oid(userId);return id?entries().countDocuments({user_id:id,learned_at:dayKey()}):0;}
export async function getWeekCount(userId:string){const id=oid(userId);return id?entries().countDocuments({user_id:id,learned_at:{$gte:daysAgo(6)}}):0;}
