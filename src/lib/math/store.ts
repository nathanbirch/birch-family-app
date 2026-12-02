import "server-only";
import { MongoServerError } from "mongodb";
import { CHILD_IDS, type ChildId } from "@/config/family";
import { COLLECTIONS, getCollection } from "@/lib/db";
import { ACTIVE_MATH_GAME, applyPopAnswer, initialProgress, mathDate, type PopInput, type PopProgress, type PopResult } from "./model";

type MathDocument = { _id: string; child: ChildId; game: typeof ACTIVE_MATH_GAME; progress: PopProgress };
const id = (child: ChildId) => `${ACTIVE_MATH_GAME}:${child}`;
const collection = () => getCollection<MathDocument>(COLLECTIONS.mathProgress);

export async function familyPopProgress(): Promise<Record<ChildId, PopProgress>> {
  const docs = await (await collection()).find({ _id: { $in: CHILD_IDS.map(id) } }).toArray();
  const indexed = new Map(docs.map((doc) => [doc._id, doc.progress]));
  return Object.fromEntries(CHILD_IDS.map((child) => [child, indexed.get(id(child)) ?? initialProgress(child)])) as Record<ChildId, PopProgress>;
}

export async function storePopAnswer(input: PopInput): Promise<PopResult> {
  const col = await collection();
  const _id = id(input.child);
  const old = await col.findOne({ _id });
  const state = old?.progress ?? initialProgress(input.child);
  const result = applyPopAnswer(state, input, mathDate());
  if (result.progress === state) return result;
  const doc = { _id, child: input.child, game: ACTIVE_MATH_GAME, progress: result.progress };
  if (old) {
    const saved = await col.replaceOne({ _id, "progress.revision": state.revision }, doc);
    if (saved.matchedCount) return result;
  } else {
    try {
      await col.insertOne(doc);
      return result;
    } catch (error) {
      if (!(error instanceof MongoServerError) || error.code !== 11000) throw error;
    }
  }
  return { progress: (await col.findOne({ _id }))?.progress ?? initialProgress(input.child), feedback: "stale" };
}
