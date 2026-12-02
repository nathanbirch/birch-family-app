import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { QUEST_DURATION_MS, applyPopAnswer, awardPopQuest, initialProgress, popQuestion } from "@/lib/math/model";
import { useQuestTimer } from "@/components/math/useQuestTimer";

it("awards one trail star per completed challenge, preserves skill level, and resets the daily number", () => {
  const child = "clara";
  const initial = initialProgress(child);
  const fact = popQuestion(child, initial);
  const played = applyPopAnswer(initial, {child, revision: initial.revision, questionId: fact.id, answer: fact.answer}, "2026-12-02").progress;
  const input = {child: child as "clara", id: "6338e5b2-f8cc-4be3-a157-8164e991f274", activeMs: QUEST_DURATION_MS, startQuestions: 0};
  expect(awardPopQuest(initial, input, "2026-12-02").outcome).toBe("unfinished");
  expect(awardPopQuest(played, {...input, activeMs: QUEST_DURATION_MS - 1}, "2026-12-02").outcome).toBe("unfinished");
  const win = awardPopQuest(played, input, "2026-12-02");
  expect(win).toMatchObject({outcome:"won",number:1,progress:{level:initial.level,score:played.score,world:{lifetime:1, day:"2026-12-02",today:1}}});
  expect(awardPopQuest(win.progress, input, "2026-12-03")).toEqual(win);
  const otherFact = popQuestion(child, win.progress);
  const resumed = applyPopAnswer(win.progress, {child, revision:win.progress.revision,questionId:otherFact.id,answer:otherFact.answer}, "2026-12-03").progress;
  const tomorrow = awardPopQuest(resumed, {...input,id:"85083517-f6c7-4571-aba3-0c7dd7cf2604",startQuestions:1}, "2026-12-03");
  expect(tomorrow).toMatchObject({outcome:"won",number:1,progress:{level:initial.level,world:{lifetime:2,day:"2026-12-03",today:1}}});
});

it("counts active challenge time, excluding background and paused time", () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "performance"] });
  let hidden = false;
  const original = Object.getOwnPropertyDescriptor(document, "hidden");
  Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
  const q = { id: "quest", startQuestions: 0, number: 1 };
  const timer = renderHook(({ pause }) => useQuestTimer(q, pause), { initialProps: { pause: false } });
  try {
    expect(timer.result.current).toBe(180000);
    act(() => vi.advanceTimersByTime(60_100));
    expect(Math.ceil(timer.result.current / 1000)).toBe(120);
    act(() => { hidden = true; document.dispatchEvent(new Event("visibilitychange")); vi.advanceTimersByTime(190000); });
    expect(Math.ceil(timer.result.current / 1000)).toBe(120);
    act(() => { hidden = false; document.dispatchEvent(new Event("visibilitychange")); });
    timer.rerender({ pause: true });
    act(() => vi.advanceTimersByTime(120000));
    expect(Math.ceil(timer.result.current / 1000)).toBe(120);
    timer.rerender({ pause: false });
    act(() => vi.advanceTimersByTime(120200));
    expect(timer.result.current).toBe(0);
  } finally {
    timer.unmount();
    if (original) Object.defineProperty(document, "hidden", original);
    else Reflect.deleteProperty(document, "hidden");
    vi.useRealTimers();
  }
});
