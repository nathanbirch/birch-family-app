"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/dal";
import { hasParentPinUnlock } from "@/lib/auth/parent-pin";
import { startOfWeekSunday, toIsoDate } from "@/lib/dates";
import { familyNow } from "@/lib/family-api/time";
import { recordFheRewind } from "./store";

const requestSchema = z.object({ id: z.uuid(), weekStart: z.iso.date() });
type Result = { ok: true } | { ok: false; message: string };

export async function rewindFamilyNight(input: unknown): Promise<Result> {
  await requireUser();
  if (!(await hasParentPinUnlock())) {
    return { ok: false, message: "Enter the parent PIN before rolling back." };
  }
  const request = requestSchema.safeParse(input);
  const sunday = toIsoDate(startOfWeekSunday(familyNow().civilNoon));
  if (!request.success || request.data.weekStart !== sunday) {
    return { ok: false, message: "The family week changed. Refresh before trying again." };
  }
  try {
    await recordFheRewind(request.data.id, sunday);
    revalidatePath("/turns");
    return { ok: true };
  } catch {
    return { ok: false, message: "Could not confirm the save. Try again to check the same rollback." };
  }
}
