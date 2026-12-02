import type { ChildId } from "@/config/family";

export const MATH_GAMES = ["pop-the-answer", "math-masters"] as const;
export type MathGame = (typeof MATH_GAMES)[number];
export const ACTIVE_MATH_GAME = "pop-the-answer" as const;
export const ROUND_SIZE = 10;
export const ADVANCE_SCORE = 8;
export const LEVELS = [
  "Add to 5", "Add to 10", "Add to 20", "Subtract within 10", "Subtract within 20",
  "Multiply by 2, 5 & 10", "Multiply by 3 & 4", "Multiply by 6–9",
  "Multiply & divide", "Mixed fact challenge",
] as const;

export const START_LEVEL: Record<ChildId, number> = {
  james: 1, william: 2, clara: 6, emily: 9, hannah: 10,
};

type Operation = "+" | "−" | "×" | "÷";
type Fact = { left: number; right: number; op: Operation; answer: number; key: string };
type FactRecall = { days: number; lastCorrectDay?: string; lastMissedDay?: string; misses?: number };
export type PopProgress = {
  level: number;
  round: number;
  step: number;
  score: number;
  revision: number;
  assisted: boolean;
  totalCorrect: number;
  recall: Record<string, FactRecall>;
  plan?: string[];
  lastRound: { score: number; levelUp: boolean } | null;
};

export function initialProgress(child: ChildId): PopProgress {
  return {
    level: START_LEVEL[child], round: 0, step: 0, score: 0, revision: 0,
    assisted: false, totalCorrect: 0, recall: {}, lastRound: null,
  };
}

function makeFact(left: number, right: number, op: Operation): Fact {
  const answer = op === "+" ? left + right : op === "−" ? left - right : op === "×" ? left * right : left / right;
  const key = [op, left, right].join(":");
  return { left, right, op, answer, key };
}

const pools = new Map<number, Fact[]>();
function pool(level: number): Fact[] {
  const saved = pools.get(level);
  if (saved) return saved;
  const result: Fact[] = [];
  const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const add = (max: number) => {
    for (const a of range(0, max)) for (const b of range(0, max - a))
      if (a + b > 0) result.push(makeFact(a, b, "+"));
  };
  const subtract = (max: number) => {
    for (const a of range(1, max)) for (const b of range(0, a))
      result.push(makeFact(a, b, "−"));
  };
  const times = (factors: number[], division = false) => {
    for (const a of factors) for (const b of range(1, 12)) {
      if (!division) result.push(makeFact(a, b, "×"), makeFact(b, a, "×"));
      else result.push(makeFact(a * b, a, "÷"));
    }
  };
  if (level <= 3) add([5, 10, 20][level - 1]);
  else if (level <= 5) subtract(level === 4 ? 10 : 20);
  else if (level === 6) times([2, 5, 10]);
  else if (level === 7) times([3, 4]);
  else if (level === 8) times([6, 7, 8, 9]);
  else {
    times(range(2, 12)); times(range(2, 12), true);
    if (level === 10) { add(20); subtract(20); }
  }
  const unique = [...new Map(result.map((fact) => [fact.key, fact])).values()];
  pools.set(level, unique);
  return unique;
}

function mix(n: number) {
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return (n ^ (n >>> 16)) >>> 0;
}

export function popQuestion(child: ChildId, progress: Pick<PopProgress, "level" | "round" | "step" | "plan">) {
  const { level, round, step } = progress;
  const seed = [...child].reduce((value, char) => (value * 31 + char.charCodeAt(0)) | 0, 0);
  const choices = pool(level);
  const offset = mix(seed + round * 811 + level * 43);
  // Deterministic per round, with no repeated exact prompts within a round.
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  let stride = Math.max(1, Math.floor(choices.length / 3));
  while (gcd(stride, choices.length) !== 1) stride++;
  const planned = progress.plan?.[step];
  const fact = (planned && catalog().get(planned)) || choices[(offset + step * stride) % choices.length];
  const answers = new Set([fact.answer]);
  const max = Math.max(level === 1 ? 5 : level === 2 ? 10 : 20, fact.answer + (level <= 2 ? 0 : 5));
  for (const distance of [1, -1, 2, -2, 3, -3, 4, -4])
    if (answers.size < (level === 1 ? 3 : 4) && fact.answer + distance >= 0 && fact.answer + distance <= max)
      answers.add(fact.answer + distance);
  return {
    ...fact, id: [level, round, step, fact.key].join("_"),
    choices: [...answers].sort((a, b) => mix(offset + a * 409 + step * 13) - mix(offset + b * 409 + step * 13)),
  };
}

let allFacts: Map<string, Fact> | undefined;
function catalog() {
  allFacts ??= new Map(LEVELS.flatMap((_, index) => pool(index + 1)).map((fact) => [fact.key, fact]));
  return allFacts;
}

function elapsedDays(from: string | undefined, day: string) {
  return from ? (Date.parse(day) - Date.parse(from)) / 86_400_000 : Infinity;
}

export function planPopRound(child: ChildId, progress: PopProgress, day: string) {
  const review = Object.entries(progress.recall)
    .filter(([key, memory]) => catalog().has(key) && (
      (!!memory.lastMissedDay && memory.lastMissedDay >= (memory.lastCorrectDay ?? "")) ||
      elapsedDays(memory.lastCorrectDay, day) >= [1, 1, 3, 7][memory.days]
    ))
    .sort(([a, am], [b, bm]) => {
      const missed = (m: FactRecall) => !!m.lastMissedDay && m.lastMissedDay >= (m.lastCorrectDay ?? "");
      return Number(missed(bm)) - Number(missed(am)) || am.days - bm.days ||
        (am.lastCorrectDay ?? "").localeCompare(bm.lastCorrectDay ?? "") || a.localeCompare(b);
    })
    .slice(0, 3).map(([key]) => key);
  const current = Array.from({ length: pool(progress.level).length }, (_, step) =>
    popQuestion(child, { level: progress.level, round: progress.round, step }).key
  ).filter((key) => !review.includes(key));
  for (let i = 0; i < review.length; i++) current.splice(i * 3 + 1, 0, review[i]);
  return current.slice(0, ROUND_SIZE);
}

export type PopInput = { child: ChildId; revision: number; questionId: string; answer: number | null };
export type PopFeedback = "correct" | "retry" | "timeout" | "stale";
export type PopResult = { progress: PopProgress; feedback: PopFeedback };

export function applyPopAnswer(state: PopProgress, input: PopInput, day: string): PopResult {
  const question = popQuestion(input.child, state);
  if (state.revision !== input.revision || question.id !== input.questionId)
    return { progress: state, feedback: "stale" };
  if (input.answer !== null && !question.choices.includes(input.answer))
    throw new Error("Answer is not one of these bubbles.");
  const right = input.answer === question.answer;
  if (input.answer !== null && !right && state.assisted)
    return { progress: state, feedback: "retry" };
  const next = { ...state, revision: state.revision + 1 };
  if (!right && !state.assisted) {
    const prior = state.recall[question.key];
    next.recall = {
      ...state.recall,
      [question.key]: { ...prior, days: prior?.days ?? 0, lastMissedDay: day, misses: Math.min(99, (prior?.misses ?? 0) + 1) },
    };
  }
  if (input.answer !== null && !right)
    return { progress: { ...next, assisted: true }, feedback: "retry" };
  next.step++;
  next.assisted = false;
  if (right) next.totalCorrect++;
  if (right && !state.assisted) {
    next.score++;
    const previous = state.recall[question.key];
    next.recall = {
      ...state.recall,
      [question.key]: {
        days: Math.min(3, (previous?.days ?? 0) + Number(previous?.lastCorrectDay !== day)),
        lastCorrectDay: day,
        ...(previous?.misses ? { misses: previous.misses } : {}),
      },
    };
  }
  if (next.step === ROUND_SIZE) {
    const levelUp = next.score >= ADVANCE_SCORE && next.level < LEVELS.length;
    next.lastRound = { score: next.score, levelUp };
    next.level += levelUp ? 1 : 0;
    next.step = 0;
    next.round++;
    next.score = 0;
    next.plan = planPopRound(input.child, next, day);
  }
  return { progress: next, feedback: right ? "correct" : "timeout" };
}

export function mathDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Boise", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
