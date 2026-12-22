import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CardForm } from "@amax/core";
import type { PendingAction } from "@amax/chat";
import { ConfirmCard } from "../components/chat/ConfirmCard";
import { press } from "../components/chat/review-step";

const form: CardForm = { review: { title: "Add {name}?", button: "Add person" }, ask: { open: true, questions: {}, status: { name: "found", joinedOn: "found" } }, optional: { label: "More", fields: ["workEmail"] },
  warn: { field: "name", message: "Test Person is already in People. Check this is someone new." },
  fields: [{ name: "name", label: "Name", kind: "text" }, { name: "joinedOn", label: "Start date", kind: "date", chips: [] }, { name: "workEmail", label: "Company email (optional)", kind: "text" }] };
const look = { kind: "Add to HR", again: { label: "Add another person", tool: "add_person", prompt: "Add another person" }, success: { title: "Done!", name: "name" } };
const action: PendingAction = { id: "a1", tool: "add_person", title: "Add person", input: { name: "Test Person", joinedOn: "2026-12-14" }, fields: [], createdAt: "2026-12-13", look, form };
let writes = 0;
const card = (state: "open" | "done" | "cancelled" | "error", note?: string, after?: string) => renderToStaticMarkup(createElement(ConfirmCard, { action, state, note,
  after: after ? createElement("a", { href: after }, "View their profile") : undefined, onConfirm: () => { writes++; }, onEdit: () => {}, onCancel: () => {}, onCheck: async () => ({}) }));
const line = "Test Person joins on Dec 14. They're shown as joining soon and will be counted in Headcount from that date.";

describe("210 summary and Done", () => {
  it("AC-7 the summary ticks each filled field, says Not given for an empty one, and only Add person writes", () => {
    const html = card("open");
    expect(html).toMatch(/Add Test Person\?[\s\S]*Name<\/dt><dd>Test Person<span class="cs-tick"[^>]*>✓[\s\S]*Start date<\/dt><dd>14 Dec 2026<span class="cs-tick"/);
    expect(html).toContain('<dd class="cs-none">Not given</dd>');
    expect(html.match(/class="cs-tick"/g)).toHaveLength(2);
    expect(html).toMatch(/>Edit<\/button>[\s\S]*Add person<\/button>[\s\S]*>Cancel<\/button>/);
    expect(html).toContain("⚠ Test Person is already in People");
    expect(html).toContain("Nothing is saved until you confirm.");
    expect(press(form, "summary", "edit")).toEqual({ stage: "form" });
    expect(press(form, "summary", "cancel")).toEqual({ stage: "summary", send: "cancel" });
    expect(press(form, "summary", "confirm")).toEqual({ stage: "summary", send: "confirm" });
    expect(writes).toBe(0);
  });

  it("AC-8 only a done add shows Done! with the name, 205's line once, the profile link and Add another person", () => {
    const done = card("done", line, "/hr/p/LL-0999");
    expect(done).toMatch(/Done! <span class="cs-ck"[^>]*>✓<\/span><\/h3><p class="cs-done-who">Test Person<\/p>/);
    expect(done.split("joins on Dec 14")).toHaveLength(2);
    expect(done).toMatch(/href="\/hr\/p\/LL-0999">View their profile[\s\S]*Add another person/);
    expect(card("error", "This couldn't be done: no. Nothing was changed.")).not.toContain("Done!");
    expect(card("cancelled")).not.toContain("Done!");
  });
});
