"use client";

import { useLayoutEffect, useState } from "react";
import { usePathname } from "next/navigation";

import { startOfWeekMonday, toIsoDate } from "@/lib/dates";

export type SeatingWeekOffset = -1 | 0 | 1;

/** A seat preview belongs only to the current visit, never a stored preference. */
export function useSeatingWeek(date: Date) {
  const pathname = usePathname();
  const week = toIsoDate(startOfWeekMonday(date));
  const [offset, setOffset] = useState<SeatingWeekOffset>(0);

  useLayoutEffect(() => {
    const reset = () => setOffset(0);

    // Also runs on route changes and React Activity reactivation, during which
    // Next may preserve this page's state instead of remounting it.
    // Reset before paint so an old preview isn't briefly shown on return.
    reset();
    document.addEventListener("visibilitychange", reset);
    window.addEventListener("pagehide", reset);
    window.addEventListener("pageshow", reset);
    window.addEventListener("focus", reset);

    return () => {
      document.removeEventListener("visibilitychange", reset);
      window.removeEventListener("pagehide", reset);
      window.removeEventListener("pageshow", reset);
      window.removeEventListener("focus", reset);
    };
  }, [pathname, week]);

  return { offset, setOffset };
}
