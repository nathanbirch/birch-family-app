import { describe, expect, it } from "vitest";

import {
  DASHBOARD_ITEMS,
  DASHBOARD_PAGES,
  DASHBOARD_TOOLS,
  NAV_ITEMS,
  PLANNED_FEATURES,
  getNavHome,
  getNavStripItems,
  isActivePath,
} from "@/config/navigation";

/*
 * The bottom bar and the dashboard are both generated from `NAV_ITEMS`, so
 * these tests are really about keeping that one list well-formed — a bad entry
 * would break navigation everywhere at once.
 */

describe("navigation items", () => {
  it("gives every page a unique route", () => {
    const hrefs = NAV_ITEMS.map((item) => item.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("has exactly one home, and it is the dashboard", () => {
    const home = NAV_ITEMS.filter((item) => item.bar === "home");
    expect(home).toHaveLength(1);
    expect(home[0].href).toBe("/");
    expect(getNavHome().href).toBe("/");
  });

  it("keeps Home out of the strip, so a scroll can never hide it", () => {
    /*
     * The one thing the bar guarantees. However far the strip has been pushed
     * along, the way back to the middle of the app is exactly where it always
     * is — which is only true while Home is not in the part that moves.
     */
    expect(getNavStripItems().map((item) => item.href)).not.toContain("/");
  });

  it("starts every route at the root", () => {
    for (const item of NAV_ITEMS) {
      expect(item.href.startsWith("/")).toBe(true);
    }
  });

  it("keeps bar labels short enough to fit a phone", () => {
    /*
     * A tab in the strip is a fixed 4.25rem — 68px — and "Calendar" at
     * 0.65rem is already most of it. The label truncates inside its own tab
     * rather than pushing its neighbours along the strip, and ten is the point
     * past which the ellipsis would start eating real letters.
     */
    for (const item of NAV_ITEMS) {
      expect(item.label.length).toBeLessThanOrEqual(10);
    }
  });

  it("carries everything in the bar, tools included", () => {
    /*
     * The five-slot limit is gone, so an entry absent from the bar is no longer
     * a considered trade-off — it is an omission. Home is pinned rather than in
     * the strip; everything else has a place in it.
     */
    const strip = getNavStripItems().map((item) => item.href);
    for (const item of NAV_ITEMS) {
      if (item.bar === "home") continue;
      expect(strip).toContain(item.href);
    }
  });

  it("leaves nothing reachable only by typing a URL", () => {
    /*
     * The guarantee underneath both lists. Nothing has `bar: null` today, but
     * if something ever does, it has to be on the dashboard — a page in
     * `NAV_ITEMS` that is in neither place exists and cannot be tapped.
     */
    const barHrefs = [
      getNavHome().href,
      ...getNavStripItems().map((item) => item.href),
    ];
    const cardHrefs = DASHBOARD_ITEMS.map((item) => item.href);
    for (const item of NAV_ITEMS) {
      const reachable =
        barHrefs.includes(item.href) || cardHrefs.includes(item.href);
      expect(reachable).toBe(true);
    }
  });
});

describe("bar ordering", () => {
  it("comes out sorted by its place, not by config order", () => {
    // The strip's order and the dashboard's are free to differ, and they do:
    // one is a list you read down, the other a row you reach along.
    const places = getNavStripItems().map((item) => item.bar);
    expect(places).toEqual([...places].sort((a, b) => a - b));
  });

  it("renders every page that asked for a place", () => {
    const placed = NAV_ITEMS.filter((item) => typeof item.bar === "number");
    expect(getNavStripItems()).toHaveLength(placed.length);
  });

  it("puts Stars first and Account last", () => {
    /*
     * The two orderings carried over from the old five-slot bar, and the only
     * two the strip's order is really *about*. Stars is opened several times a
     * day by five children; Account is opened by nobody daily, so it takes the
     * end that needs a scroll.
     */
    const strip = getNavStripItems();
    expect(strip[0].href).toBe("/stars");
    expect(strip[strip.length - 1].href).toBe("/account");
  });
});

describe("dashboard cards", () => {
  it("lists every page except the dashboard itself", () => {
    expect(DASHBOARD_ITEMS.map((item) => item.href)).not.toContain("/");
    expect(DASHBOARD_ITEMS).toHaveLength(NAV_ITEMS.length - 1);
  });

  it("gives every card a title and a description", () => {
    for (const item of [...DASHBOARD_ITEMS, ...PLANNED_FEATURES]) {
      expect(item.title.length).toBeGreaterThan(0);
      expect(item.description.length).toBeGreaterThan(0);
    }
  });

  it("splits the cards into pages and tools, losing none of either", () => {
    // The two sections are a rendering decision, not a second source of truth:
    // together they must still be exactly what the dashboard used to show.
    expect([...DASHBOARD_PAGES, ...DASHBOARD_TOOLS].map((item) => item.href).sort()).toEqual(
      DASHBOARD_ITEMS.map((item) => item.href).sort(),
    );
    expect(DASHBOARD_PAGES.some((item) => item.group === "tool")).toBe(false);
    expect(DASHBOARD_TOOLS.every((item) => item.group === "tool")).toBe(true);
  });

  it("keeps the page list short enough not to need scrolling past", () => {
    /*
     * The reason `NavGroup` exists. Every page card is full width and about
     * 88px tall, so this number is really a statement about the fold on a
     * phone: past it, Account — which is at the bottom — needs a scroll, and
     * the dashboard stops being a screen you take in at a glance.
     *
     * It was eight until the shopping list made nine, a considered trade: the
     * shopping list is opened more often than anything on the dashboard except
     * Stars, and burying it behind a "More" sheet to keep Account above the
     * fold would have put the wrong page in the drawer.
     *
     * This comment used to say ten was the point to stop raising the number
     * and group the cards instead. Ten came and went — School made it eleven —
     * and the call, made deliberately rather than by drift, was to keep raising
     * the number: a short scroll to reach Account is a smaller cost than
     * splitting pages that are read just as often as the full-width ones into
     * a visually different, lower-status shelf. Revisit if the list keeps
     * growing — this is not a promise that eleven is the new ten.
     *
     * Meals made it twelve, and the same call was made again, on purpose: it
     * is opened most evenings to answer "what's for dinner", which is a
     * Shopping-and-Stars kind of page, not a Mantras-and-Healthy kind that a
     * smaller shelf would suit. Twelve is where grouping the cards stops being
     * a question to put off — the next page should settle it.
     */
    expect(DASHBOARD_PAGES.length).toBeLessThanOrEqual(12);
  });

  it("keeps the Math arcade discoverable without lengthening the primary page list", () => {
    expect(DASHBOARD_TOOLS.find((item) => item.href === "/pop-the-answer")?.title).toBe("Pop the Answer");
    expect(NAV_ITEMS.find((item) => item.href === "/pop-the-answer")?.bar).toBe(8.6);
  });

  it("keeps the tools on their shelf as well as in the bar", () => {
    /*
     * Both, not either. The shelf is how somebody finds a tool the first time;
     * the tab is how they get back to it the twentieth. They were kept out of
     * the bar while it held five, and that argument did not survive the bar
     * becoming a strip — see `config/navigation.ts`.
     */
    expect(DASHBOARD_TOOLS.length).toBeGreaterThan(0);
    for (const item of DASHBOARD_TOOLS) {
      expect(typeof item.bar).toBe("number");
    }
  });

  it("does not promise a feature that already exists", () => {
    const shipped = new Set(NAV_ITEMS.map((item) => item.title.toLowerCase()));
    for (const planned of PLANNED_FEATURES) {
      expect(shipped.has(planned.title.toLowerCase())).toBe(false);
    }
  });
});

describe("the sign-out escape hatch", () => {
  /*
   * `/signed-out` clears a stale session cookie. It is reached exactly when the
   * cookie's signature is valid but its session is gone — revoked server-side,
   * or expired and swept by the TTL index.
   *
   * It must never appear in the navigation, and must never be treated as a
   * page. It exists only to break this loop, which was a real bug:
   *
   *   /turns -> proxy allows (valid signature) -> requireUser redirects to
   *   /login -> proxy redirects to / (valid signature) -> requireUser
   *   redirects to /login -> ... ERR_TOO_MANY_REDIRECTS
   */
  it("is not a navigable page", () => {
    expect(NAV_ITEMS.map((item) => item.href)).not.toContain("/signed-out");
    expect(DASHBOARD_ITEMS.map((item) => item.href)).not.toContain("/signed-out");
  });

  it("does not light up any tab", () => {
    for (const item of NAV_ITEMS) {
      expect(isActivePath(item.href, "/signed-out")).toBe(false);
    }
  });
});

describe("active tab highlighting", () => {
  it("matches a page exactly", () => {
    expect(isActivePath("/turns", "/turns")).toBe(true);
    expect(isActivePath("/turns", "/account")).toBe(false);
  });

  it("matches a page's sub-routes, so /turns/history still lights up Turns", () => {
    expect(isActivePath("/turns", "/turns/history")).toBe(true);
  });

  it("does not let /turns match /turns-plan", () => {
    // Naive `startsWith` would wrongly claim this one.
    expect(isActivePath("/turns", "/turns-plan")).toBe(false);
  });

  it("only lights up Home on Home", () => {
    // Every path starts with "/", so an exact match is the only correct rule.
    expect(isActivePath("/", "/")).toBe(true);
    expect(isActivePath("/", "/turns")).toBe(false);
    expect(isActivePath("/", "/account")).toBe(false);
  });
});
