import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { CHILD_IDS, getPerson, type ChildId } from "@/config/family";
import { PopTheAnswer } from "@/components/math/PopTheAnswer";
import { applyPopAnswer, changePopDifficulty, initialProgress, popQuestion, type PopInput, type PopProgress } from "@/lib/math/model";

const roster = CHILD_IDS.map((id) => ({ ...getPerson(id), id }));
const starting = () => Object.fromEntries(CHILD_IDS.map((id) => [id, initialProgress(id)])) as Record<ChildId, PopProgress>;

it("lets each child pick their avatar and resumes only their own saved question", async () => {
  const saved = starting();
  const save = vi.fn(async (input: PopInput) => {
    const result = applyPopAnswer(saved[input.child], input, "2026-12-02");
    saved[input.child] = result.progress;
    return result;
  });
  const view = render(<PopTheAnswer childrenProfiles={roster} initialProgress={{ ...saved }} saveAnswer={save} />);
  for (const child of roster) {
    const card = screen.getByRole("button", { name: new RegExp(child.name) });
    expect(card.querySelector("img")?.getAttribute("src")).toContain(encodeURIComponent(child.imageSrc!));
    expect(card.querySelector(".seat-arrival")).toBeNull();
  }
  expect(screen.getByRole("main").getAttribute("data-picker")).toBe("true");
  expect(screen.getByRole("main").querySelectorAll("[data-tint]")).toHaveLength(8);
  fireEvent.click(screen.getByRole("button", { name: /William/ }));
  fireEvent.click(screen.getByRole("button", { name: /Pop the Answer/ }));
  const first = popQuestion("william", saved.william);
  const bubbles = screen.getByRole("group", { name: "Answer bubbles" });
  expect(within(bubbles).getAllByRole("button")).toHaveLength(4);
  expect(screen.queryByLabelText("Time remaining")).toBeNull();
  fireEvent.click(within(bubbles).getByRole("button", { name: String(first.answer) }));
  await waitFor(() => expect(screen.getByText("2 / 10")).toBeTruthy());
  expect(save).toHaveBeenCalledTimes(1);
  view.unmount();
  render(<PopTheAnswer childrenProfiles={roster} initialProgress={{ ...saved }} saveAnswer={save} />);
  fireEvent.click(screen.getByRole("button", { name: /William.*Resume 2/ }));
  fireEvent.click(screen.getByRole("button", { name: /Pop the Answer/ }));
  expect(screen.getByText("2 / 10")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Game menu/ }));
  fireEvent.click(screen.getByRole("button", { name: /Pick a player/ }));
  fireEvent.click(screen.getByRole("button", { name: /James/ }));
  fireEvent.click(screen.getByRole("button", { name: /Pop the Answer/ }));
  expect(screen.getByText("1 / 10")).toBeTruthy();
  expect(within(screen.getByRole("group", { name: "Answer bubbles" })).getAllByRole("button")).toHaveLength(3);
});

it("does not advance or claim a save when it fails", async () => {
  const state = starting();
  const save = vi.fn().mockRejectedValue(new Error("offline"));
  render(<PopTheAnswer childrenProfiles={roster} initialProgress={state} saveAnswer={save} />);
  fireEvent.click(screen.getByRole("button", { name: /Clara/ }));
  fireEvent.click(screen.getByRole("button", { name: /Pop the Answer/ }));
  fireEvent.click(within(screen.getByRole("group", { name: "Answer bubbles" })).getByRole("button", { name: String(popQuestion("clara", state.clara).answer) }));
  await waitFor(() => expect(screen.getByRole("status").textContent).toContain("didn’t save"));
  expect(screen.getByText("1 / 10")).toBeTruthy();
});

it("visually rules out a missed bubble, coaches the next pick, and honors independent sound controls", async () => {
  window.localStorage.clear();
  const started = starting();
  const save = vi.fn(async (input: PopInput) => {
    const result = applyPopAnswer(started[input.child], input, "2026-12-02");
    started[input.child] = result.progress;
    return result;
  });
  const view = render(<PopTheAnswer childrenProfiles={roster} initialProgress={{ ...started }} saveAnswer={save} />);
  fireEvent.click(screen.getByRole("button", { name: /James/ }));
  fireEvent.click(screen.getByRole("button", { name: /Pop the Answer/ }));
  const music = screen.getByRole("button", { name: "Music" });
  const sounds = screen.getByRole("button", { name: "Sounds" });
  fireEvent.click(music);
  expect(music.getAttribute("aria-pressed")).toBe("false");
  expect(sounds.getAttribute("aria-pressed")).toBe("true");
  const q = popQuestion("james", started.james);
  const group = screen.getByRole("group", {name:"Answer bubbles"});
  const wrong = within(group).getByRole("button", { name: String(q.choices.find((value) => value !== q.answer)) }) as HTMLButtonElement;
  fireEvent.click(wrong);
  await waitFor(() => expect(wrong.dataset.missed).toBe("true"));
  expect(wrong.disabled).toBe(true);
  expect(wrong.textContent).toContain("×");
  expect(group.dataset.coach).toBe("true");
  expect(screen.getByText("1 / 10")).toBeTruthy();
  fireEvent.click(wrong);
  expect(save).toHaveBeenCalledTimes(1);
  fireEvent.click(within(group).getByRole("button", { name: String(q.answer) }));
  await waitFor(() => expect(group.querySelector('[data-popped="true"]')?.querySelectorAll("i")).toHaveLength(8));
  await waitFor(() => expect(screen.getByText("2 / 10")).toBeTruthy());
  expect(started.james.score).toBe(0);
  view.unmount();
  render(<PopTheAnswer childrenProfiles={roster} initialProgress={{ ...started }} saveAnswer={save} />);
  fireEvent.click(screen.getByRole("button", { name: /James/ }));
  fireEvent.click(screen.getByRole("button", { name: /Pop the Answer/ }));
  expect(screen.getByRole("button", {name:"Music"}).getAttribute("aria-pressed")).toBe("false");
  window.localStorage.clear();
});

it("opens a player menu, shows the full world trail without starting, and lets them pick Bubble separately", () => {
  const start = starting();
  const write = vi.fn();
  const finish = vi.fn();
  render(<PopTheAnswer childrenProfiles={roster} initialProgress={start} saveAnswer={write} finishChallenge={finish} />);
  fireEvent.click(screen.getByRole("button", { name: /Clara/ }));
  expect(screen.getByRole("heading", { name: "Clara’s Arcade" })).toBeTruthy();
  expect(screen.queryByRole("group", { name: "Answer bubbles" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Math World/ }));
  const world = screen.getByRole("region", { name: "Clara’s Math World" });
  expect(within(world).getByRole("list", { name: "Math World trail" })).toBeTruthy();
  expect(within(world).getByRole("button", { name: "Start a 3-minute challenge" })).toBeTruthy();
  expect(write).not.toHaveBeenCalled();
  expect(finish).not.toHaveBeenCalled();
  fireEvent.click(within(world).getByRole("button", { name: /Game menu/ }));
  fireEvent.click(screen.getByRole("button", { name: /Pop the Answer/ }));
  expect(screen.getByRole("group", { name: "Answer bubbles" })).toBeTruthy();
  expect(write).not.toHaveBeenCalled();
});

it("shows icon-only controls and swaps the question without a diary or score write", async () => {
  const state = starting();
  const save = vi.fn();
  const adjust = vi.fn(async (input) => changePopDifficulty(state[input.child as ChildId],input));
  render(<PopTheAnswer childrenProfiles={roster} initialProgress={state} saveAnswer={save} adjustDifficulty={adjust} />);
  fireEvent.click(screen.getByRole("button", { name: /James/ }));
  fireEvent.click(screen.getByRole("button", { name: /Pop the Answer/ }));
  const easier = screen.getByRole("button", {name:"Easier question"});
  const harder = screen.getByRole("button", {name:"Harder question"});
  expect(easier.textContent).toBe("");
  expect(harder.textContent).toBe("");
  expect(easier.querySelector("svg")).toBeTruthy();
  expect(harder.querySelector("svg")).toBeTruthy();
  fireEvent.click(harder);
  await waitFor(() => expect(harder.getAttribute("aria-pressed")).toBe("true"));
  expect(screen.getByText("1 / 10")).toBeTruthy();
  expect(save).not.toHaveBeenCalled();
  expect(adjust).toHaveBeenCalledTimes(1);
});
