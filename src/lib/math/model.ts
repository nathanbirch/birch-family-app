import type { ChildId } from "@/config/family";
import { GRADE_SIX_BANK, GRADE_SIX_TOPICS, gradeSixProblem } from "./gradeSix";

export const MATH_GAMES = ["pop-the-answer", "math-masters"] as const;
export type MathGame = (typeof MATH_GAMES)[number];
export const ACTIVE_MATH_GAME = "pop-the-answer" as const;
export const ROUND_SIZE = 10;
export const ADVANCE_SCORE = 8;
export const LEVEL_UP_DAYS = 2;
export const SLOW_ANSWER_MS = 8_000;
export const QUEST_DURATION_MS = 180_000;
export const LEVELS = [
  "Add to 5", "Add to 10", "Add to 20", "Subtract within 10", "Subtract within 20",
  "Multiply by 2, 5 & 10", "Multiply by 3 & 4", "Multiply by 6–9",
  "Multiply & divide", "Mixed fact challenge", "Mixed math to 50",
  "Add & subtract to 100", "Big multiplication", "Math facts all-star",
] as const;

export const START_LEVEL: Record<ChildId, number> = {
  james: 1, william: 2, clara: 6, emily: 9, hannah: 10,
};

type Operation = "+" | "−" | "×" | "÷" | "skip";
type Fact = { left: number; right: number; op: Operation; answer: number; key: string };
type FactRecall = { days: number; lastCorrectDay?: string; lastMissedDay?: string; misses?: number; lastOfferedRound?: number };
export type PopStats = {
  points: number; questions: number; firstTry: number; reviewQuestions: number; reviewCorrect: number;
  streak: number; bestStreak: number; bestRound: number; roundPoints: number;
  reviewSeenThisRound: number; reviewCorrectThisRound: number; normalCorrectThisRound?: number; fastestMs?: number;
};
const EMPTY_STATS: PopStats = {
  points: 0, questions: 0, firstTry: 0, reviewQuestions: 0, reviewCorrect: 0,
  streak: 0, bestStreak: 0, bestRound: 0, roundPoints: 0, reviewSeenThisRound: 0, reviewCorrectThisRound: 0,
};
export function popStats(progress: PopProgress): PopStats { return progress.stats ?? EMPTY_STATS; }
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
  reviewKeys?: string[];
  support?: number;
  adjustment?: PopDifficulty;
  deferredReviewThisRound?: number;
  fastStreak?: number;
  qualifyingDays?: string[];
  world?: { lifetime: number; day: string; today: number; recent: { id: string; day: string; number: number }[] };
  stats?: PopStats;
  lastRound: { score: number; levelUp: boolean; points?: number; practiceDays?: number; review?: { correct: number; total: number } } | null;
};

export function initialProgress(child: ChildId): PopProgress {
  return {
    level: START_LEVEL[child], round: 0, step: 0, score: 0, revision: 0,
    assisted: false, totalCorrect: 0, recall: {}, lastRound: null,
  };
}

function makeFact(left: number, right: number, op: Operation): Fact {
  const answer = op === "+" ? left + right : op === "−" ? left - right : op === "×" ? left * right : op === "skip" ? left + 3 * right : left / right;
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
  else if (level <= 10) {
    times(range(2, 12)); times(range(2, 12), true);
    if (level === 10) { add(20); subtract(20); }
  } else {
    // Curated higher-tier banks mix operations without overwhelming review history.
    if (level === 11 || level === 12 || level === 14) {
      const cap = level === 11 ? 50 : 100;
      for (const smaller of range(6, 28)) for (const bigger of range(cap === 50 ? 19 : 42, cap)) {
        if ((smaller * 7 + bigger) % 11 !== 0) continue;
        if (bigger + smaller <= cap) result.push(makeFact(bigger, smaller, "+"));
        if (bigger >= smaller) result.push(makeFact(bigger, smaller, "−"));
      }
    }
    if (level === 11) { times(range(6, 12)); times(range(6, 12), true); }
    if (level >= 13) for (const a of range(13, level === 13 ? 19 : 29)) for (const b of range(2, level === 13 ? 9 : 12)) {
      result.push(makeFact(a, b, "×"), makeFact(a * b, b, "÷"));
    }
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

export function popQuestion(child: ChildId, progress: Pick<PopProgress, "level" | "round" | "step" | "plan" | "reviewKeys">) {
  const { level, round, step } = progress;
  const seed = [...child].reduce((value, char) => (value * 31 + char.charCodeAt(0)) | 0, 0);
  const choices = pool(level);
  const offset = mix(seed + round * 811 + level * 43);
  // Deterministic per round, with no repeated exact prompts within a round.
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  let stride = Math.max(1, Math.floor(choices.length / 3));
  while (gcd(stride, choices.length) !== 1) stride++;
  const planned = progress.plan?.[step];
  if (child === "hannah") {
    const topic = GRADE_SIX_TOPICS[(step + round) % GRADE_SIX_TOPICS.length]!;
    const candidates = GRADE_SIX_BANK.filter((p) => p.topic === topic);
    const problem = (planned && gradeSixProblem(planned)) ||
      candidates[(offset + step * 13 + (step >= GRADE_SIX_TOPICS.length ? 1 : 0)) % candidates.length]!;
    const offsets = problem.answer < 0
      ? [Math.abs(problem.answer) * 2, -1, 1]
      : [offset % 2 ? 1 : -1, offset % 2 ? -2 : 2, offset % 3 ? 3 : -3, 4, 5].map(x => x * problem.quantum);
    const answers = new Set([problem.answer, ...offsets.map(x => Number((problem.answer + x).toFixed(2))).filter(x=>problem.answer < 0 || x >= 0)]);
    return {
      op: "+" as Operation, left: 0, right: 0, sequence: undefined,
      ...problem, isReview: progress.reviewKeys?.includes(problem.key) ?? false,
      id: [level, round, step, problem.key].join("_"),
      choices: [...answers].slice(0,4).sort((a,b)=>mix(offset + Math.round(a * 100) * 409 + step * 13) - mix(offset + Math.round(b * 100) * 409 + step * 13)),
    };
  }
  const fact = (planned && catalog().get(planned)) || choices[(offset + step * stride) % choices.length];
  const answers = new Set([fact.answer]);
  const max = Math.max(level === 1 ? 5 : level === 2 ? 10 : 20, fact.answer + (level <= 2 ? 0 : 5));
  for (const distance of [1, -1, 2, -2, 3, -3, 4, -4])
    if (answers.size < (level === 1 ? 3 : 4) && fact.answer + distance >= 0 && fact.answer + distance <= max)
      answers.add(fact.answer + distance);
  return {
    ...fact, prompt: undefined, gradeHint: undefined, topic: undefined, isReview: progress.reviewKeys?.includes(fact.key) ?? false, sequence: fact.op === "skip" ? [fact.left, fact.left + fact.right, fact.left + fact.right * 2] : undefined, id: [level, round, step, fact.key].join("_"),
    choices: [...answers].sort((a, b) => mix(offset + a * 409 + step * 13) - mix(offset + b * 409 + step * 13)),
  };
}

const countPools = new Map<number, Fact[]>();
function countFacts(level: number) {
  const saved = countPools.get(level);
  if (saved) return saved;
  const strides = level === 1 ? [1] : level <= 3 ? [1, 2] : level <= 5 ? [2, 5, 10] : level <= 7 ? [2, 3, 4, 5, 10] : [2, 3, 4, 5, 6, 7, 8, 9, 10, 12];
  const facts = strides.flatMap((stride) => {
    const starts = level <= 2 ? [0, 1, 2] : [0, stride, 2 * stride, 3 * stride, 4 * stride, 5 * stride, 7 * stride];
    return starts.map((start) => makeFact(start, stride, "skip"));
  });
  countPools.set(level, facts);
  return facts;
}
let allFacts: Map<string, Fact> | undefined;
function catalog() {
  allFacts ??= new Map(LEVELS.flatMap((_, index) => [...pool(index + 1), ...countFacts(index + 1)]).map((fact) => [fact.key, fact]));
  return allFacts;
}

function elapsedDays(from: string | undefined, day: string) {
  return from ? (Date.parse(day) - Date.parse(from)) / 86_400_000 : Infinity;
}

function missed(memory: FactRecall) {
  return !!memory.lastMissedDay && memory.lastMissedDay >= (memory.lastCorrectDay ?? "");
}

function candidateFacts(level: number, supported: boolean) {
  const withinLevel = pool(level);
  if (level <= 3) {
    if (!supported) return withinLevel;
    return level === 1 ? withinLevel.filter((f) => f.answer <= 3) : pool(level - 1);
  }
  if (supported) {
    if (level <= 5) return [...pool(level - 2), ...withinLevel.filter((f) => f.left <= 7)];
    if (level <= 8) return [...pool(2), ...pool(4), ...pool(6).filter((f) => f.left <= 5 && f.right <= 5 && f.answer <= 15)];
    return [...pool(3), ...pool(4), ...pool(9).filter((f) => f.op === "×" ? f.left <= 5 && f.right <= 6 : f.left <= 30 && f.right <= 5)];
  }
  if (level <= 5) return [...withinLevel, ...pool(level - 2)];
  if (level <= 7) return [...withinLevel, ...pool(3), ...pool(4)];
  if (level === 8) return [...withinLevel, ...pool(3), ...pool(5), ...pool(9).filter((f) => f.op === "÷" && f.left <= 40)];
  if (level === 9) return [...withinLevel, ...pool(3), ...pool(5)];
  if (level === 12 || level === 13) return [...withinLevel, ...pool(11)];
  return withinLevel;
}

function nextPracticeKey(child: ChildId, progress: PopProgress, step: number, used: string[], support: boolean, manual?: PopDifficulty) {
  if (child === "hannah") {
    const topic = GRADE_SIX_TOPICS[(step + progress.round) % GRADE_SIX_TOPICS.length];
    const filtered = GRADE_SIX_BANK.filter((p) => p.topic === topic && !used.includes(p.key));
    const stretch = !support && (manual === "harder" || (progress.fastStreak ?? 0) >= 2 || (progress.level > 10 ? step % 2 === 0 : step % 4 === 0));
    const preferred = filtered.filter((p) => p.stretch === stretch);
    const candidates = preferred.length ? preferred : filtered;
    return candidates[mix(progress.level * 241 + progress.round * 179 + step * 37) % candidates.length]?.key;
  }
  const targetLevel = manual === "harder" ? Math.min(LEVELS.length, progress.level + 1) : progress.level;
  const countLevel = support ? Math.max(1, targetLevel - 2) : targetLevel + ((progress.fastStreak ?? 0) >= 3 ? 1 : 0);
  const counts = countFacts(countLevel).filter((f) => targetLevel !== 1 || f.answer <= 5);
  const remaining = [...candidateFacts(targetLevel, support), ...counts].filter((fact) => !used.includes(fact.key));
  const canMix = progress.level >= 4;
  const operationOrder = progress.level >= 8
    ? ["×", "+", "÷", "−", "×", "÷"] : progress.level >= 6
      ? ["×", "+", "×", "−"] : ["−", "+", "−"];
  const focus = step % 4 === 2 ? "skip" : canMix ? operationOrder[step % operationOrder.length] : "+";
  const matches = remaining.filter((fact) => fact.op === focus);
  let candidates = matches.length ? matches : remaining;
  if (manual === "harder") {
    const carried = new Set(candidateFacts(progress.level, false).map((f) => f.key));
    const stretch = candidates.filter((f) => !carried.has(f.key) && (f.op !== "skip" || f.right >= 2));
    if (stretch.length) candidates = stretch;
    else candidates = [...candidates].sort((a,b)=>Math.max(b.left,b.right,b.answer)-Math.max(a.left,a.right,a.answer)).slice(0,Math.max(1,Math.ceil(candidates.length / 4)));
  }
  if (!candidates.length) return undefined;
  const seed = [...child].reduce((value, char) => (value * 31 + char.charCodeAt(0)) | 0, 0);
  return candidates[mix(seed + progress.level * 241 + progress.round * 179 + step * 17) % candidates.length]?.key;
}

function planRound(child: ChildId, progress: PopProgress, day: string) {
  const eligible = Object.entries(progress.recall).filter(([key]) => child === "hannah" ? !!gradeSixProblem(key) : catalog().has(key));
  const due = eligible.filter(([, memory]) =>
    missed(memory) || elapsedDays(memory.lastCorrectDay, day) >= ([1, 1, 3, 7][memory.days] ?? 1)
  );
  const missedCount = due.filter(([, memory]) => missed(memory)).length;
  const oldestFirst = ([a, am]: [string, FactRecall], [b, bm]: [string, FactRecall]) =>
    (am.lastOfferedRound ?? -1) - (bm.lastOfferedRound ?? -1) || am.days - bm.days ||
    (am.lastCorrectDay ?? "").localeCompare(bm.lastCorrectDay ?? "") || a.localeCompare(b);
  const review = due.sort((a, b) => Number(missed(b[1])) - Number(missed(a[1])) || oldestFirst(a, b))
    .slice(0, missedCount >= 3 ? 4 : 3).map(([key]) => key);
  // On lighter review days, revisit one older familiar fact without letting it take over the round.
  if (review.length < 2) {
    const extra = eligible.filter(([key, memory]) =>
      !review.includes(key) && (memory.lastOfferedRound ?? -1) < progress.round - 1
    ).sort(oldestFirst)[0];
    if (extra) review.push(extra[0]);
  }
  const current: string[] = [];
  for (let step = 0; step < ROUND_SIZE; step++) {
    const reviewSlot = review.find((_, i) => i * 2 + 1 === step);
    const key = reviewSlot ?? nextPracticeKey(child, progress, step, [...review, ...current], (progress.support ?? 0) > step);
    if (key) current.push(key);
  }
  return { plan: current.slice(0, ROUND_SIZE), reviewKeys: review };
}

export function planPopRound(child: ChildId, progress: PopProgress, day: string) {
  return planRound(child, progress, day).plan;
}

export function popPoints(firstTry: boolean, elapsedMs?: number) {
  if (!firstTry) return 25;
  const speed = typeof elapsedMs === "number" && Number.isFinite(elapsedMs) && elapsedMs >= 0
    ? elapsedMs <= 2000 ? 50 : elapsedMs <= 4000 ? 35 : elapsedMs <= 7000 ? 20 : elapsedMs <= 10_000 ? 10 : 0
    : 0;
  return 100 + speed;
}

export type PopDifficulty = "easier" | "harder";
export type PopDifficultyInput = { child: ChildId; revision: number; questionId: string; direction: PopDifficulty };
export type PopDifficultyResult = { progress: PopProgress; outcome: "changed" | "unchanged" | "stale" };

function existingRound(child: ChildId, state: PopProgress) {
  return Array.from({length: ROUND_SIZE}, (_, step) => {
    const planned = state.plan?.[step];
    return planned && (child !== "hannah" || gradeSixProblem(planned))
      ? planned : popQuestion(child, { level: state.level, round: state.round, step }).key;
  });
}

/** A preference, not a miss, and not a manual promotion. */
export function changePopDifficulty(state: PopProgress, input: PopDifficultyInput): PopDifficultyResult {
  const original = popQuestion(input.child, state);
  if (input.revision !== state.revision || input.questionId !== original.id)
    return { progress: state, outcome: "stale" };
  if (state.adjustment) return { progress: state, outcome: "unchanged" };
  const plan = existingRound(input.child, state);
  const reviewKeys = state.reviewKeys ?? [];
  const replacement = nextPracticeKey(input.child, state, state.step, plan, input.direction === "easier", input.direction);
  if (!replacement || replacement === original.key) return { progress: state, outcome: "unchanged" };
  plan[state.step] = replacement;
  let deferred = state.deferredReviewThisRound ?? 0;
  if (original.isReview) {
    const slot = plan.findIndex((key, index) => index > state.step && !reviewKeys.includes(key));
    if (slot !== -1) plan[slot] = original.key;
    else deferred++;
  }
  return {
    outcome: "changed",
    progress: {
      ...state, plan, revision: state.revision + 1, adjustment: input.direction,
      support: input.direction === "easier" ? Math.max(state.support ?? 0, 2) : 0,
      deferredReviewThisRound: deferred,
    },
  };
}

export type PopInput = { child: ChildId; revision: number; questionId: string; answer: number | null; elapsedMs?: number };
export type PopFeedback = "correct" | "retry" | "timeout" | "stale";
export type PopResult = { progress: PopProgress; feedback: PopFeedback; points?: number };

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
      [question.key]: {
        ...prior,
        days: Math.min(1, prior?.days ?? 0),
        lastMissedDay: day, lastOfferedRound: state.round,
        misses: Math.min(99, (prior?.misses ?? 0) + 1),
      },
    };
  }
  if (input.answer !== null && !right)
    return { progress: { ...next, assisted: true }, feedback: "retry" };
  next.step++;
  delete next.adjustment;
  next.assisted = false;
  const slower = input.elapsedMs !== undefined && input.elapsedMs >= SLOW_ANSWER_MS;
  next.support = !right || state.assisted || slower ? 3 : Math.max(0, (state.support ?? 0) - 1);
  const firstTry = right && !state.assisted;
  next.fastStreak = firstTry && input.elapsedMs !== undefined && input.elapsedMs <= 4_000
    ? Math.min(8, (state.fastStreak ?? 0) + 1) : 0;
  const points = right ? popPoints(firstTry, input.elapsedMs) : 0;
  const stats = { ...popStats(state) };
  stats.points += points;
  stats.roundPoints += points;
  stats.questions++;
  if (question.isReview) {
    stats.reviewQuestions++;
    stats.reviewSeenThisRound++;
    if (firstTry) {
      stats.reviewCorrect++;
      stats.reviewCorrectThisRound++;
    }
  }
  stats.streak = firstTry ? stats.streak + 1 : 0;
  stats.bestStreak = Math.max(stats.bestStreak, stats.streak);
  if (firstTry) {
    stats.firstTry++;
    if (!question.isReview && !(state.support ?? 0)) stats.normalCorrectThisRound = (stats.normalCorrectThisRound ?? 0) + 1;
    const elapsed = input.elapsedMs;
    if (elapsed !== undefined && Number.isFinite(elapsed) && elapsed > 0 && (stats.fastestMs === undefined || elapsed < stats.fastestMs)) stats.fastestMs = elapsed;
  }
  next.stats = stats;
  if (right) next.totalCorrect++;
  if (firstTry) {
    next.score++;
    const previous = state.recall[question.key];
    next.recall = {
      ...state.recall,
      [question.key]: {
        days: Math.min(3, (previous?.days ?? 0) + Number(previous?.lastCorrectDay !== day)),
        lastCorrectDay: day, lastOfferedRound: state.round,
        ...(previous?.misses ? { misses: previous.misses } : {}),
      },
    };
  }
  if (next.step === ROUND_SIZE) {
    const necessaryReview = Math.ceil((stats.reviewSeenThisRound + (state.deferredReviewThisRound ?? 0)) * 2 / 3);
    const solidRound = next.score >= ADVANCE_SCORE && stats.reviewCorrectThisRound >= necessaryReview && (stats.normalCorrectThisRound ?? 0) >= 4;
    const practiceDays = [...new Set([...(state.qualifyingDays ?? []), ...(solidRound ? [day] : [])])].slice(-LEVEL_UP_DAYS);
    const levelUp = solidRound && practiceDays.length >= LEVEL_UP_DAYS && next.level < LEVELS.length;
    next.qualifyingDays = levelUp ? [] : practiceDays;
    next.lastRound = {
      score: next.score, levelUp, points: stats.roundPoints, practiceDays: practiceDays.length,
      ...(stats.reviewSeenThisRound > 0 ? { review: { correct: stats.reviewCorrectThisRound, total: stats.reviewSeenThisRound } } : {}),
    };
    stats.bestRound = Math.max(stats.bestRound, stats.roundPoints);
    stats.roundPoints = 0;
    stats.reviewSeenThisRound = 0;
    stats.reviewCorrectThisRound = 0;
    stats.normalCorrectThisRound = 0;
    delete next.deferredReviewThisRound;
    next.level += levelUp ? 1 : 0;
    next.step = 0;
    next.round++;
    next.score = 0;
    Object.assign(next, planRound(input.child, next, day));
  } else {
    const existing = existingRound(input.child, state);
    const scheduled = existing[next.step];
    if (!scheduled || !state.reviewKeys?.includes(scheduled)) {
      const replace = nextPracticeKey(input.child, next, next.step, existing.filter((_, index) => index !== next.step), next.support > 0);
      if (replace) {
        next.plan = [...existing];
        next.plan[next.step] = replace;
      }
    }
  }
  return { progress: next, feedback: right ? "correct" : "timeout", points };
}

export function mathDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Boise", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}


export type PopQuestInput = { child: ChildId; id: string; activeMs: number; startQuestions: number };
export type PopQuestResult =
  | { progress: PopProgress; outcome: "won"; number: number }
  | { progress: PopProgress; outcome: "unfinished" | "busy" };

/** Quest completion changes the trail, never the player's math level or score. */
export function awardPopQuest(progress: PopProgress, quest: PopQuestInput, day: string): PopQuestResult {
  const prior = progress.world;
  const duplicate = prior?.recent.find((entry) => entry.id === quest.id);
  if (duplicate) return { progress, outcome: "won", number: duplicate.number };
  if (quest.activeMs < QUEST_DURATION_MS || popStats(progress).questions <= quest.startQuestions)
    return { progress, outcome: "unfinished" };
  const number = (prior?.day === day ? prior.today : 0) + 1;
  return {
    outcome: "won", number,
    progress: {
      ...progress,
      revision: progress.revision + 1,
      world: {
        lifetime: (prior?.lifetime ?? 0) + 1, day, today: number,
        recent: [...(prior?.recent ?? []).slice(-59), { id: quest.id, day, number }],
      },
    },
  };
}
