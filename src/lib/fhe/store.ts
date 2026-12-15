import "server-only";

import { MongoServerError } from "mongodb";
import { COLLECTIONS, getCollection } from "@/lib/db";
import type { FheRewind } from "@/lib/fhe";

type RewindEvent = { _id: string; effectiveSunday: string; createdAt: Date };

export async function readFheRewinds(): Promise<FheRewind[]> {
  const collection = await getCollection<RewindEvent>(COLLECTIONS.fheRewinds);
  const rows = await collection.find({}, { projection: { _id: 0, effectiveSunday: 1 } }).toArray();
  const counts = new Map<string, number>();
  for (const row of rows) {
    counts.set(row.effectiveSunday, (counts.get(row.effectiveSunday) ?? 0) + 1);
  }
  return Array.from(counts, ([effectiveSunday, weeks]) => ({ effectiveSunday, weeks }));
}

/** One immutable event per request, even when two devices save at once. */
export async function recordFheRewind(id: string, effectiveSunday: string): Promise<void> {
  const collection = await getCollection<RewindEvent>(COLLECTIONS.fheRewinds);
  try {
    await collection.insertOne({ _id: id, effectiveSunday, createdAt: new Date() });
  } catch (error) {
    if (!(error instanceof MongoServerError && error.code === 11000)) throw error;
    const existing = await collection.findOne({ _id: id }, { projection: { effectiveSunday: 1 } });
    if (existing?.effectiveSunday !== effectiveSunday) throw error;
  }
}
