import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ user: vi.fn(), store: vi.fn(), quest: vi.fn(), adjust: vi.fn() }));
vi.mock("@/lib/auth/dal", () => ({ getCurrentUser: mocks.user }));
vi.mock("@/lib/math/store", () => ({ storePopAnswer: mocks.store, storePopQuest: mocks.quest, storePopDifficulty: mocks.adjust }));
import { finishPopChallenge, setBubbleDifficulty, submitPopAnswer } from "@/app/(app)/pop-the-answer/actions";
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
  await submitPopAnswer({ ...input, answer: -4.25 });
  expect(mocks.store).toHaveBeenLastCalledWith({ ...input, answer: -4.25 });
});

it("requires a signed-in family session and a complete challenge before saving a world star", async () => {
  const input = { child: "clara", id: "6338e5b2-f8cc-4be3-a157-8164e991f274", activeMs: 180000, startQuestions: 27 };
  mocks.user.mockResolvedValueOnce(null);
  await expect(finishPopChallenge(input)).rejects.toThrow("Sign in");
  mocks.user.mockResolvedValue({ id: "family" });
  await expect(finishPopChallenge({ ...input, activeMs: 179999 })).rejects.toThrow();
  await expect(finishPopChallenge({ ...input, id: "not-a-valid-quest" })).rejects.toThrow();
  expect(mocks.quest).not.toHaveBeenCalled();
  await finishPopChallenge(input);
  expect(mocks.quest).toHaveBeenCalledExactlyOnceWith(input);
});

it("difficulty preferences require an authenticated account and never accept a level or answer from the client", async () => {
  const input = { child:"clara", direction:"easier", revision:1, questionId:"current:fact" };
  mocks.user.mockResolvedValueOnce(null);
  await expect(setBubbleDifficulty(input)).rejects.toThrow("Sign in");
  mocks.user.mockResolvedValue({ id:"family" });
  await expect(setBubbleDifficulty({...input, level:9})).rejects.toThrow();
  expect(mocks.adjust).not.toHaveBeenCalled();
  await setBubbleDifficulty(input);
  expect(mocks.adjust).toHaveBeenCalledExactlyOnceWith(input);
});
