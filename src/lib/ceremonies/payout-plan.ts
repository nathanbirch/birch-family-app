import { getVisibleSpanCeremony } from "@/config/ceremonies";
import { type ChorePool } from "@/config/chore-rotation";
import { type ChildId } from "@/config/family";
import { coinsForStars } from "@/config/rewards";
import { buildWeekReport, isCompletedWeek } from "@/lib/stars/report";
import { type WeekMarks } from "@/lib/stars/counting";
import { parseWeekStart } from "@/lib/stars/week";

export type PayoutLine = { weekStart: string; childId: ChildId; amount: number };
export type PayoutResult =
  | { ok: true; credited: Partial<Record<ChildId, number>>; existing: Partial<Record<ChildId, number>>; legacyWeeks: string[] }
  | { ok: false; message: string; retryable: boolean };

export function resolvePayoutWeeks(key: string, familyDay: string, civilNoon: Date): string[] | null {
  const span = getVisibleSpanCeremony(key, familyDay);
  const weeks = [...new Set(span?.weekStarts ?? [key])];
  if (!weeks.length || weeks.some((week) => !parseWeekStart(week) || !isCompletedWeek(week, civilNoon))) return null;
  return weeks.sort();
}

export function planPayout(
  weeks: readonly string[],
  pools: readonly ChorePool[],
  marks: Record<string, WeekMarks>,
): PayoutLine[] {
  return [...new Set(weeks)].flatMap((weekStart) => {
    const monday = parseWeekStart(weekStart);
    if (!monday || !marks[weekStart]) throw new Error("Missing valid week snapshot");
    return buildWeekReport(pools, monday, marks[weekStart]).children
      .map(({ childId, earned }) => ({ weekStart, childId, amount: coinsForStars(earned) }));
  });
}
