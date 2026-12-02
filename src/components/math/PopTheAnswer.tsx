"use client";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import type { ChildId, FamilyMember } from "@/config/family";
import { LEVELS, LEVEL_UP_DAYS, QUEST_DURATION_MS, ROUND_SIZE, mathDate, popQuestion, popStats, type PopDifficulty, type PopDifficultyInput, type PopDifficultyResult, type PopQuestInput, type PopQuestResult, type PopStats, type PopInput, type PopProgress, type PopResult } from "@/lib/math/model";
import styles from "./pop.module.css";
import { useArcadeAudio } from "./arcadeAudio";
import { useQuestTimer, type ActiveQuest } from "./useQuestTimer";
import { MathWorldTrail, worldForQuests } from "./MathWorldTrail";

type Profile = FamilyMember & { id: ChildId };
type Props = {
  childrenProfiles: Profile[];
  initialProgress: Record<ChildId, PopProgress>;
  saveAnswer: (input: PopInput) => Promise<PopResult>;
  finishChallenge?: (input: PopQuestInput) => Promise<PopQuestResult>;
  adjustDifficulty?: (input: PopDifficultyInput) => Promise<PopDifficultyResult>;
  initialDay?: string;
};
const QUICK_SECONDS = 12;
const SPARKS = [0, 1, 2, 3, 4, 5, 6, 7];
const LOBBY_BUBBLES = ["lavender", "mint", "rose", "amber", "teal", "violet", "pink", "sky"];

export function PopTheAnswer({ childrenProfiles, initialProgress, saveAnswer, finishChallenge, adjustDifficulty, initialDay = "" }: Props) {
  const [all, setAll] = useState(initialProgress);
  const [child, setChild] = useState<ChildId | null>(null);
  const [view, setView] = useState<"menu" | "world" | "play">("menu");
  const [quick, setQuick] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [adjustmentNotice, setAdjustmentNotice] = useState("");
  const [popped, setPopped] = useState<number | null>(null);
  const [earned, setEarned] = useState(0);
  const [quest, setQuest] = useState<ActiveQuest | null>(null);
  const [questWon, setQuestWon] = useState<number | null>(null);
  const [questError, setQuestError] = useState("");
  const [today, setToday] = useState(initialDay);
  const [misses, setMisses] = useState<{ questionId: string; choices: number[] }>({ questionId: "", choices: [] });
  const sound = useArcadeAudio(child !== null && view === "play");
  const [roundOver, setRoundOver] = useState(false);
  const [clock, setClock] = useState({ key: "", seconds: QUICK_SECONDS });
  const [saveError, setSaveError] = useState(false);
  const working = useRef(false);
  const title = useRef<HTMLHeadingElement>(null);
  const lead = useRef<HTMLHeadingElement>(null);
  const member = childrenProfiles.find((candidate) => candidate.id === child);
  const progress = child ? all[child] : null;
  const question = child && progress ? popQuestion(child, progress) : null;
  const rejected = misses.questionId === question?.id ? misses.choices : [];
  const timerKey = child && question && view === "play" ? child + ":" + question.id : "";
  const seconds = clock.key === timerKey ? clock.seconds : QUICK_SECONDS;
  const remaining = useRef({ key: "", seconds: QUICK_SECONDS });
  const visibleClock = useRef({ key: "", elapsed: 0, since: null as number | null });
  const stats = progress ? popStats(progress) : null;
  const remainingQuest = useQuestTimer(quest, roundOver || busy);
  const world = progress?.world;
  const todayQuests = world?.day === today ? world.today : 0;
  const currentWorld = worldForQuests(world?.lifetime ?? 0);
  const readyToCollect = !!quest && remainingQuest <= 0 && (stats?.questions ?? 0) > quest.startQuestions;

  useEffect(() => {
    if (!timerKey || roundOver) return;
    const clock = { key: timerKey, elapsed: 0, since: document.hidden ? null : performance.now() };
    visibleClock.current = clock;
    const sync = () => {
      const now = performance.now();
      if (clock.since !== null) clock.elapsed += now - clock.since;
      clock.since = document.hidden ? null : now;
    };
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [timerKey, roundOver]);

  function answerTime(at: number) {
    const clock = visibleClock.current;
    if (clock.key !== timerKey) return undefined;
    return Math.round(Math.min(300_000, Math.max(0, clock.elapsed + (clock.since === null ? 0 : at - clock.since))));
  }

  function choose(next: ChildId | null) {
    sound.leave();
    setView("menu");
    setMisses({ questionId: "", choices: [] });
    setQuest(null);
    setQuestWon(null);
    setQuestError("");
    if (next) setToday(mathDate());
    setChild(next);
    setFeedback("");
    setAdjustmentNotice("");
    setQuick(false);
    remaining.current = { key: "", seconds: QUICK_SECONDS };
    setClock(remaining.current);
    setPopped(null);
    setEarned(0);
    setSaveError(false);
    setRoundOver(false);
    requestAnimationFrame(() => (next ? lead.current : title.current)?.focus());
  }

  function goToGame(challenge = false) {
    if (sound.effects || sound.music) sound.activate();
    setView("play");
    if (challenge) startChallenge();
    else requestAnimationFrame(() => lead.current?.focus());
  }

  function startWorldChallenge() {
    goToGame(true);
  }

  function goToWorld() {
    sound.leave();
    setView("world");
    requestAnimationFrame(() => lead.current?.focus());
  }

  function backToMenu() {
    choose(child);
    requestAnimationFrame(() => lead.current?.focus());
  }

  function startChallenge() {
    if (!child || !stats || working.current) return;
    const now = mathDate();
    setToday(now);
    setQuest({ id: crypto.randomUUID(), startQuestions: stats.questions, number: (world?.day === now ? world.today : 0) + 1 });
    setQuestWon(null);
    setQuestError("");
    setRoundOver(false);
    setQuick(false);
    setFeedback("");
    requestAnimationFrame(() => lead.current?.focus());
  }

  async function collectChallenge() {
    if (!child || !quest || !finishChallenge || !readyToCollect || working.current) return;
    working.current = true;
    setBusy(true);
    setQuestError("");
    try {
      const result = await finishChallenge({ child, id: quest.id, startQuestions: quest.startQuestions, activeMs: QUEST_DURATION_MS });
      setAll((all) => ({ ...all, [child]: result.progress }));
      if (result.outcome === "won") {
        sound.cue("round");
        setQuest(null);
        setQuestWon(result.number);
        setToday(result.progress.world?.day ?? mathDate());
        setRoundOver(false);
        requestAnimationFrame(() => lead.current?.focus());
      } else {
        setQuestError(result.outcome === "unfinished" ? "Pop one more answer to finish." : "Couldn’t save your star. Try again.");
      }
    } catch {
      setQuestError("Couldn’t save your star. Try again.");
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  async function adjust(direction: PopDifficulty) {
    if (!child || !question || !progress || !adjustDifficulty || working.current || progress.adjustment) return;
    working.current = true;
    setBusy(true);
    setSaveError(false);
    setAdjustmentNotice("");
    try {
      const result = await adjustDifficulty({ child, questionId: question.id, revision: progress.revision, direction });
      setAll((all) => ({ ...all, [child]: result.progress }));
      if (result.outcome === "changed") {
        setFeedback("");
        setAdjustmentNotice(direction === "easier" ? "Gentler question selected." : "Stretch question selected.");
        requestAnimationFrame(() => lead.current?.focus());
      } else if (result.outcome === "stale") {
        setFeedback("Another device moved ahead. You’re caught up.");
      } else {
        setAdjustmentNotice("This question is already adjusted.");
      }
    } catch {
      setSaveError(true);
      setFeedback("Couldn’t switch the question. Try again.");
    } finally {
      setBusy(false);
      working.current = false;
    }
  }

  async function answer(value: number | null, tappedAt?: number) {
    if (!child || !question || !progress || working.current || roundOver || questWon !== null) return;
    if (value !== null && rejected.includes(value)) return;
    if (value !== null && (sound.effects || sound.music)) sound.activate();
    setAdjustmentNotice("");
    const elapsedMs = value === null || tappedAt === undefined ? undefined : answerTime(tappedAt);
    working.current = true;
    setBusy(true);
    setSaveError(false);
    try {
      const result = await saveAnswer({ child, revision: progress.revision, questionId: question.id, answer: value, ...(elapsedMs === undefined ? {} : { elapsedMs }) });
      if (result.feedback === "correct") {
        setPopped(value);
        setEarned(result.points ?? 0);
        sound.cue(result.progress.round > progress.round ? "round" : "pop");
        setFeedback(progress.assisted ? "You got it!" : "Pop! You got it.");
        await new Promise((resolve) => window.setTimeout(resolve, 450));
      } else if (result.feedback === "retry") {
        if (value !== null) {
          setMisses((old) => ({
            questionId: question.id,
            choices: [...(old.questionId === question.id ? old.choices : []), value],
          }));
          sound.cue("retry");
        }
        const hint = question.gradeHint ?? (question.op === "+" ? "Start with the bigger number and count up."
          : question.op === "−" ? "Start with the first number and count back."
          : question.op === "×" ? `Think of ${question.left} groups of ${question.right}.`
          : question.op === "skip" ? `Count up by ${question.right} each time.`
          : `What times ${question.right} makes ${question.left}?`);
        setFeedback(`Try another bubble! ${hint}`);
      } else if (result.feedback === "timeout") {
        if (result.progress.round > progress.round) sound.cue("round");
        setFeedback(`That one was ${question.answer}. Next bubble!`);
      } else {
        setFeedback("You had newer progress on another device. You’re caught up.");
      }
      setAll((all) => ({ ...all, [child]: result.progress }));
      if (result.progress.round > progress.round && result.feedback !== "stale") setRoundOver(true);
    } catch {
      setSaveError(true);
      setFeedback("Your answer didn’t save. Reconnect and tap it again.");
    } finally {
      setPopped(null);
      setEarned(0);
      setBusy(false);
      working.current = false;
    }
  }
  const latestAnswer = useRef(answer);
  useEffect(() => { latestAnswer.current = answer; });
  useEffect(() => {
    if (!quick || roundOver || !timerKey || busy || saveError) return;
    if (remaining.current.key !== timerKey) remaining.current = { key: timerKey, seconds: QUICK_SECONDS };
    const tick = window.setInterval(() => {
      if (document.hidden) return;
      remaining.current = { key: timerKey, seconds: Math.max(0, remaining.current.seconds - 1) };
      setClock(remaining.current);
      if (remaining.current.seconds === 0) { window.clearInterval(tick); void latestAnswer.current(null); }
    }, 1000);
    return () => window.clearInterval(tick);
  }, [timerKey, quick, busy, saveError, roundOver]);

  return (
    <main className={styles.page} data-picker={!member} data-play={!!member && view === "play"} data-hub={!!member && view !== "play"}>
      {(!member || view !== "play") && <div className={styles.arcadeBackdrop} aria-hidden="true">
        {LOBBY_BUBBLES.map((tint) => <i key={tint} data-tint={tint} />)}
      </div>}
      <header className={styles.hero}>
        <div className={styles.eyebrow}><span>✦</span> BIRCHFAM ARCADE</div>
        <h1 ref={title} tabIndex={-1}>{member && view !== "play" ? "Math Arcade" : "Pop the Answer"}</h1>
        <p>{!member ? "Pick your avatar to play." : view === "play" ? "Solve the fact. Pop the right bubble." : "Pick where you’d like to go."}</p>
        {member && view === "play" && <div aria-hidden="true" className={styles.heroBubbles}><i /><i /><i /></div>}
      </header>
      {!member || !progress || !question ? (
        <div className={styles.profiles} aria-label="Choose a player">
          {childrenProfiles.map((player) => (
            <button type="button" className={styles.profile} key={player.id} onClick={() => choose(player.id)}>
              <span className={styles.avatar}><Avatar member={player} showName={false} still /></span>
              <strong>{player.name}</strong>
              <small>Level {all[player.id].level}</small>
              {all[player.id].step > 0 && <small>Resume {all[player.id].step + 1}/{ROUND_SIZE}</small>}
            </button>
          ))}
        </div>
      ) : view === "menu" ? (
        <section className={styles.hub} aria-label={`${member.name}’s Math menu`}>
          <button type="button" className={styles.back} onClick={() => choose(null)}>‹ Pick a player</button>
          <div className={styles.hubPlayer}>
            <span className={styles.avatar}><Avatar member={member} showName={false} still /></span>
            <div><h2 tabIndex={-1} ref={lead}>{member.name}’s Arcade</h2><small>Level {progress.level} · {todayQuests} {todayQuests === 1 ? "quest" : "quests"} today</small></div>
          </div>
          <div className={styles.hubChoices}>
            <button className={styles.gameCard} type="button" onClick={() => goToGame()}>
              <span className={styles.cardArt} aria-hidden="true"><i /><i /><i /></span>
              <strong>Pop the Answer</strong>
              <small>{progress.step > 0 ? `Resume bubble ${progress.step + 1} of ${ROUND_SIZE}` : "Pick a bubble and solve a fact"}</small>
            </button>
            {finishChallenge && <button className={styles.worldCard} type="button" onClick={goToWorld}>
              <span className={styles.cardArt} aria-hidden="true">✦<i /><i /></span>
              <strong>Math World</strong>
              <small>Explore the trail · {currentWorld.name}</small>
            </button>}
          </div>
        </section>
      ) : view === "world" ? (
        <section className={styles.hub} aria-label={`${member.name}’s Math World`}>
          <button type="button" className={styles.back} onClick={backToMenu}>‹ Game menu</button>
          <h2 className={styles.worldHeading} ref={lead} tabIndex={-1}>Math World</h2>
          <p className={styles.worldIntro}>Earn trail stars with short practice challenges. Explore without starting a game.</p>
          <MathWorldTrail lifetime={world?.lifetime ?? 0} today={todayQuests} member={member} expanded onStartChallenge={startWorldChallenge} />
          <div className={styles.worldActions}>
            <button type="button" className={styles.primary} onClick={startWorldChallenge}>Start a 3-minute challenge</button>
            <button type="button" className={styles.ease} onClick={() => goToGame()}>Play without a timer</button>
          </div>
        </section>
      ) : (
        <section className={styles.game} data-world={finishChallenge ? currentWorld.theme : undefined} aria-label={`${member.name}’s game`}>
          <div className={styles.player}>
            <button type="button" disabled={busy} className={styles.back} onClick={backToMenu}>‹ Game menu</button>
            <label className={styles.quick}><input type="checkbox" checked={quick} onChange={(event) => setQuick(event.target.checked)} disabled={busy || roundOver || !!quest || questWon !== null} /> Quick Pop</label>
          </div>
          <div className={styles.audio} aria-label="Arcade audio" role="group">
            <button type="button" aria-pressed={sound.music} onClick={() => sound.toggle("music")}><MusicIcon /> Music</button>
            <button type="button" aria-pressed={sound.effects} onClick={() => sound.toggle("effects")}><SpeakerIcon /> Sounds</button>
          </div>
          {finishChallenge && questWon === null && <div className={styles.quest}>
            {quest ? <>
              <div className={styles.questLine}>
                <strong>✦ Challenge {quest.number}</strong>
                <span>{remainingQuest > 0 ? formatQuestTime(remainingQuest) : "Ready!"}</span>
              </div>
              <small>{Math.max(0, (stats?.questions ?? 0) - quest.startQuestions)} bubbles practiced</small>
              <progress aria-label="Challenge time practiced" value={QUEST_DURATION_MS - remainingQuest} max={QUEST_DURATION_MS} />
              {remainingQuest <= 0 && (readyToCollect ?
                <button type="button" className={styles.questButton} disabled={busy} onClick={() => void collectChallenge()}>Collect your star</button>
                : <small>Pop one answer to finish!</small>)}
              {questError && <p role="status">{questError}</p>}
            </> : <button type="button" className={styles.questButton} disabled={busy} onClick={startChallenge}>✦ Start a 3-minute challenge</button>}
          </div>}
          <div className={styles.player}>
            <div><strong>{member.name} · Level {progress.level}</strong><br /><small>{child === "hannah" ? "Sixth-grade math" : LEVELS[progress.level - 1]}</small></div>
            <span className={styles.badge}>{roundOver ? ROUND_SIZE : progress.step + 1} / {ROUND_SIZE}</span>
          </div>
          {!!progress.support && !roundOver && <div className={styles.supportNote}>Warm-up bubbles</div>}
          <div className={styles.progress} aria-label={`${roundOver ? ROUND_SIZE : progress.step} questions completed in this round`}>
            {Array.from({ length: ROUND_SIZE }, (_, i) => <i key={i} data-filled={roundOver || i < progress.step} />)}
          </div>
          {questWon !== null ? (
            <div className={styles.celebrate}>
              <div aria-hidden="true" className={styles.star}>✦<SparkleBurst /></div>
              <h2 ref={lead} tabIndex={-1}>Challenge {questWon} complete!</h2>
              <p>One more star on your Math World trail.</p>
              <button className={styles.primary} type="button" onClick={startChallenge}>Next challenge</button>
              <button className={styles.ease} type="button" onClick={() => { setQuestWon(null); requestAnimationFrame(() => lead.current?.focus()); }}>Back to free play</button>
            </div>
          ) : roundOver && progress.lastRound ? (
            <div className={styles.celebrate}>
              <div aria-hidden="true" className={styles.star}>✦<SparkleBurst /></div>
              <h2>{progress.lastRound.levelUp ? "Level up!" : "Round complete!"}</h2>
              {progress.lastRound.points !== undefined && <strong className={styles.roundScore}>{progress.lastRound.points.toLocaleString()} points</strong>}
              <p>{progress.lastRound.score} of {ROUND_SIZE} on the first try.</p>
              {!progress.lastRound.levelUp && progress.level < LEVELS.length && (progress.lastRound.practiceDays ?? 0) > 0 &&
                <p>{progress.lastRound.practiceDays} / {LEVEL_UP_DAYS} practice days toward the next level.</p>}
              {progress.lastRound.review && <p>Review: {progress.lastRound.review.correct} of {progress.lastRound.review.total} on the first try.</p>}
              <p>{Object.values(progress.recall).filter((fact) => fact.days >= 3).length} facts remembered across three days.</p>
              <button type="button" className={styles.primary} onClick={() => { setRoundOver(false); setFeedback(""); requestAnimationFrame(() => lead.current?.focus()); }}>Play another round</button>
            </div>
          ) : (
            <>
              <div className={styles.challengeRow} data-controls={!!adjustDifficulty}>
              {adjustDifficulty && <MuscleButton direction="easier" active={progress.adjustment === "easier"} unavailable={busy || !!progress.adjustment} onClick={() => void adjust("easier")} />}
              <div className={styles.prompt} data-coach={rejected.length > 0}>
                <span aria-hidden="true" className={styles.promptShine}>✦</span>
                {question.isReview && <span className={styles.reviewBadge}><span aria-hidden="true">↻</span> Review</span>}
                {question.sequence ? <h2 className={styles.sequence} tabIndex={-1} ref={lead} aria-label={`What comes after ${question.sequence.join(", ")}?`}>
                  {question.sequence.map((value) => <span key={value}>{value}</span>)}<span>?</span>
                </h2> : question.prompt ? <>
                  <span className={styles.topicLabel}>{question.topic}</span>
                  <h2 className={styles.storyPrompt} tabIndex={-1} ref={lead}>{question.prompt}</h2>
                </> : <h2 tabIndex={-1} ref={lead}>{question.left} {question.op} {question.right} = ?</h2>}
                {question.sequence && <p className={styles.countLabel}>What comes next?</p>}
                {progress.level === 1 && question.op === "+" && !question.prompt && (
                  <div className={styles.dots} aria-hidden="true">
                    <span>{Array.from({ length: question.left }, (_, i) => <i key={i} />)}</span>
                    <b>+</b>
                    <span>{Array.from({ length: question.right }, (_, i) => <i key={i} />)}</span>
                  </div>
                )}
              </div>
              {adjustDifficulty && <MuscleButton direction="harder" active={progress.adjustment === "harder"} unavailable={busy || !!progress.adjustment} onClick={() => void adjust("harder")} />}
              </div>
              {adjustmentNotice && <span className={styles.srOnly} role="status">{adjustmentNotice}</span>}
              {quick && <div className={styles.clock} aria-label="Time remaining">{seconds}s</div>}
              <div className={styles.answers} role="group" aria-label="Answer bubbles" data-coach={rejected.length > 0}>
                {question.choices.map((choice, index) => {
                  const dimmed = rejected.includes(choice);
                  return <button type="button" key={`${question.id}:${choice}`} data-color={index} data-popped={popped === choice} data-missed={dimmed} className={styles.bubble} disabled={busy || dimmed} onClick={() => void answer(choice, performance.now())} aria-label={String(choice)}>
                    <span className={styles.bubbleFace}><span>{choice}</span></span>
                    {dimmed && <span aria-hidden="true" className={styles.missTag}>×</span>}
                    {popped === choice && <><SparkleBurst />{earned > 0 && <span className={styles.pointBurst} aria-hidden="true">+{earned}</span>}</>}
                  </button>;
                })}
              </div>
              <p className={styles.feedback} role="status">{feedback || (quick ? "Pop it before time runs out!" : "No timer. Take your time.")}</p>
            </>
          )}
          {stats && <PersonalStats stats={stats} mastered={Object.values(progress.recall).filter((fact) => fact.days >= 3).length} />}
        </section>
      )}
    </main>
  );
}

function SparkleBurst() {
  return <span aria-hidden="true" className={styles.burst}>
    {SPARKS.map((spark) => <i key={spark} />)}
  </span>;
}

function MusicIcon() {
  return <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 18V5l11-2v13M9 8l11-2" /><ellipse cx="6.5" cy="18.3" rx="2.5" ry="1.8" /><ellipse cx="17.5" cy="16.3" rx="2.5" ry="1.8" />
  </svg>;
}

function SpeakerIcon() {
  return <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 9h4l5-4v14l-5-4H3zM16 9a4 4 0 010 6m2-9a8 8 0 010 12" />
  </svg>;
}


function PersonalStats({ stats, mastered }: { stats: PopStats; mastered: number }) {
  const rows = [
    ["Points", stats.points.toLocaleString()],
    ["First try", stats.questions ? `${Math.round(stats.firstTry * 100 / stats.questions)}%` : "—"],
    ["Best streak", stats.bestStreak],
    ["Best round", stats.bestRound.toLocaleString()],
    ["Facts remembered", mastered],
    ["Review on first try", stats.reviewQuestions ? `${stats.reviewCorrect}/${stats.reviewQuestions}` : "—"],
  ];
  return <details className={styles.stats}>
    <summary><span><span aria-hidden="true">✦</span> My stats</span><strong>{stats.points.toLocaleString()} pts</strong></summary>
    <dl>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  </details>;
}

function formatQuestTime(ms: number) {
  const seconds = Math.ceil(ms / 1_000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}


function MuscleButton({ direction, active, unavailable, onClick }: {
  direction: PopDifficulty; active: boolean; unavailable: boolean; onClick: () => void;
}) {
  const label = direction === "easier" ? "Easier question" : "Harder question";
  return <button
    type="button" className={styles.muscle} data-strength={direction}
    aria-label={label} aria-pressed={active} disabled={unavailable} onClick={onClick}>
    <svg viewBox="0 0 36 36" aria-hidden="true" className={styles.muscleIcon}>
      <path d="M8.6 24.2c-2.7-3-3.9-7.3-2.4-11.6l1.9-5.1c.4-1.2 1.4-1.8 2.6-1.9l4.3-.3c1.6-.1 2.5 1.2 2.2 2.5l-.7 2.2c-.2.7-.8 1.2-1.5 1.4l-2.4.5-.9 5.3 1.7 2.9c1.4-3.5 4-5.2 7.4-5.1 4.9.1 8.3 3.6 8.7 8.2.4 4.8-3.9 7.8-9.5 8.2-5.5.4-10.6-2.5-11.4-7.2Z" fill="currentColor" />
      <path d="M15 23.3c1.2-2.7 3.3-4.1 5.9-4.1 2.6 0 4.6 1.4 5.4 3.7M9.7 9l-.8 2.5" fill="none" stroke="white" strokeWidth="1.9" strokeOpacity=".75" strokeLinecap="round" />
      {direction === "harder" && <path d="m27 6 1.7 2.9L32 10l-3.3 1.1L27 14l-1.5-2.9L22 10l3.5-1.1L27 6Z" fill="#fff4b3" />}
    </svg>
  </button>;
}
