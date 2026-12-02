"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/dal";
import { familyNow } from "@/lib/family-api/time";
import { resolvePayoutWeeks, type PayoutResult } from "./payout-plan";
import { finishPayout } from "./payout-store";

const inputSchema = z.object({ key: z.string().min(1).max(64) }).strict();

export async function finishCeremony(raw: unknown): Promise<PayoutResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Sign in to finish the ceremony.", retryable: false };

  const parsed = inputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "That ceremony could not be found.", retryable: false };
  const family = familyNow();
  const weeks = resolvePayoutWeeks(parsed.data.key, family.date, family.civilNoon);
  if (!weeks) return { ok: false, message: "That ceremony isn’t available to finish.", retryable: false };

  try {
    const result = await finishPayout(parsed.data.key, weeks, user.displayName);
    if (result.ok) revalidatePath("/shop");
    return result;
  } catch {
    return { ok: false, message: "Coins couldn’t be verified yet. Try again to finish safely.", retryable: true };
  }
}
