import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CardForm } from "@amax/core";
import { FormReview } from "../components/chat/FormReview";
import { press, summaryLines, type Press, type Stage } from "../components/chat/review-step";

const form: CardForm = { review: { title: "Add {name}?" }, fields: [
  { name: "name", label: "Name", kind: "text" },
  { name: "joinedOn", label: "Start date", kind: "date", chips: [] },
  { name: "managerEmployeeNo", label: "Reporting manager", kind: "pick", options: [{ value: "LL-0101", label: "Maya Fernando", detail: "Delivery manager" }] },
  { name: "probationEndsOn", label: "Probation end date", kind: "date", chips: [] },
] };
const values = { name: "Nimal Perera", joinedOn: "2026-12-06", managerEmployeeNo: "LL-0101", probationEndsOn: "" };

function run(presses: Press[]) {
  let stage: Stage = "form";
  const sent: string[] = [];
  for (const p of presses) {
    const step = press(form, stage, p);
    stage = step.stage;
    if (step.send) sent.push(step.send);
  }
  return { stage, sent };
}

describe("205 summary step", () => {
  it("AC6 Add shows the summary without saving, Edit goes back, Cancel ends it, and only Confirm sends the write", () => {
    expect(run(["add"])).toEqual({ stage: "summary", sent: [] });
    expect(run(["add", "edit"])).toEqual({ stage: "form", sent: [] });
    expect(run(["add", "edit", "add", "cancel"]).sent).toEqual(["cancel"]);
    expect(run(["add", "confirm"]).sent).toEqual(["confirm"]);
    expect(press({ fields: form.fields }, "form", "add").send).toBe("confirm");
    const lines = summaryLines(form, values);
    expect(lines).toEqual([{ label: "Name", value: "Nimal Perera" }, { label: "Start date", value: "6 Dec 2026" }, { label: "Reporting manager", value: "Maya Fernando · Delivery manager" }]);
    const html = renderToStaticMarkup(createElement(FormReview, { title: "Add Nimal Perera?", lines, busy: false, onEdit: () => {}, onCancel: () => {}, onConfirm: () => {} }));
    expect(html.match(/<button[^>]*>(Edit|Cancel|Confirm)<\/button>/g)).toHaveLength(3);
  });
});
