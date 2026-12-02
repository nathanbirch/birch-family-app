/**
 * Dry-run by default:
 * node --conditions=react-server --env-file=.env --import tsx \
 *   scripts/backfill-ceremony-coins.ts YYYY-MM-DD YYYY-MM-DD YYYY-MM-DD
 *
 * Only add --apply-confirmed-no-cash if the family confirmed these exact
 * historical ceremonies were not paid in cash. Historical cash wasn’t logged.
 */
import { assertConversionIndex, getConversionsForWeeks, insertConversion } from "../src/lib/coins/store";
import { findCeremonyViews } from "../src/lib/ceremonies/views-store";
import { planPayout, resolvePayoutWeeks } from "../src/lib/ceremonies/payout-plan";
import { degradedSources, withDataHealth } from "../src/lib/data-health";
import { getClient } from "../src/lib/db";
import { familyNow } from "../src/lib/family-api/time";
import { getMarksForWeeks } from "../src/lib/stars/marks";
import { getCeremonyChorePools } from "../src/lib/stars/rotation-store";

const flag = "--apply-confirmed-no-cash";
const args = process.argv.slice(2);
const apply = args.includes(flag);
const weeks = [...new Set(args.filter((arg) => arg !== flag))].sort();
const family = familyNow();

function assertFresh() {
  if (degradedSources().length) throw new Error("Unable to verify all necessary star or ledger data");
}

async function backfill() {
  if (weeks.length !== 3 || args.length !== (apply ? 4 : 3) ||
      weeks.some((week) => !/^\d{4}-\d{2}-\d{2}$/.test(week) || !resolvePayoutWeeks(week, family.date, family.civilNoon))) {
    throw new Error("Specify exactly three distinct completed Monday-start weeks");
  }
  await assertConversionIndex();
  const [views, pools, marks, existing] = await Promise.all([
    findCeremonyViews(weeks), getCeremonyChorePools(), getMarksForWeeks(weeks), getConversionsForWeeks(weeks),
  ]);
  assertFresh();
  if (weeks.some((week) => !views.some((view) => view.key === week))) {
    throw new Error("One or more selected ceremonies were never opened");
  }
  const plan = planPayout(weeks, pools, marks).map((line) => ({
    ...line,
    existing: existing.get(`${line.childId}:${line.weekStart}`)?.amount ?? null,
  }));
  const pending = plan.filter(({ amount, existing }) => amount > 0 && existing === null);
  console.log(JSON.stringify({ mode: apply ? "apply" : "dry-run", plan, pendingRows: pending.length, pendingCoins: pending.reduce((total, line) => total + line.amount, 0) }, null, 2));
  if (!apply) return;

  let addedRows = 0;
  let addedCoins = 0;
  for (const { childId, weekStart, amount } of pending) {
    const result = await insertConversion({ childId, weekStart, amount, createdBy: "Ceremony catch-up" });
    if (result.outcome === "converted") {
      addedRows++;
      addedCoins += result.amount;
    }
  }

  const verified = await getConversionsForWeeks(weeks);
  assertFresh();
  if (plan.some(({ childId, weekStart, amount, existing }) => {
    const row = verified.get(`${childId}:${weekStart}`);
    return existing !== null ? row?.amount !== existing : amount > 0 && row?.amount !== amount;
  })) throw new Error("Ledger verification did not match the payout plan; re-run dry-run before retrying");
  console.log(JSON.stringify({ verified: true, addedRows, addedCoins, weeks }));
}

async function main() {
  try {
    await withDataHealth(backfill);
  } finally {
    await (await getClient().catch(() => null))?.close();
  }
}

main().catch((error: unknown) => {
  // Don't print a connection string, cluster host, or credential-bearing stack.
  console.error(error instanceof Error && error.name === "Error" ? error.message : "Ceremony backfill could not verify the database operation");
  process.exitCode = 1;
});
