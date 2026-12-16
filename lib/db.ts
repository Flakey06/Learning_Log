import { MongoClient, ObjectId, type Collection } from "mongodb";

type EntryDocument = {
  telegram_user_id: string;
  content: string;
  topic?: string;
  revision_dates?: Date[];
  media?: {
    type: "video" | "audio";
    telegram_file_id: string;
    file_name?: string;
    mime_type?: string;
  };
  learned_at: string;
  created_at: Date;
};

export type Entry = Omit<EntryDocument, "created_at"> & { id: string; created_at: string };

type TopicDocument = { telegram_user_id: string; name: string; created_at: Date };
type SettingsDocument = { telegram_user_id: string; active_topic?: string };

const globalForMongo = globalThis as typeof globalThis & {
  learningLogMongoClient?: MongoClient;
  learningLogIndexReady?: Promise<string>;
};

function client() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not configured");
  globalForMongo.learningLogMongoClient ??= new MongoClient(uri);
  return globalForMongo.learningLogMongoClient;
}

function entries(): Collection<EntryDocument> {
  return client().db(process.env.MONGODB_DB || "learning_log").collection("learning_entries");
}

function topics(): Collection<TopicDocument> {
  return client().db(process.env.MONGODB_DB || "learning_log").collection("topics");
}

function settings(): Collection<SettingsDocument> {
  return client().db(process.env.MONGODB_DB || "learning_log").collection("user_settings");
}

async function ensureIndex() {
  globalForMongo.learningLogIndexReady ??= entries().createIndex({ learned_at: -1, created_at: -1 });
  await globalForMongo.learningLogIndexReady;
}

function dayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

function daysAgo(days: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  return dayKey(date);
}

function serialize(document: EntryDocument & { _id: ObjectId }): Entry {
  return {
    id: document._id.toHexString(),
    telegram_user_id: document.telegram_user_id,
    content: document.content,
    topic: document.topic,
    revision_dates: document.revision_dates,
    media: document.media,
    learned_at: document.learned_at,
    created_at: document.created_at.toISOString()
  };
}

export async function getActiveTopic(userId: string) {
  return (await settings().findOne({ telegram_user_id: userId }))?.active_topic || "Unfiled";
}

export async function createTopic(userId: string, name: string) {
  const cleanName = name.split("/").map(part => part.trim()).filter(Boolean).join(" / ").slice(0, 80);
  if (!cleanName) throw new Error("Topic name is required");
  await topics().updateOne(
    { telegram_user_id: userId, name: cleanName },
    { $setOnInsert: { telegram_user_id: userId, name: cleanName, created_at: new Date() } },
    { upsert: true }
  );
  await settings().updateOne({ telegram_user_id: userId }, { $set: { active_topic: cleanName } }, { upsert: true });
  return cleanName;
}

export async function getTopics(userId: string) {
  return topics().find({ telegram_user_id: userId }).sort({ name: 1 }).toArray();
}

export async function setActiveTopic(userId: string, topicId: string) {
  if (!ObjectId.isValid(topicId)) return null;
  const topic = await topics().findOne({ _id: new ObjectId(topicId), telegram_user_id: userId });
  if (!topic) return null;
  await settings().updateOne({ telegram_user_id: userId }, { $set: { active_topic: topic.name } }, { upsert: true });
  return topic.name;
}

export async function addEntry(userId: string, content: string) {
  await ensureIndex();
  const document: EntryDocument = {
    telegram_user_id: userId,
    content,
    topic: await getActiveTopic(userId),
    revision_dates: [],
    learned_at: dayKey(),
    created_at: new Date()
  };
  const result = await entries().insertOne(document);
  return serialize({ ...document, _id: result.insertedId });
}

export async function addMediaEntry(
  userId: string,
  content: string,
  media: NonNullable<EntryDocument["media"]>
) {
  await ensureIndex();
  const document: EntryDocument = {
    telegram_user_id: userId,
    content,
    topic: await getActiveTopic(userId),
    revision_dates: [],
    media,
    learned_at: dayKey(),
    created_at: new Date()
  };
  const result = await entries().insertOne(document);
  return serialize({ ...document, _id: result.insertedId });
}

export async function getMediaEntry(id: string) {
  if (!ObjectId.isValid(id)) return null;
  return entries().findOne({ _id: new ObjectId(id), media: { $exists: true } });
}

export async function markEntryRevised(id: string) {
  if (!ObjectId.isValid(id)) return false;
  const result = await entries().updateOne({ _id: new ObjectId(id) }, { $push: { revision_dates: new Date() } });
  return result.modifiedCount === 1;
}

export async function getEntries(days = 365) {
  await ensureIndex();
  const documents = await entries().find({ learned_at: { $gte: daysAgo(days) } }).sort({ learned_at: -1, created_at: -1 }).toArray();
  return documents.map(serialize);
}

export async function getTodayCount(userId: string) {
  await ensureIndex();
  return entries().countDocuments({ telegram_user_id: userId, learned_at: dayKey() });
}

export async function getWeekCount(userId: string) {
  await ensureIndex();
  return entries().countDocuments({ telegram_user_id: userId, learned_at: { $gte: daysAgo(6) } });
}
