import { describe, expect, it } from "vitest";
import { CHILD_IDS, type ChildId } from "@/config/family";
import { LEVELS, applyPopAnswer, initialProgress, planPopRound, popQuestion, type PopProgress } from "@/lib/math/model";

const day = "2026-12-02";
const answer = (child: ChildId, state: PopProgress, value: number | null, at = day) =>
  applyPopAnswer(state, { child, revision: state.revision, questionId: popQuestion(child, state).id, answer: value }, at);

describe("Pop the Answer practice engine", () => {
  it("starts each child at the grade-appropriate level and generates safe, unique rounds", () => {
    expect(CHILD_IDS.map((id) => initialProgress(id).level)).toEqual([10, 9, 6, 2, 1]);
    for (const child of CHILD_IDS) for (let level = 1; level <= LEVELS.length; level++) {
      for (let round = 0; round < 8; round++) {
        const facts = Array.from({ length: 10 }, (_, step) => popQuestion(child, { level, round, step }));
        expect(new Set(facts.map((f) => f.key)).size).toBe(10);
        for (const fact of facts) {
          expect(fact.choices).toHaveLength(level === 1 ? 3 : 4);
          expect(new Set(fact.choices).size).toBe(fact.choices.length);
          expect(fact.choices).toContain(fact.answer);
          expect(fact.choices.every((value) => Number.isInteger(value) && value >= 0)).toBe(true);
          if (level === 1) expect(fact.answer).toBeLessThanOrEqual(5);
        }
      }
    }
  });
  it("keeps the question after a miss, saves the next question after a correct answer, and queues missed facts", () => {
    const initial = initialProgress("william");
    const fact = popQuestion("william", initial);
    const incorrect = fact.choices.find((x) => x !== fact.answer)!;
    const wrong = answer("william", initial, incorrect);
    expect(wrong.feedback).toBe("retry");
    expect(wrong.progress.assisted).toBe(true);
    expect(wrong.progress.recall[fact.key]).toMatchObject({ days: 0, misses: 1 });
    expect(popQuestion("william", wrong.progress).id).toBe(fact.id);
    expect(answer("william", wrong.progress, incorrect).progress).toBe(wrong.progress);
    const corrected = answer("william", wrong.progress, fact.answer).progress;
    expect(corrected.step).toBe(1);
    expect(corrected.score).toBe(0);
    expect(planPopRound("william", corrected, day)).toContain(fact.key);
    expect(initialProgress("james").step).toBe(0);
  });
  it("advances only with at least eight first-try answers; timed-out answers earn no credit", () => {
    for (const score of [7,8]) {
      let progress = initialProgress("clara");
      for (let i = 0; i < 10; i++) {
        const question = popQuestion("clara", progress);
        progress = answer("clara", progress, i < score ? question.answer : null).progress;
      }
      expect(progress.round).toBe(1);
      expect(progress.step).toBe(0);
      expect(progress.lastRound).toEqual({ score, levelUp: score === 8 });
      expect(progress.level).toBe(score === 8 ? 7 : 6);
      expect(new Set(progress.plan).size).toBe(10);
    }
  });
  it("requires three separate unhinted days; replay or unknown bubble cannot distort progress", () => {
    const start = initialProgress("hannah");
    const fact = popQuestion("hannah", start);
    const actual = { child: "hannah" as const, revision: start.revision, questionId: fact.id, answer: fact.answer };
    let progress = applyPopAnswer(start, actual, day).progress;
    expect(applyPopAnswer(progress, actual, day)).toEqual({ progress, feedback: "stale" });
    expect(() => applyPopAnswer(start, { ...actual, answer: 199 }, day)).toThrow();
    for (const d of [day, "2026-12-03", "2026-12-07", "2026-12-14"]) {
      progress = { ...progress, plan: [fact.key], step: 0 };
      progress = answer("hannah", progress, fact.answer, d).progress;
    }
    expect(progress.recall[fact.key]).toMatchObject({ days: 3, lastCorrectDay: "2026-12-14" });
  });
});
