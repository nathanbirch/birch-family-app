import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MATH_WORLD_ZONES, MathWorldTrail, worldForQuests } from "@/components/math/MathWorldTrail";

describe("Math World trail", () => {
  it("unlocks six distinct zones only at the lifetime quest thresholds", () => {
    expect(MATH_WORLD_ZONES.map((zone) => zone.unlockAt)).toEqual([0, 2, 5, 9, 14, 20]);
    expect(new Set(MATH_WORLD_ZONES.map((zone) => zone.theme)).size).toBe(6);
    for (const [index, zone] of MATH_WORLD_ZONES.entries()) {
      expect(worldForQuests(zone.unlockAt)).toEqual(zone);
      if (index > 0) expect(worldForQuests(zone.unlockAt - 1)).toEqual(MATH_WORLD_ZONES[index - 1]);
    }
    expect(worldForQuests(-1).theme).toBe("meadow");
    expect(worldForQuests(Number.NaN).theme).toBe("meadow");
    expect(worldForQuests(100).theme).toBe("aurora");
  });

  it("shows the current and next zone without opening the whole trail", () => {
    const { container } = render(<MathWorldTrail lifetime={4} today={1} />);
    const details = container.querySelector("details")!;
    expect(details.open).toBe(false);
    expect(details.getAttribute("data-world")).toBe("reef");
    const summary = within(details.querySelector("summary")!);
    expect(summary.getByText("Math World")).toBeTruthy();
    expect(summary.getByText("Coral Reef")).toBeTruthy();
    expect(summary.getByText("1 more quest to Jelly Jungle")).toBeTruthy();
    expect(summary.getByText("View trail")).toBeTruthy();
    details.open = true;
    const progress = screen.getByRole("progressbar", { name: "Progress toward Jelly Jungle" });
    expect(progress.getAttribute("value")).toBe("2");
    expect(progress.getAttribute("max")).toBe("3");
    const trail = within(screen.getByRole("list", { name: "Math World trail" }));
    expect(trail.getAllByRole("listitem")).toHaveLength(6);
    expect(trail.getByText("Coral Reef").closest("li")!.getAttribute("aria-current")).toBe("step");
    expect(trail.getByText("Jelly Jungle").closest("li")!.getAttribute("data-status")).toBe("locked");
    expect(trail.getByText("Bubble Meadow").closest("li")!.getAttribute("data-status")).toBe("unlocked");
    expect(screen.getByText("1 today")).toBeTruthy();
  });

  it("keeps celebrating after the final unlock, without implying another zone", () => {
    const { container } = render(<MathWorldTrail lifetime={27} today={0} />);
    expect(screen.getByText("All six worlds unlocked!")).toBeTruthy();
    expect(container.querySelectorAll('[data-status="locked"]')).toHaveLength(0);
    expect(container.querySelector('[aria-current="step"]')?.textContent).toContain("Aurora Peak");
  });
});

describe("winding Math World map", () => {
  it("draws one muted route with a reached portion, checked milestones and a local avatar at the current stop", () => {
    const { container, rerender } = render(<MathWorldTrail lifetime={5} today={1} expanded member={{ name: "Player", imageSrc: "/avatars/example.png" }} />);
    const fullRoute = container.querySelector('[data-trail="full"]')?.getAttribute("d");
    const litRoute = container.querySelector('[data-trail="lit"]')?.getAttribute("d");
    expect(fullRoute).toBeTruthy();
    expect(litRoute).toBeTruthy();
    expect(fullRoute).not.toBe(litRoute);
    expect(fullRoute?.startsWith(litRoute!)).toBe(true);
    const trail = within(screen.getByRole("list", { name: "Math World trail" }));
    expect(trail.getAllByText("Cleared")).toHaveLength(2);
    expect(trail.getByText("Jelly Jungle").closest("li")).toBe(container.querySelector('[aria-current="step"]'));
    expect(trail.getByText("Cloud Castle").closest("li")?.getAttribute("data-status")).toBe("locked");
    const avatar = container.querySelector("[data-world-avatar]")!;
    expect(avatar.getAttribute("transform")).toBe("translate(78 166)");
    expect(avatar.querySelector("image")?.getAttribute("href")).toBe("/avatars/example.png");
    expect(avatar.textContent).toBe("P");
    rerender(<MathWorldTrail lifetime={14} today={2} expanded member={{ name: "Test", imageSrc: "https://example.com/no-fetch.png" }} />);
    const updated = container.querySelector("[data-world-avatar]")!;
    expect(updated.getAttribute("transform")).toBe("translate(77 295)");
    expect(updated.querySelector("image")).toBeNull();
    expect(updated.textContent).toBe("T");
  });
});

it("places each successive stop lower and activates only the avatar's current stop", () => {
  const start = vi.fn();
  const { container, rerender } = render(<MathWorldTrail lifetime={5} today={1} expanded onStartChallenge={start} />);
  const trail = within(screen.getByRole("list", { name: "Math World trail" }));
  const stops = trail.getAllByRole("listitem");
  const y = stops.map((stop) => Number.parseFloat(stop.style.getPropertyValue("--stop-y")));
  expect(y.every((position, index) => index === 0 || position > y[index - 1]!)).toBe(true);
  expect(container.querySelector('[data-trail="full"]')?.getAttribute("d")).toMatch(/^M 34 32.*282 362$/);
  expect(trail.getAllByRole("button")).toHaveLength(1);
  fireEvent.click(trail.getByRole("button", { name: "Start a 3-minute challenge at Jelly Jungle" }));
  expect(start).toHaveBeenCalledTimes(1);
  rerender(<MathWorldTrail lifetime={20} today={1} expanded onStartChallenge={start} />);
  fireEvent.click(trail.getByRole("button", { name: "Start a 3-minute challenge at Aurora Peak" }));
  expect(start).toHaveBeenCalledTimes(2);
});
