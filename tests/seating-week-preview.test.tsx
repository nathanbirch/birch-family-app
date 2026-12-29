import { Activity } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SeatingBoard } from "@/components/SeatingBoard";
import type { RotationStatus, WeeklyAssignments } from "@/lib/rotation";
import { getRotationStatus } from "@/lib/rotation";
import { toIsoDate } from "@/lib/dates";

const route = vi.hoisted(() => ({ pathname: "/turns" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.pathname }));
vi.mock("@/hooks/useImagesReady", () => ({ useImagesReady: () => true }));
vi.mock("@/hooks/useParentSwap", () => ({
  useParentSwap: () => ({ swapped: false, swapping: false, toggle: () => {} }),
}));

// Test the actual SeatingBoard/selector/date status while substituting scene
// visuals. No family images, private server state, or network requests.
vi.mock("@/components/AppHeader", () => ({
  AppHeader: ({ status, date }: { status: RotationStatus; date: Date }) => (
    <div data-testid="actual-date">{toIsoDate(date)} / Week {status.weekNumber}</div>
  ),
}));
vi.mock("@/components/DinnerTable", () => ({
  DinnerTable: ({ assignments }: { assignments: WeeklyAssignments }) => (
    <div data-testid="table" data-assignments={JSON.stringify(assignments.children)}>{assignments.weekNumber}</div>
  ),
}));
vi.mock("@/components/Pacifica", () => ({
  Pacifica: ({ assignments }: { assignments: WeeklyAssignments }) => (
    <div data-testid="car" data-assignments={JSON.stringify(assignments.children)}>{assignments.weekNumber}</div>
  ),
}));
vi.mock("@/components/Sleepover", () => ({
  Sleepover: ({ assignments }: { assignments: WeeklyAssignments }) => (
    <div data-testid="sleepover" data-assignments={JSON.stringify(assignments.children)}>{assignments.weekNumber}</div>
  ),
}));
vi.mock("@/components/fhe/FamilyHomeEvening", () => ({
  FamilyHomeEvening: ({ status }: { status: { weekStart: Date } }) => (
    <div data-testid="fhe">{toIsoDate(status.weekStart)}</div>
  ),
}));
vi.mock("@/components/fhe/FamilyNightControls", () => ({
  FamilyNightControls: ({ weekStart }: { weekStart: string }) => (
    <div data-testid="fhe-controls">{weekStart}</div>
  ),
}));
vi.mock("@/components/pets/PetNights", () => ({
  PetNights: ({ date }: { date: Date }) => <div data-testid="pets">{toIsoDate(date)}</div>,
}));
vi.mock("@/components/RandomPicker", () => ({ RandomPicker: () => null }));

const props = {
  initialDateIso: "2026-12-29",
  familyDateIso: "2026-12-29",
  petRotations: [],
  fheRewinds: [],
  parentUnlocked: false,
};
function board() {
  return <SeatingBoard {...props} />;
}
function choose(label: "Last week" | "This week" | "Next week") {
  fireEvent.click(screen.getByRole("button", { name: label }));
  expect(screen.getByRole("button", { name: label }).getAttribute("aria-pressed")).toBe("true");
}
function expectWeek(week: number, start: string) {
  const status = screen.getByRole("region", { name: "Rotation status" });
  expect(within(status).getByText(`Week ${week} of 5`)).toBeTruthy();
  expect(status.querySelector(`time[datetime="${start}"]`)).not.toBeNull();
  const expected = JSON.stringify(getRotationStatus(new Date(`${start}T12:00:00`)).assignments.children);
  for (const scene of ["table", "car", "sleepover"]) {
    expect(screen.getByTestId(scene).textContent).toBe(String(week));
    expect(screen.getByTestId(scene).getAttribute("data-assignments")).toBe(expected);
  }
}

describe("seating week preview", () => {
  beforeEach(() => {
    route.pathname = "/turns";
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 29, 10));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("opens this week and switches all three seating scenes together across real date ranges", () => {
    render(board());
    expectWeek(3, "2026-12-28");
    expect(screen.getByRole("button", { name: "This week" }).getAttribute("aria-pressed")).toBe("true");
    const fhe = screen.getByTestId("fhe").textContent;
    const fheControls = screen.getByTestId("fhe-controls").textContent;
    choose("Last week");
    expectWeek(2, "2026-12-21");
    expect(screen.getByText(/Preview only/)).toBeTruthy();
    expect(screen.queryByText("Days remaining")).toBeNull();
    expect(screen.getByTestId("actual-date").textContent).toBe("2026-12-29 / Week 3");
    choose("Next week");
    expectWeek(4, "2027-01-04");
    expect(screen.getByTestId("pets").textContent).toBe("2026-12-29");
    expect(screen.getByTestId("fhe").textContent).toBe(fhe);
    expect(screen.getByTestId("fhe-controls").textContent).toBe(fheControls);
    choose("This week");
    expectWeek(3, "2026-12-28");
    expect(screen.getByText("Days remaining")).toBeTruthy();
  });

  it("wraps Week 5 to Week 1 and back without changing the actual date", () => {
    vi.setSystemTime(new Date(2027, 0, 12, 10));
    render(board());
    expectWeek(5, "2027-01-11");
    choose("Next week");
    expectWeek(1, "2027-01-18");
    choose("Last week");
    expectWeek(4, "2027-01-04");
    expect(screen.getByTestId("actual-date").textContent).toBe("2027-01-12 / Week 5");
  });

  it("resets after unmount/reentry without persistence", () => {
    const { unmount } = render(board());
    choose("Next week");
    unmount();
    render(board());
    expectWeek(3, "2026-12-28");
    expect(screen.getByRole("button", { name: "This week" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("resets on a retained route instance and React Activity reactivation", () => {
    const view = render(<Activity mode="visible">{board()}</Activity>);
    choose("Last week");
    route.pathname = "/calendar";
    view.rerender(<Activity mode="visible">{board()}</Activity>);
    route.pathname = "/turns";
    view.rerender(<Activity mode="visible">{board()}</Activity>);
    expectWeek(3, "2026-12-28");
    choose("Next week");
    view.rerender(<Activity mode="hidden">{board()}</Activity>);
    view.rerender(<Activity mode="visible">{board()}</Activity>);
    expectWeek(3, "2026-12-28");
  });

  it.each(["visibilitychange", "pagehide", "pageshow", "focus"])("resets on %s", (event) => {
    render(board());
    choose("Next week");
    act(() => {
      (event === "visibilitychange" ? document : window).dispatchEvent(new Event(event));
    });
    expectWeek(3, "2026-12-28");
  });

  it("rolls the live week at local Monday and clears the old preview", async () => {
    vi.setSystemTime(new Date(2027, 0, 3, 23, 59, 58));
    render(board());
    choose("Last week");
    expectWeek(2, "2026-12-21");
    await act(async () => {
      vi.advanceTimersByTime(4000);
    });
    expectWeek(4, "2027-01-04");
    expect(screen.getByTestId("actual-date").textContent).toBe("2027-01-04 / Week 4");
    expect(screen.getByRole("button", { name: "This week" }).getAttribute("aria-pressed")).toBe("true");
  });
});
