import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { band, choose, greetingFor, group, session, type Store } from "../components/chat/greetings";
import { Welcome } from "../components/chat/Welcome";

const fake = (): Store => { let v = { seen: false } as { seen: boolean; last?: string }; return { get: () => v, set: (s) => { v = s; } }; };
const ids = (g: Parameters<typeof group>[0]) => group(g).map((p) => p.id);

afterEach(() => vi.unstubAllGlobals());

describe("209 greeting", () => {
  it("AC-2 the greeting uses the first name from the session, and Hey there! 👋 with none", () => {
    const pair = group("afternoon")[1];
    expect(greetingFor(pair, "Maya Fernando")).toEqual({ text: "Good afternoon, Maya!", emoji: "😊" });
    expect(greetingFor(pair, "  ")).toEqual({ text: "Hey there!", emoji: "👋" });
    expect(greetingFor(pair, undefined)).toEqual({ text: "Hey there!", emoji: "👋" });
  });

  it("AC-3 bands by local hour; first welcome from its band, later ones from band and Reopen together, never the last pair, even without sessionStorage", () => {
    expect([4, 5, 11, 12, 17, 18, 23, 0].map(band)).toEqual(["evening", "morning", "morning", "afternoon", "afternoon", "evening", "evening", "evening"]);
    const store = fake();
    expect(ids("morning")).toContain(choose(9, store).id);
    const later = Array.from({ length: 50 }, () => [store.get().last, choose(9, store).id]);
    expect(later.every(([last, now]) => last !== now)).toBe(true);
    const seen = new Set(later.map(([, now]) => now));
    expect([...seen].every((id) => ids("morning").includes(id!) || ids("reopen").includes(id!))).toBe(true);
    expect([...seen].some((id) => id!.startsWith("morning"))).toBe(true);
    expect([...seen].some((id) => id!.startsWith("reopen"))).toBe(true);
    vi.stubGlobal("sessionStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } });
    const a = choose(20, session).id;
    expect(choose(20, session).id).not.toBe(a);
  });

  it("AC-4 the server render has no greeting or time-based text, so the first client render matches it", () => {
    const html = renderToStaticMarkup(createElement(Welcome, { page: null, name: "Maya Fernando", open: true, chips: null }));
    expect(html).not.toMatch(/Maya|Hey there|Good (morning|afternoon|evening)|Welcome back/);
    expect(html).toContain('<div class="cw-hello"></div>');
  });
});
