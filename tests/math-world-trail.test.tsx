import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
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
