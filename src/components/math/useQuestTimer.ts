"use client";

import { useEffect, useRef, useState } from "react";
import { QUEST_DURATION_MS } from "@/lib/math/model";

export type ActiveQuest = { id: string; startQuestions: number; number: number };

export function useQuestTimer(quest: ActiveQuest | null, paused: boolean) {
  const active = useRef({ id: "", elapsed: 0 });
  const [shown, setShown] = useState({ id: "", remaining: QUEST_DURATION_MS });
  const id = quest?.id ?? "";
  useEffect(() => {
    if (!id || paused) return;
    if (active.current.id !== id) active.current = { id, elapsed: 0 };
    let anchor: number | null = document.hidden ? null : performance.now();
    const accumulate = () => {
      const now = performance.now();
      if (anchor !== null) active.current.elapsed = Math.min(QUEST_DURATION_MS, active.current.elapsed + now - anchor);
      anchor = document.hidden ? null : now;
    };
    const tick = () => {
      accumulate();
      const remaining = Math.max(0, QUEST_DURATION_MS - Math.floor(active.current.elapsed));
      setShown((previous) => previous.id === id && Math.ceil(previous.remaining / 1_000) === Math.ceil(remaining / 1_000)
        ? previous : { id, remaining });
    };
    const timer = window.setInterval(tick, 165);
    document.addEventListener("visibilitychange", tick);
    return () => {
      accumulate();
      document.removeEventListener("visibilitychange", tick);
      window.clearInterval(timer);
    };
  }, [id, paused]);
  return shown.id === id ? shown.remaining : QUEST_DURATION_MS;
}
