import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ user: vi.fn(), store: vi.fn() }));
vi.mock("@/lib/auth/dal", () => ({ getCurrentUser: mocks.user }));
vi.mock("@/lib/math/store", () => ({ storePopAnswer: mocks.store }));
import { submitPopAnswer } from "@/app/(app)/pop-the-answer/actions";
beforeEach(() => vi.resetAllMocks());

it("denies anonymous and malformed submits before touching the private game collection", async () => {
  const input = { child: "clara", revision: 0, questionId: "example", answer: 4 };
  mocks.user.mockResolvedValueOnce(null);
  await expect(submitPopAnswer(input)).rejects.toThrow("Sign in");
  mocks.user.mockResolvedValue({ id: "family" });
  await expect(submitPopAnswer({ ...input, child: "nathan" })).rejects.toThrow();
  await expect(submitPopAnswer({ ...input, extra: true })).rejects.toThrow();
  expect(mocks.store).not.toHaveBeenCalled();
  await submitPopAnswer(input);
  expect(mocks.store).toHaveBeenCalledExactlyOnceWith(input);
});
