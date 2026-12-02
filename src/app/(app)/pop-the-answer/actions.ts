"use server";
import { z } from "zod";
import { CHILD_IDS } from "@/config/family";
import { getCurrentUser } from "@/lib/auth/dal";
import { storePopAnswer, storePopDifficulty, storePopQuest } from "@/lib/math/store";

const answerInput = z.object({
  child: z.enum(CHILD_IDS),
  revision: z.number().int().nonnegative().max(100_000_000),
  questionId: z.string().min(1).max(100),
  answer: z.number().min(-10_000).max(10_000).nullable(),
  elapsedMs: z.number().int().nonnegative().max(300_000).optional(),
}).strict();

export async function submitPopAnswer(raw: unknown) {
  if (!(await getCurrentUser())) throw new Error("Sign in to Birchfam to save your game.");
  return storePopAnswer(answerInput.parse(raw));
}

const questInput = z.object({
  child: z.enum(CHILD_IDS),
  id: z.uuid(),
  activeMs: z.number().int().min(180_000).max(186_000),
  startQuestions: z.number().int().nonnegative().max(100_000_000),
}).strict();

export async function finishPopChallenge(raw: unknown) {
  if (!(await getCurrentUser())) throw new Error("Sign in to Birchfam to save your adventure.");
  return storePopQuest(questInput.parse(raw));
}

const difficultyInput = z.object({
  child: z.enum(CHILD_IDS),
  revision: z.number().int().nonnegative().max(100_000_000),
  questionId: z.string().min(1).max(100),
  direction: z.enum(["easier", "harder"]),
}).strict();

export async function setBubbleDifficulty(raw: unknown) {
  if (!(await getCurrentUser())) throw new Error("Sign in to Birchfam to change difficulty.");
  return storePopDifficulty(difficultyInput.parse(raw));
}
