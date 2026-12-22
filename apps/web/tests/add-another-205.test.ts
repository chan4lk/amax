import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PendingAction } from "@amax/chat";
import { CardReceipt } from "../components/chat/CardReceipt";

const action = { id: "a", tool: "add_person", title: "Add Nimal Perera", input: {}, fields: [], createdAt: "2026-12-06T00:00:00Z",
  look: { done: "Added Nimal Perera to HR", again: { label: "Add another person", tool: "add_person", prompt: "Add another person" } } } as unknown as PendingAction;
const draw = (done: boolean) => renderToStaticMarkup(createElement(CardReceipt, { action, done, note: done ? "Nimal Perera added." : undefined }));

describe("205 adding another person", () => {
  it("AC1 a done or cancelled Add person card offers Add another person under its message", () => {
    expect(draw(true)).toMatch(/Nimal Perera added\.<\/p><div class="c-answers"><button type="button" class="chip">Add another person<\/button>/);
    expect(draw(false)).toContain("Cancelled: Add Nimal Perera");
    expect(draw(false)).toContain(">Add another person</button>");
    expect(renderToStaticMarkup(createElement(CardReceipt, { action: { ...action, look: {} }, done: true }))).not.toContain("Add another person");
  });
});
