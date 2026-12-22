import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CardForm } from "@amax/core";
import type { FieldCheck, PendingAction } from "@amax/chat";
import { startStage } from "../components/chat/ask-step";
import { ConfirmCard } from "../components/chat/ConfirmCard";
import { FormQuestion } from "../components/chat/FormQuestion";

const lead = "Let's add them. I'll ask one thing at a time.";
const start = { question: "How would you like to add a new person?", options: [
  { value: "upload", label: "Upload a document", soon: "Coming soon" }, { value: "manual", label: "Enter details manually", hint: "One by one." }] };
const form: CardForm = { review: { title: "Add {name}?" }, ask: { open: true, questions: { name: "What's their full name?", title: "What's their role?" } },
  fields: [{ name: "name", label: "Name", kind: "text" }, { name: "title", label: "Role", kind: "text" }] };
const action = (f: CardForm): PendingAction => ({ id: "a1", tool: "add_person", title: "Add person", input: {}, fields: [], createdAt: "2026-12-13", look: { kind: "Add to HR" }, form: f });
let checks = 0;
const card = (f: CardForm) => renderToStaticMarkup(createElement(ConfirmCard, { action: action(f), state: "open", onConfirm: () => {}, onEdit: () => {}, onCancel: () => {},
  onCheck: () => { checks++; throw new Error("no calls"); } }));
const question = (values: Record<string, string>, check: FieldCheck = {}, checking = false) => renderToStaticMarkup(createElement(FormQuestion, { form, values, check, verified: true, checking, busy: false,
  onValue: () => {}, onDone: () => {}, onFill: () => {}, onCancel: () => {} }));

describe("210 start choice, bubbles and Continue", () => {
  it("AC-1 opening shows the start choice, Upload disabled with Coming soon, and makes no call", () => {
    const f = { ...form, ask: { ...form.ask!, start, lead } };
    expect(startStage(f, {})).toBe("start");
    const html = card(f);
    expect(html).toContain("How would you like to add a new person?");
    expect(html).toMatch(/disabled="" aria-disabled="true"[^>]*value="upload"[\s\S]*Coming soon/);
    expect(html).toContain("Enter details manually");
    expect(html).not.toContain("1 of 2");
    expect(html).not.toContain("Let&#x27;s add them");
    expect(renderToStaticMarkup(createElement(FormQuestion, { form: f, values: {}, check: {}, verified: true, checking: false, busy: false,
      onValue: () => {}, onDone: () => {}, onFill: () => {}, onCancel: () => {} }))).toMatch(/Let&#x27;s add them[\s\S]*1 of 2/);
    expect(checks).toBe(0);
  });

  it("AC-2 a question is an amax bubble with n of N, with no Confirm heading or title during the flow", () => {
    const html = card(form);
    expect(html).toMatch(/class="cs-am"[\s\S]*1 of 2[\s\S]*What&#x27;s their full name\?/);
    expect(html).not.toContain("Confirm · Add to HR");
    expect(html).not.toContain("cc-title");
    expect(card({ ...form, ask: { questions: {} } })).toContain("Confirm · Add to HR");
  });

  it("AC-3 the purple Continue replaces Next, Review stays on the last step, and the yellow primary is unchanged", () => {
    const first = question({});
    expect(first).toMatch(/<button class="btn-continue" type="submit"[^>]*>Continue<span aria-hidden="true">→<\/span>/);
    expect(first).toMatch(/Fill it all at once[\s\S]*Cancel/);
    expect(first).not.toContain(">Next<");
    expect(question({ name: "Test Person" })).toContain("Continue");
    expect(question({}, { field: "name", message: "Fill this in" })).not.toContain("Fill this in");
    const waiting = question({ name: "Test Person" }, { field: "name", message: "Fill this in" }, true);
    expect(waiting).not.toContain("Fill this in");
    expect(waiting).toMatch(/<button class="btn-continue" type="submit" aria-busy="true">/);
    expect(readFileSync(new URL("../../../packages/ui/src/styles/components.css", import.meta.url), "utf8")).toContain(".btn.primary{background:var(--yellow)");
  });
});
