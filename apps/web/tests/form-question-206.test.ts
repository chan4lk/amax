import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CardForm } from "@amax/core";
import type { FieldCheck } from "@amax/chat";
import { FormQuestion } from "../components/chat/FormQuestion";
import { press } from "../components/chat/review-step";

const form: CardForm = {
  ask: { open: true, questions: { name: "What's their full name?", department: "Which department are they joining?", probationEndsOn: "When does their probation end?" } },
  review: { title: "Add {name}?" },
  fields: [
    { name: "name", label: "Name", kind: "text" },
    { name: "department", label: "Department", kind: "pick", options: [{ value: "People and Culture", label: "People and Culture" }], add: "+ Add new department" },
    { name: "joinedOn", label: "Start date", kind: "date", chips: [{ label: "Today", value: "2027-01-05" }] },
    { name: "onProbation", label: "Contract type", kind: "chips", options: [{ value: "no", label: "Permanent" }, { value: "yes", label: "Probation" }] },
    { name: "probationEndsOn", label: "Probation end date", kind: "date", from: "joinedOn", months: 6, when: { field: "onProbation", value: "yes" },
      chips: [{ label: "3 months", months: 3 }, { label: "6 months", months: 6 }, { label: "1 year", months: 12 }] },
  ],
};
const show = (values: Record<string, string>, check: FieldCheck = {}, found: string[] = []) => {
  const asked = { ...form, ask: { ...form.ask!, status: Object.fromEntries(found.map((f) => [f, "found" as const])) } };
  const html = renderToStaticMarkup(createElement(FormQuestion, { form: asked, values, check, verified: true, checking: false, busy: false, onValue: () => {}, onDone: () => {}, onFill: () => {}, onCancel: () => {} }));
  return { html, next: /<button[^>]*type="submit"[^>]*disabled/.test(html) ? "disabled" : "enabled" };
};

describe("206 one question with the card's own control", () => {
  it("AC3 each question shows the 205 card's control for its field", () => {
    const first = show({}).html;
    expect(first).toContain("What&#x27;s their full name?");
    expect(first).toContain("1 of 4");
    expect(first).toMatch(/<input[^>]*class="cf-text"/);
    expect(first).toContain("Fill it all at once");
    expect(show({}, {}, ["name"]).html).toMatch(/Which department are they joining\?[\s\S]*role="combobox"/);
    const probation = show({ joinedOn: "2027-01-05", onProbation: "yes", probationEndsOn: "2027-07-05" }, {}, ["name", "department", "joinedOn", "onProbation"]).html;
    expect(probation).toContain("When does their probation end?");
    expect(probation).toMatch(/3 months[\s\S]*6 months[\s\S]*1 year/);
    expect(probation).toContain('value="2027-07-05"');
  });

  it("AC4 a wrong answer stays on the question with 205's message, and the same-name warning doesn't block", () => {
    const wrong = show({ name: "Nimal Perera" }, { field: "name", message: "Enter their full name" });
    expect(wrong.html).toContain("Enter their full name");
    expect(wrong.next).toBe("disabled");
    const warned = show({ name: "Nimal Silva" }, { warn: { field: "name", message: "Nimal Silva is already in People (Tech lead, Engineering). Check this is someone new." } });
    expect(warned.html).toContain("⚠ Nimal Silva is already in People");
    expect(warned.next).toBe("enabled");
    expect(show({}).next).toBe("disabled");
  });

  it("AC6 Fill it all at once opens the full card, which keeps every answer", () => {
    expect(press(form, "ask", "fill")).toEqual({ stage: "form" });
    expect(press(form, "ask", "add")).toEqual({ stage: "summary" });
    expect(press(form, "ask", "cancel")).toEqual({ stage: "ask", send: "cancel" });
  });
});
