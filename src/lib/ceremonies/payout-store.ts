import "server-only";

import { CHILD_IDS } from "@/config/family";
import { SPAN_CEREMONIES } from "@/config/ceremonies";
import { degradedSources, withDataHealth } from "@/lib/data-health";
import { assertConversionIndex, getConversionsForWeeks, insertConversion } from "@/lib/coins/store";
import { getMarksForWeeks } from "@/lib/stars/marks";
import { getCeremonyChorePools } from "@/lib/stars/rotation-store";
import { planPayout, type PayoutResult } from "./payout-plan";
import { findCeremonyViews, recordCompletion } from "./views-store";

export async function finishPayout(
  key: string,
  weeks: readonly string[],
  createdBy: string,
): Promise<PayoutResult> {
  return withDataHealth(async () => {
    const relevantSpans = SPAN_CEREMONIES.filter(({ weekStarts }) => weekStarts.some((week) => weeks.includes(week)));
    const [views, existing] = await Promise.all([
      findCeremonyViews([...new Set([key, ...weeks, ...relevantSpans.map(({ id }) => id)])]),
      getConversionsForWeeks(weeks),
    ]);
    if (degradedSources().length) throw new Error("Could not verify the prior coin ledger");
    const opened = views.find((view) => view.key === key);
    if (!opened) return { ok: false, message: "Open the ceremony before finishing it.", retryable: false };

    const credited: PayoutResult & { ok: true } = { ok: true, credited: {}, existing: {}, legacyWeeks: [] };
    for (const row of existing.values()) {
      const id = CHILD_IDS.find((child) => child === row.childId);
      if (!id) continue;
      credited.existing[id] = (credited.existing[id] ?? 0) + row.amount;
    }
    // A legacy opening did not record a cash choice or watch completion. Never
    // treat a rewatch as permission to credit it, even via a different span.
    const legacyKeys = new Set(views.filter((view) => !view.autoCoinAward).map((view) => view.key));
    const legacyWeeks = new Set(weeks.filter((week) =>
      legacyKeys.has(key) || legacyKeys.has(week) ||
      relevantSpans.some((span) => legacyKeys.has(span.id) && span.weekStarts.includes(week)),
    ));
    const safeWeeks = weeks.filter((week) => !legacyWeeks.has(week));
    credited.legacyWeeks = [...legacyWeeks];
    // A verified zero-star result is also final. Do not pay later edits on a
    // rewatch; manual ledger corrections are the separate, explicit mechanism.
    if (opened.completedAt) return credited;
    if (!safeWeeks.length) {
      if (opened.autoCoinAward) await recordCompletion(key);
      return credited;
    }

    const [pools, marks] = await Promise.all([getCeremonyChorePools(), getMarksForWeeks(safeWeeks)]);
    if (degradedSources().length) throw new Error("Could not verify the star charts");
    const lines = planPayout(safeWeeks, pools, marks).filter(({ amount, childId, weekStart }) =>
      amount > 0 && !existing.has(`${childId}:${weekStart}`),
    );
    if (lines.length) await assertConversionIndex();
    // The ledger's partial unique index is the final guard against overlapping
    // spans, retries after a connection failure, and two devices finishing.
    for (const line of lines) {
      const result = await insertConversion({ ...line, createdBy });
      const destination = result.outcome === "converted" ? credited.credited : credited.existing;
      destination[line.childId] = (destination[line.childId] ?? 0) + result.amount;
    }
    await recordCompletion(key);
    return credited;
  });
}
