import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  hasParentPinUnlock: vi.fn(),
  recordFheRewind: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("@/lib/auth/dal", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/auth/parent-pin", () => ({ hasParentPinUnlock: mocks.hasParentPinUnlock }));
vi.mock("@/lib/fhe/store", () => ({ recordFheRewind: mocks.recordFheRewind }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));

import { rewindFamilyNight } from "@/lib/fhe/actions";

const id = "4bfbfe04-ba02-4df1-9f0d-bfb99c72eec7";
const input = { id, weekStart: "2026-12-13" };

describe("Family Night rollback server action", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("checks actual sign-in before unlocking or writing", async () => {
    mocks.requireUser.mockRejectedValue(new Error("signed out"));
    await expect(rewindFamilyNight(input)).rejects.toThrow("signed out");
    expect(mocks.hasParentPinUnlock).not.toHaveBeenCalled();
    expect(mocks.recordFheRewind).not.toHaveBeenCalled();
  });

  it("refuses a direct mutation without an unlocked parent session", async () => {
    await expect(rewindFamilyNight(input)).resolves.toMatchObject({ ok: false });
    expect(mocks.recordFheRewind).not.toHaveBeenCalled();
  });

  it("uses the family's Sunday and only invalidates after a confirmed save", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-12-20T04:00:00.000Z"));
      mocks.hasParentPinUnlock.mockResolvedValue(true);
      await expect(rewindFamilyNight({ id, weekStart: "2026-12-20" })).resolves.toMatchObject({ok:false});
      expect(mocks.recordFheRewind).not.toHaveBeenCalled();
      mocks.recordFheRewind.mockRejectedValueOnce(new Error("uncertain write"));
      await expect(rewindFamilyNight(input)).resolves.toMatchObject({ok:false});
      expect(mocks.revalidatePath).not.toHaveBeenCalled();
      await expect(rewindFamilyNight(input)).resolves.toEqual({ok:true});
      expect(mocks.recordFheRewind.mock.calls).toEqual([[id,"2026-12-13"],[id,"2026-12-13"]]);
      expect(mocks.revalidatePath).toHaveBeenCalledWith("/turns");
    } finally {
      vi.useRealTimers();
    }
  });
});
