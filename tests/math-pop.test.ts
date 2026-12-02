import { describe, expect, it } from "vitest";
import { CHILD_IDS, type ChildId } from "@/config/family";
import { GRADE_SIX_TOPICS } from "@/lib/math/gradeSix";
import { LEVELS, applyPopAnswer, changePopDifficulty, initialProgress, planPopRound, popPoints, popQuestion, popStats, type PopProgress } from "@/lib/math/model";

const day = "2026-12-02";
const answer = (child: ChildId, state: PopProgress, value: number | null, at = day, elapsedMs?: number) =>
  applyPopAnswer(state, { child, revision: state.revision, questionId: popQuestion(child, state).id, answer: value, elapsedMs }, at);
const perfectRound = (child: ChildId, initial: PopProgress, at: string, ms?: number) => {
  let state = initial;
  for (let i = 0; i < 10; i++) state = answer(child, state, popQuestion(child, state).answer, at, ms).progress;
  return state;
};

describe("Pop the Answer practice engine", () => {
  it("starts each child at the grade-appropriate level and generates safe, unique rounds", () => {
    expect(CHILD_IDS.map((id) => initialProgress(id).level)).toEqual([10, 9, 6, 2, 1]);
    for (const child of CHILD_IDS) for (let level = 1; level <= LEVELS.length; level++) {
      for (let round = 0; round < 8; round++) {
        const facts = Array.from({ length: 10 }, (_, step) => popQuestion(child, { level, round, step }));
        expect(new Set(facts.map((f) => f.key)).size).toBe(10);
        for (const fact of facts) {
          expect(fact.choices).toHaveLength(level === 1 && child !== "hannah" ? 3 : 4);
          expect(new Set(fact.choices).size).toBe(fact.choices.length);
          expect(fact.choices).toContain(fact.answer);
          expect(fact.choices.every((value) => Number.isFinite(value))).toBe(true);
          if (child !== "hannah") {
            expect(fact.choices.every((value) => Number.isInteger(value) && value >= 0)).toBe(true);
            if (level === 1) expect(fact.answer).toBeLessThanOrEqual(5);
          }
        }
      }
    }
  });
  it("teaches sixth-grade topics, including decimals and negatives, even after an old fact or a slow answer", () => {
    const child = "hannah";
    const before = { ...initialProgress(child), plan:["+:1:1"], recall:{"+:1:1":{ days:0,lastMissedDay:day }}, world:{lifetime:2,day,today:1,recent:[]} };
    const first = popQuestion(child,before);
    expect(first.key).toMatch(/^g6:/);
    const after = answer(child,before,first.answer,day,13_000).progress;
    const gentler = popQuestion(child,after);
    expect(gentler.key).toMatch(/^g6:/);
    expect(gentler.topic).toBe("Fractions");
    expect(after.world).toBe(before.world);
    const questions = planPopRound(child,after,day).map((key)=>popQuestion(child,{...after,plan:[key],step:0}));
    expect(questions.map(q=>q.topic)).toEqual(expect.arrayContaining([...GRADE_SIX_TOPICS]));
    expect(questions.some(q=>q.answer < 0)).toBe(true);
    expect(questions.some(q=>!Number.isInteger(q.answer))).toBe(true);
    expect(questions.every(q=>q.prompt&&q.choices.includes(q.answer)&&q.choices.length===4)).toBe(true);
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
  it("allows only one qualifying practice day per date; speed is not needed to level up", () => {
    const child = "clara";
    const first = perfectRound(child, initialProgress(child), day, 6000);
    expect(first.lastRound).toMatchObject({ score: 10, levelUp: false, practiceDays: 1 });
    expect(first.level).toBe(6);
    const same = perfectRound(child, first, day, 500);
    expect(same.level).toBe(6);
    expect(same.qualifyingDays).toEqual([day]);
    const across = perfectRound(child, same, "2026-12-03", 6000);
    expect(across.level).toBe(7);
    expect(across.lastRound).toMatchObject({ score: 10, levelUp: true, practiceDays: 2 });
    expect(across.qualifyingDays).toEqual([]);
    expect(new Set(across.plan).size).toBe(10);
  });
  it("reacts to a long pause and offers a gentler next fact without imposing a timer", () => {
    const child = "clara";
    const start = initialProgress(child);
    const correct = popQuestion(child, start).answer;
    const slow = answer(child, start, correct, day, 15_000);
    const normal = answer(child, start, correct, day, 2_000);
    expect(slow.progress.support).toBe(3);
    expect(normal.progress.support).toBe(0);
    const next = popQuestion(child, slow.progress);
    expect(next.op).toBe("+");
    expect(next.answer).toBeLessThanOrEqual(10);
    const onlySlow = perfectRound(child, start, day, 15_000);
    expect(onlySlow.lastRound).toMatchObject({ practiceDays: 0, levelUp: false });
  });
  it("keeps older review facts in a round and blocks promotion when review is missed", () => {
    const child = "hannah";
    const seed = { ...initialProgress(child), qualifyingDays: [day] };
    const reviewKeys = [1,3].map((step) => popQuestion(child, {...seed, step}).key);
    let state: PopProgress = { ...seed, plan: Array.from({length:10},(_,step)=>popQuestion(child,{...seed,step}).key), reviewKeys };
    for (let i = 0; i < 10; i++) {
      const q = popQuestion(child,state);
      expect(q.isReview).toBe(i === 1 || i === 3);
      state = answer(child,state,q.isReview ? null : q.answer,"2026-12-03",3000).progress;
    }
    expect(state.lastRound).toMatchObject({ score: 8, levelUp: false, review: { correct: 0, total: 2 } });
    expect(state.plan).toEqual(expect.arrayContaining(reviewKeys));
    expect(popStats(state)).toMatchObject({firstTry:8,questions:10,reviewCorrect:0,reviewQuestions:2,bestRound:1080});
  });
  it("mixes counting with known operations and raises counting steps after consistent fluency", () => {
    const james = initialProgress("james");
    const william = initialProgress("william");
    const counts = (child: ChildId, state: PopProgress) => planPopRound(child,state,day)
      .map((key) => popQuestion(child,{...state,plan:[key],step:0}))
      .filter((q) => q.op === "skip");
    expect(counts("james",james).length).toBeGreaterThan(0);
    for (const q of counts("james",james)) {
      expect(q.right).toBe(1);
      expect(q.answer).toBe(q.sequence![2]+1);
    }
    expect(counts("william",{...william,level:3,fastStreak:3}).every((q)=>[2,5,10].includes(q.right))).toBe(true);
    const older = {...initialProgress("emily"),level:9};
    const ops = planPopRound("emily",older,day).map((key)=>popQuestion("emily",{...older,plan:[key],step:0}).op);
    expect(ops).toEqual(expect.arrayContaining(["+","−","×","÷","skip"]));
  });
  it("awards optional speed points, but never speed credit for assisted work or a replay", () => {
    expect([undefined,1000,3000,5000,9000,12000].map((ms)=>popPoints(true,ms))).toEqual([100,150,135,120,110,100]);
    expect(popPoints(false,500)).toBe(25);
    const start = initialProgress("james");
    const q = popQuestion("james",start);
    const input = {child:"james" as const, revision:start.revision,questionId:q.id,answer:q.answer,elapsedMs:1900};
    const result=applyPopAnswer(start,input,day);
    expect(result.points).toBe(150);
    expect(popStats(result.progress)).toMatchObject({points:150,firstTry:1,bestStreak:1,fastestMs:1900});
    expect(applyPopAnswer(result.progress,input,day).feedback).toBe("stale");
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


it("replaces a bubble without scoring or demoting and keeps a missed review in the round", () => {
  const child = "clara";
  const start = initialProgress(child);
  const keys = planPopRound(child, start, day);
  const original = popQuestion(child, {...start, plan:keys});
  const state = {...start, plan:keys, reviewKeys:[original.key], recall:{[original.key]:{days:0,lastMissedDay:day}}};
  const input = {child, revision:state.revision, questionId:original.id, direction:"easier"} as const;
  const change = changePopDifficulty(state,input);
  expect(change.outcome).toBe("changed");
  expect(change.progress).toMatchObject({level:start.level, step:start.step, score:start.score, adjustment:"easier"});
  expect(change.progress.recall).toBe(state.recall);
  expect(change.progress.plan?.slice(1)).toContain(original.key);
  expect(popStats(change.progress)).toEqual(popStats(start));
  const q = popQuestion(child,change.progress);
  expect(q.id).not.toBe(original.id);
  expect(q.answer).toBeLessThanOrEqual(15);
  expect(changePopDifficulty(change.progress,input).outcome).toBe("stale");
  expect(changePopDifficulty(change.progress,{...input,revision:change.progress.revision,questionId:q.id,direction:"harder"}).outcome).toBe("unchanged");
  const finished = answer(child, change.progress, q.answer);
  expect(finished.progress.adjustment).toBeUndefined();
  expect(popQuestion(child,finished.progress).id).not.toBe(q.id);
});

it("can stretch a beginner without moving them out of their current level", () => {
  const child = "james";
  const start = initialProgress(child);
  const q = popQuestion(child,start);
  const change = changePopDifficulty(start,{child,direction:"harder",revision:start.revision,questionId:q.id});
  expect(change.outcome).toBe("changed");
  expect(change.progress.level).toBe(1);
  expect(popQuestion(child, change.progress).answer).toBeGreaterThan(5);
  expect(change.progress.score).toBe(0);
});
