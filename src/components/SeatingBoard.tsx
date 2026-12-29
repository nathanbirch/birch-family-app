"use client";

import { useMemo, useRef } from "react";

import type { PetRotationConfig } from "@/config/pets";
import { useCurrentDate } from "@/hooks/useCurrentDate";
import { useSeatingWeek } from "@/hooks/useSeatingWeek";
import { useImagesReady } from "@/hooks/useImagesReady";
import { useParentSwap } from "@/hooks/useParentSwap";
import { addDays, parseLocalDate, toIsoDate } from "@/lib/dates";
import { getFheStatus, type FheRewind } from "@/lib/fhe";
import { FamilyNightControls } from "./fhe/FamilyNightControls";
import { getRotationStatus } from "@/lib/rotation";

import { AppHeader } from "./AppHeader";
import { DinnerTable } from "./DinnerTable";
import { Pacifica } from "./Pacifica";
import { RandomPicker } from "./RandomPicker";
import { RotationStatus } from "./RotationStatus";
import { SeatingWeekSelector } from "./SeatingWeekSelector";
import { Sleepover } from "./Sleepover";
import { FamilyHomeEvening } from "./fhe/FamilyHomeEvening";
import { PetNights } from "./pets/PetNights";

/**
 * The one interactive island on the page.
 *
 * It exists as a client component for a single reason: the assignments depend
 * on the *device's* local date, and they must update at local midnight without
 * a reload. Everything it renders is a plain, pure component.
 */
export function SeatingBoard({
  initialDateIso,
  familyDateIso,
  petRotations,
  fheRewinds,
  parentUnlocked,
}: {
  initialDateIso: string;
  familyDateIso: string;
  /**
   * The nightly pet rotation, read from MongoDB by the page. Passed down
   * rather than fetched here: this component runs in the browser, and the
   * assignments still have to be derived from the *device's* date.
   */
  petRotations: readonly PetRotationConfig[];
  fheRewinds: FheRewind[] | null;
  parentUnlocked: boolean;
}) {
  const date = useCurrentDate(initialDateIso);
  const { swapped, swapping, toggle } = useParentSwap();
  const { offset, setOffset } = useSeatingWeek(date);
  const currentStatus = useMemo(
    () => getRotationStatus(date, undefined, { swapParents: swapped }),
    [date, swapped],
  );

  const status = useMemo(
    () =>
      offset === 0
        ? currentStatus
        : getRotationStatus(addDays(date, offset * 7), undefined, {
            swapParents: swapped,
          }),
    [currentStatus, date, offset, swapped],
  );
  const sceneWeek = toIsoDate(status.weekStart);

  // Keyed on the week so a rollover re-measures: the table, the car and the
  // sleepover floor all remount together with a fresh set of <img> elements —
  // they share this one Monday clock, so they wait on each other's photos and
  // walk in as one group.
  const scenes = useRef<HTMLDivElement>(null);
  const arriving = useImagesReady(scenes, { key: sceneWeek });

  /*
    Family Home Evening turns over on Sunday rather than Monday, so it gets its
    own status, its own container and its own readiness watch. Sharing the
    seating's would tie a Sunday rotation's walk-in to a Monday key, and one of
    the two changeovers would arrive without anybody moving.
  */
  // Date and rewinds come from the family clock on every shared refresh.
  const fhe = useMemo(() => getFheStatus(parseLocalDate(familyDateIso) ?? date, undefined, fheRewinds ?? []),
    [familyDateIso, date, fheRewinds]);
  const house = useRef<HTMLDivElement>(null);
  const houseArriving = useImagesReady(house, {
    key: toIsoDate(fhe.weekStart),
  });

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      <AppHeader
        date={date}
        status={currentStatus}
        parentsSwapped={swapped}
        onSwapParents={toggle}
      />

      {/*
        Grouped by clock, not by furniture: the table, the car and the
        sleepover floor all turn over on the same Monday, so they share one
        heading, one status card and one arrival watch. Family Home Evening
        and the pets are each on a clock of their own, so they get sections of
        their own below.
      */}
      <section
        aria-labelledby="seats-heading"
        className="flex flex-col gap-4 sm:gap-6"
      >
        <div className="flex items-baseline justify-between gap-3 px-1">
          <h2
            id="seats-heading"
            className="text-lg font-bold tracking-tight sm:text-xl"
          >
            {offset === -1
              ? "Last Week\u2019s Seats"
              : offset === 1
                ? "Next Week\u2019s Seats"
                : "This Week\u2019s Seats"}
          </h2>
          <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
            Changes every Monday
          </p>
        </div>

        <SeatingWeekSelector offset={offset} onChange={setOffset} />
        <RotationStatus status={status} preview={offset !== 0} />

        {/*
          `key` is the viewed Monday: when the rotation rolls over, the scenes
          remount and everyone walks in and takes their new seat again.
          Swapping the parents deliberately does *not* remount — that way the
          two of them glide across rather than starting over.

          `ref` + `useImagesReady` hold the walk-in until every photograph in
          this group has loaded, so nobody crosses the room as an empty
          circle. The images are in the DOM from the first paint (transparent,
          via `.seat-arrival`), so they are downloading the whole time this is
          waiting.
        */}
        <div
          key={sceneWeek}
          ref={scenes}
          className="flex flex-col gap-4 sm:gap-6"
        >
          <div className="grid gap-4 sm:gap-6 lg:grid-cols-2 lg:items-start">
            <DinnerTable
              assignments={status.assignments}
              swapping={swapping}
              arriving={arriving}
            />
            <Pacifica
              assignments={status.assignments}
              swapping={swapping}
              arriving={arriving}
            />
          </div>

          <Sleepover assignments={status.assignments} arriving={arriving} />
        </div>
      </section>

      <div key={toIsoDate(fhe.weekStart)} ref={house}>
        {fheRewinds === null ? (
          <p className="app-card p-4" role="status">Family Night jobs are temporarily unavailable.</p>
        ) : (
          <FamilyHomeEvening status={fhe} arriving={houseArriving} />
        )}
        <FamilyNightControls
          weekStart={toIsoDate(fhe.weekStart)}
          parentUnlocked={parentUnlocked}
          available={fheRewinds !== null}
        />
      </div>

      <PetNights configs={petRotations} date={date} />

      <RandomPicker />
    </div>
  );
}
