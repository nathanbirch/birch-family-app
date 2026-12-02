"use client";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import type { ChildId, FamilyMember } from "@/config/family";
import { LEVELS, ROUND_SIZE, popQuestion, type PopInput, type PopProgress, type PopResult } from "@/lib/math/model";
import styles from "./pop.module.css";
import { useArcadeAudio } from "./arcadeAudio";

type Profile = FamilyMember & { id: ChildId };
type Props = {
  childrenProfiles: Profile[];
  initialProgress: Record<ChildId, PopProgress>;
  saveAnswer: (input: PopInput) => Promise<PopResult>;
};
const QUICK_SECONDS = 12;
const SPARKS = [0, 1, 2, 3, 4, 5, 6, 7];
const LOBBY_BUBBLES = ["lavender", "mint", "rose", "amber", "teal", "violet", "pink", "sky"];

export function PopTheAnswer({ childrenProfiles, initialProgress, saveAnswer }: Props) {
  const [all, setAll] = useState(initialProgress);
  const [child, setChild] = useState<ChildId | null>(null);
  const [quick, setQuick] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [popped, setPopped] = useState<number | null>(null);
  const [misses, setMisses] = useState<{ questionId: string; choices: number[] }>({ questionId: "", choices: [] });
  const sound = useArcadeAudio(child !== null);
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
  const timerKey = child && question ? child + ":" + question.id : "";
  const seconds = clock.key === timerKey ? clock.seconds : QUICK_SECONDS;
  const remaining = useRef({ key: "", seconds: QUICK_SECONDS });

  function choose(next: ChildId | null) {
    if (!next) sound.leave();
    else if (sound.effects || sound.music) sound.activate();
    setMisses({ questionId: "", choices: [] });
    setChild(next);
    setFeedback("");
    setQuick(false);
    remaining.current = { key: "", seconds: QUICK_SECONDS };
    setClock(remaining.current);
    setPopped(null);
    setSaveError(false);
    setRoundOver(false);
    requestAnimationFrame(() => (next ? lead.current : title.current)?.focus());
  }

  async function answer(value: number | null) {
    if (!child || !question || !progress || working.current || roundOver) return;
    if (value !== null && rejected.includes(value)) return;
    if (value !== null && (sound.effects || sound.music)) sound.activate();
    working.current = true;
    setBusy(true);
    setSaveError(false);
    try {
      const result = await saveAnswer({ child, revision: progress.revision, questionId: question.id, answer: value });
      if (result.feedback === "correct") {
        setPopped(value);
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
        const hint = question.op === "+" ? "Start with the bigger number and count up."
          : question.op === "−" ? "Start with the first number and count back."
          : question.op === "×" ? `Think of ${question.left} groups of ${question.right}.`
          : `What times ${question.right} makes ${question.left}?`;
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
    <main className={styles.page} data-picker={!member} data-play={!!member}>
      {!member && <div className={styles.arcadeBackdrop} aria-hidden="true">
        {LOBBY_BUBBLES.map((tint) => <i key={tint} data-tint={tint} />)}
      </div>}
      <header className={styles.hero}>
        <div className={styles.eyebrow}><span>✦</span> BIRCHFAM ARCADE</div>
        <h1 ref={title} tabIndex={-1}>Pop the Answer</h1>
        <p>{member ? "Solve the fact. Pop the right bubble." : "Pick your avatar to play."}</p>
        {member && <div aria-hidden="true" className={styles.heroBubbles}><i /><i /><i /></div>}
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
      ) : (
        <section className={styles.game} aria-label={`${member.name}’s game`}>
          <div className={styles.player}>
            <button type="button" disabled={busy} className={styles.back} onClick={() => choose(null)}>‹ Pick a player</button>
            <label className={styles.quick}><input type="checkbox" checked={quick} onChange={(event) => setQuick(event.target.checked)} disabled={busy || roundOver} /> Quick Pop</label>
          </div>
          <div className={styles.audio} aria-label="Arcade audio" role="group">
            <button type="button" aria-pressed={sound.music} onClick={() => sound.toggle("music")}><MusicIcon /> Music</button>
            <button type="button" aria-pressed={sound.effects} onClick={() => sound.toggle("effects")}><SpeakerIcon /> Sounds</button>
          </div>
          <div className={styles.player}>
            <div><strong>{member.name} · Level {progress.level}</strong><br /><small>{LEVELS[progress.level - 1]}</small></div>
            <span className={styles.badge}>{roundOver ? ROUND_SIZE : progress.step + 1} / {ROUND_SIZE}</span>
          </div>
          <div className={styles.progress} aria-label={`${roundOver ? ROUND_SIZE : progress.step} questions completed in this round`}>
            {Array.from({ length: ROUND_SIZE }, (_, i) => <i key={i} data-filled={roundOver || i < progress.step} />)}
          </div>
          {roundOver && progress.lastRound ? (
            <div className={styles.celebrate}>
              <div aria-hidden="true" className={styles.star}>✦<SparkleBurst /></div>
              <h2>{progress.lastRound.levelUp ? "Level up!" : "Round complete!"}</h2>
              <p>{progress.lastRound.score} of {ROUND_SIZE} on the first try. Your progress is saved.</p>
              <p>{Object.values(progress.recall).filter((fact) => fact.days >= 3).length} facts remembered across three days.</p>
              <button type="button" className={styles.primary} onClick={() => { setRoundOver(false); setFeedback(""); requestAnimationFrame(() => lead.current?.focus()); }}>Play another round</button>
            </div>
          ) : (
            <>
              <div className={styles.prompt} data-coach={rejected.length > 0}>
                <span aria-hidden="true" className={styles.promptShine}>✦</span>
                <h2 tabIndex={-1} ref={lead}>{question.left} {question.op} {question.right} = ?</h2>
                {progress.level === 1 && question.op === "+" && (
                  <div className={styles.dots} aria-hidden="true">
                    <span>{Array.from({ length: question.left }, (_, i) => <i key={i} />)}</span>
                    <b>+</b>
                    <span>{Array.from({ length: question.right }, (_, i) => <i key={i} />)}</span>
                  </div>
                )}
              </div>
              {quick && <div className={styles.clock} aria-label="Time remaining">{seconds}s</div>}
              <div className={styles.answers} role="group" aria-label="Answer bubbles" data-coach={rejected.length > 0}>
                {question.choices.map((choice, index) => {
                  const dimmed = rejected.includes(choice);
                  return <button type="button" key={`${question.id}:${choice}`} data-color={index} data-popped={popped === choice} data-missed={dimmed} className={styles.bubble} disabled={busy || dimmed} onClick={() => void answer(choice)} aria-label={String(choice)}>
                    <span className={styles.bubbleFace}><span>{choice}</span></span>
                    {dimmed && <span aria-hidden="true" className={styles.missTag}>×</span>}
                    {popped === choice && <SparkleBurst />}
                  </button>;
                })}
              </div>
              <p className={styles.feedback} role="status">{feedback || (quick ? "Pop it before time runs out!" : "No timer. Take your time.")}</p>
            </>
          )}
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
