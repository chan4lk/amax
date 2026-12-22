import { describe, expect, it } from "vitest";
import type { CardForm } from "@amax/core";
import { asking, startStage } from "../components/chat/ask-step";

const form: CardForm = {
  ask: { open: true, questions: { name: "What's their full name?", department: "Which department are they joining?" } },
  optional: { label: "More details", fields: ["workEmail"] },
  fields: [
    { name: "name", label: "Name", kind: "text" },
    { name: "title", label: "Role", kind: "pick", options: [], free: true },
    { name: "department", label: "Department", kind: "pick", options: [{ value: "People and Culture", label: "People and Culture" }] },
    { name: "joinedOn", label: "Start date", kind: "date", chips: [] },
    { name: "onProbation", label: "Contract type", kind: "chips", options: [{ value: "no", label: "Permanent" }, { value: "yes", label: "Probation" }] },
    { name: "probationEndsOn", label: "Probation end date", kind: "date", chips: [], when: { field: "onProbation", value: "yes" } },
    { name: "managerEmployeeNo", label: "Reporting manager", kind: "pick", options: [] },
    { name: "entity", label: "Working region", kind: "chips", options: [{ value: "Sri Lanka", label: "Sri Lanka" }] },
    { name: "workEmail", label: "Company email (optional)", kind: "text" },
  ],
};
const order = (values: Record<string, string>) => {
  const seen: string[] = [];
  for (let now = asking(form, values, seen); now; now = asking(form, values, seen)) seen.push(now.field.name);
  return seen;
};

describe("206 the questions", () => {
  it("AC2 one at a time in the card's order, Probation end date only after Probation, Company email never asked", () => {
    expect(order({ onProbation: "no" })).toEqual(["name", "title", "department", "joinedOn", "onProbation", "managerEmployeeNo", "entity"]);
    expect(order({ onProbation: "yes" })).toEqual(["name", "title", "department", "joinedOn", "onProbation", "probationEndsOn", "managerEmployeeNo", "entity"]);
    const first = asking(form, {}, []);
    expect(first).toMatchObject({ question: "What's their full name?", step: 1, of: 7, confirm: false });
    expect(asking(form, {}, ["name"])?.field.name).toBe("title");
    expect(startStage(form, {})).toBe("ask");
    expect(startStage({ ...form, ask: { questions: {} } }, {})).toBe("form");
  });

  it("AC5 a draft's Found fields are skipped and a Needs confirmation question says so, with its value kept", () => {
    const draft: CardForm = { ...form, ask: { open: true, questions: {}, status: { name: "found", title: "found", department: "confirm", joinedOn: "found", onProbation: "found", entity: "confirm" } } };
    const values = { name: "Nimal Perera", title: "QA engineer", department: "Quality", joinedOn: "2027-01-05", onProbation: "no", entity: "Sri Lanka" };
    const asked: string[] = [];
    for (let now = asking(draft, values, asked); now; now = asking(draft, values, asked)) asked.push(now.field.name);
    expect(asked).toEqual(["department", "managerEmployeeNo", "entity"]);
    expect(asking(draft, values, [])).toMatchObject({ field: { name: "department" }, confirm: true, step: 1, of: 3 });
    const all = { ...draft, ask: { ...draft.ask!, status: Object.fromEntries(draft.fields.map((f) => [f.name, "found" as const])) } };
    expect(startStage(all, values)).toBe("summary");
  });
});
