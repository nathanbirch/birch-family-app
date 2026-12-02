import { beforeEach, describe, expect, it, vi } from "vitest";
import { CHORE_POOLS } from "@/config/chore-rotation";
import { CHILD_IDS } from "@/config/family";
import { parseLocalDate } from "@/lib/dates";
import { reportDegraded } from "@/lib/data-health";
import { getChartTasksForChild } from "@/lib/stars/tasks";
import { planPayout, resolvePayoutWeeks } from "@/lib/ceremonies/payout-plan";
import { finishPayout } from "@/lib/ceremonies/payout-store";
import { finishCeremony } from "@/lib/ceremonies/actions";
import type { WeekMarks } from "@/lib/stars/counting";

const mocks = vi.hoisted(() => ({
  assertConversionIndex: vi.fn(),
  getConversionsForWeeks: vi.fn(),
  insertConversion: vi.fn(),
  getMarksForWeeks: vi.fn(),
  getCeremonyChorePools: vi.fn(),
  findCeremonyViews: vi.fn(),
  recordCompletion: vi.fn(),
  getCurrentUser: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/coins/store", () => mocks);
vi.mock("@/lib/stars/marks", () => mocks);
vi.mock("@/lib/stars/rotation-store", () => mocks);
vi.mock("@/lib/ceremonies/views-store", () => mocks);
vi.mock("@/lib/auth/dal", () => mocks);
vi.mock("@/lib/family-api/time", () => ({
  familyNow: () => ({ date: "2026-12-02", civilNoon: new Date(2026, 11, 2, 12) }),
}));

const WEEK = "2026-11-23";
const NOON = new Date(2026, 11, 2, 12);
const markSnapshot = () => {
  const marks = Object.fromEntries(CHILD_IDS.map((child) => [child, {}])) as WeekMarks;
  const monday = parseLocalDate(WEEK)!;
  for (const id of CHILD_IDS) {
    const task = getChartTasksForChild(CHORE_POOLS, monday, id, "hygiene")[0];
    marks[id][task.id] = [true, true];
  }
  return { [WEEK]: marks };
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getCurrentUser.mockResolvedValue({ displayName: "Family" });
  mocks.getCeremonyChorePools.mockResolvedValue(CHORE_POOLS);
  mocks.getMarksForWeeks.mockResolvedValue(markSnapshot());
  mocks.getConversionsForWeeks.mockResolvedValue(new Map());
  mocks.findCeremonyViews.mockResolvedValue([{ key: WEEK, autoCoinAward: true }]);
  mocks.insertConversion.mockImplementation(async ({ amount }) => ({ outcome: "converted", amount }));
});

describe("ceremony award planning", () => {
  it("resolves weekly and visible finished spans, not invalid or future weeks", () => {
    expect(resolvePayoutWeeks(WEEK, "2026-12-02", NOON)).toEqual([WEEK]);
    expect(resolvePayoutWeeks("six-weeks-of-stars", "2026-12-02", NOON)).toHaveLength(6);
    for (const key of ["2026-11-24", "2026-11-30", "summer-so-far", "2099-01-05"]) {
      expect(resolvePayoutWeeks(key, "2026-12-02", NOON)).toBeNull();
    }
  });

  it("uses weekly report arithmetic and does not duplicate overlapping weeks", () => {
    const plan = planPayout([WEEK, WEEK], CHORE_POOLS, markSnapshot());
    expect(plan).toHaveLength(5);
    expect(plan.map(({ amount }) => amount)).toEqual([2, 2, 2, 2, 2]);
  });
});

describe("ceremony coin settlement", () => {
  it("never trusts a caller’s amounts and never accepts unsigned requests", async () => {
    expect(await finishCeremony({ key: WEEK, amount: 499 })).toMatchObject({ ok: false });
    mocks.getCurrentUser.mockResolvedValue(null);
    expect(await finishCeremony({ key: WEEK })).toMatchObject({ ok: false });
    expect(mocks.insertConversion).not.toHaveBeenCalled();
  });

  it("settles every child once, preserves existing credits, and marks the actual completion", async () => {
    mocks.getConversionsForWeeks.mockResolvedValue(new Map([
      [`james:${WEEK}`, { childId: "james", amount: 7 }],
    ]));
    const out = await finishCeremony({ key: WEEK });
    expect(out).toMatchObject({ ok: true, credited: { hannah: 2, william: 2 }, existing: { james: 7 } });
    expect(mocks.assertConversionIndex).toHaveBeenCalledOnce();
    expect(mocks.insertConversion).toHaveBeenCalledTimes(4);
    expect(mocks.recordCompletion).toHaveBeenCalledExactlyOnceWith(WEEK);
  });

  it("blocks an old cash-era rewatch and an opened span overlapping a cash-era week", async () => {
    mocks.findCeremonyViews.mockResolvedValue([{ key: WEEK }]);
    expect(await finishPayout(WEEK, [WEEK], "Family")).toMatchObject({ ok: true, legacyWeeks: [WEEK] });
    mocks.findCeremonyViews.mockResolvedValue([
      { key: "six-weeks-of-stars", autoCoinAward: true }, { key: "2026-09-28" },
    ]);
    expect(await finishPayout("six-weeks-of-stars", ["2026-09-28"], "Family")).toMatchObject({ ok: true, legacyWeeks: ["2026-09-28"] });
    expect(mocks.getMarksForWeeks).not.toHaveBeenCalled();
    expect(mocks.insertConversion).not.toHaveBeenCalled();
  });

  it("refuses an unopened ceremony or degraded charts instead of saving zeros", async () => {
    mocks.findCeremonyViews.mockResolvedValueOnce([]);
    expect(await finishPayout(WEEK, [WEEK], "Family")).toMatchObject({ ok: false, retryable: false });
    mocks.getMarksForWeeks.mockImplementation(async () => { reportDegraded("stars"); return markSnapshot(); });
    expect(await finishCeremony({ key: WEEK })).toMatchObject({ ok: false, retryable: true });
    expect(mocks.insertConversion).not.toHaveBeenCalled();
  });

  it("safely revisits a settled event without reopening its correction window", async () => {
    mocks.findCeremonyViews.mockResolvedValue([{ key: WEEK, autoCoinAward: true, completedAt: NOON }]);
    expect(await finishCeremony({ key: WEEK })).toMatchObject({ ok: true, credited: {}, existing: {} });
    expect(mocks.getMarksForWeeks).not.toHaveBeenCalled();
    expect(mocks.insertConversion).not.toHaveBeenCalled();
  });

  it("recognizes a concurrent conversion on the same child/week without a duplicate", async () => {
    mocks.insertConversion.mockResolvedValueOnce({ outcome: "already-converted", amount: 2 });
    expect(await finishCeremony({ key: WEEK })).toMatchObject({ ok: true, existing: { james: 2 } });
  });
});
