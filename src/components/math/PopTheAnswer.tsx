"use client";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import type { ChildId, FamilyMember } from "@/config/family";
import { LEVELS, ROUND_SIZE, popQuestion, type PopInput, type PopProgress, type PopResult } from "@/lib/math/model";
import styles from "./pop.module.css";

type Profile = FamilyMember & { id: ChildId };
type Props = {
  childrenProfiles: Profile[];
  initialProgress: Record<ChildId, PopProgress>;
  saveAnswer: (input: PopInput) => Promise<PopResult>;
};
const QUICK_SECONDS = 12;
const LOBBY_BUBBLES = ["lavender", "mint", "rose", "amber", "teal", "violet", "pink", "sky"];

export function PopTheAnswer({ childrenProfiles, initialProgress, saveAnswer }: Props) {
  const [all, setAll] = useState(initialProgress);
  const [child, setChild] = useState<ChildId | null>(null);
  const [quick, setQuick] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [popped, setPopped] = useState<number | null>(null);
  const [roundOver, setRoundOver] = useState(false);
  const [clock, setClock] = useState({ key: "", seconds: QUICK_SECONDS });
  const [saveError, setSaveError] = useState(false);
  const working = useRef(false);
  const title = useRef<HTMLHeadingElement>(null);
  const lead = useRef<HTMLHeadingElement>(null);
  const member = childrenProfiles.find((candidate) => candidate.id === child);
  const progress = child ? all[child] : null;
  const question = child && progress ? popQuestion(child, progress) : null;
  const timerKey = child && question ? child + ":" + question.id : "";
  const seconds = clock.key === timerKey ? clock.seconds : QUICK_SECONDS;
  const remaining = useRef({ key: "", seconds: QUICK_SECONDS });

  function choose(next: ChildId | null) {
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
    working.current = true;
    setBusy(true);
    setSaveError(false);
    try {
      const result = await saveAnswer({ child, revision: progress.revision, questionId: question.id, answer: value });
      if (result.feedback === "correct") {
        setPopped(value);
        setFeedback(progress.assisted ? "You got it!" : "Pop! You got it.");
        await new Promise((resolve) => window.setTimeout(resolve, 250));
      } else if (result.feedback === "retry") {
        const hint = question.op === "+" ? "Start with the bigger number and count up."
          : question.op === "−" ? "Start with the first number and count back."
          : question.op === "×" ? `Think of ${question.left} groups of ${question.right}.`
          : `What times ${question.right} makes ${question.left}?`;
        setFeedback(`Try another bubble! ${hint}`);
      } else if (result.feedback === "timeout") {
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
    <main className={styles.page} data-picker={!member}>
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
          <div className={styles.player}>
            <div><strong>{member.name} · Level {progress.level}</strong><br /><small>{LEVELS[progress.level - 1]}</small></div>
            <span className={styles.badge}>{progress.step + 1} / {ROUND_SIZE}</span>
          </div>
          <div className={styles.progress} aria-label={`${progress.step} questions completed in this round`}>
            {Array.from({ length: ROUND_SIZE }, (_, i) => <i key={i} data-filled={i < progress.step} />)}
          </div>
          {roundOver && progress.lastRound ? (
            <div className={styles.celebrate}>
              <div aria-hidden="true" className={styles.star}>✦</div>
              <h2>{progress.lastRound.levelUp ? "Level up!" : "Round complete!"}</h2>
              <p>{progress.lastRound.score} of {ROUND_SIZE} on the first try. Your progress is saved.</p>
              <p>{Object.values(progress.recall).filter((fact) => fact.days >= 3).length} facts remembered across three days.</p>
              <button type="button" className={styles.primary} onClick={() => { setRoundOver(false); setFeedback(""); requestAnimationFrame(() => lead.current?.focus()); }}>Play another round</button>
            </div>
          ) : (
            <>
              <div className={styles.prompt}>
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
              <div className={styles.answers} role="group" aria-label="Answer bubbles">
                {question.choices.map((choice, index) => (
                  <button type="button" key={`${question.id}:${choice}`} data-color={index} data-popped={popped === choice} className={styles.bubble} disabled={busy} onClick={() => void answer(choice)} aria-label={String(choice)}>{choice}</button>
                ))}
              </div>
              <p className={styles.feedback} role="status">{feedback || (quick ? "Pop it before time runs out!" : "No timer. Take your time.")}</p>
            </>
          )}
        </section>
      )}
    </main>
  );
}
