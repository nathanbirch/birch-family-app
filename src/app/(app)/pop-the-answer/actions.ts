"use server";
import { z } from "zod";
import { CHILD_IDS } from "@/config/family";
import { getCurrentUser } from "@/lib/auth/dal";
import { storePopAnswer } from "@/lib/math/store";

const answerInput = z.object({
  child: z.enum(CHILD_IDS),
  revision: z.number().int().nonnegative().max(100_000_000),
  questionId: z.string().min(1).max(100),
  answer: z.number().int().min(0).max(500).nullable(),
  elapsedMs: z.number().int().nonnegative().max(300_000).optional(),
}).strict();

export async function submitPopAnswer(raw: unknown) {
  if (!(await getCurrentUser())) throw new Error("Sign in to Birchfam to save your game.");
  return storePopAnswer(answerInput.parse(raw));
}
