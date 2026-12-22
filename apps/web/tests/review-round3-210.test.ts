import { z } from "zod";
import { sql } from "drizzle-orm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { CardForm } from "@amax/core";
import { hasDb } from "@amax/db/testdb";
import { checkInput } from "@amax/chat/edits";
import { addPersonCard } from "@amax/hr/server/add-person-card";
import { hrDatabase } from "@amax/hr/tests/setup";
import type { RegisteredTool } from "@amax/mcp";
import { FormQuestion } from "../components/chat/FormQuestion";
import { startValues } from "../components/chat/form-values";

const draft = z.object({ name: z.string().optional(), onProbation: z.enum(["yes", "no"]).optional(), joinedOn: z.string().min(10, "Pick a real start date").optional() });
const tool = { input: draft, draft } as unknown as RegisteredTool;
const form: CardForm = { fields: [{ name: "name", label: "Name", kind: "text" }, { name: "joinedOn", label: "Start date", kind: "text" },
  { name: "onProbation", label: "Contract type", kind: "chips", options: [{ value: "no", label: "Permanent" }, { value: "yes", label: "Probation" }] }],
  required: ["name", "joinedOn", "onProbation"], ask: { open: true, questions: {} } };
const asked = async (values: Record<string, string>) => {
  const r = await checkInput(tool, {} as never, values, true);
  const check = "refused" in r ? r.refused : {};
  return renderToStaticMarkup(createElement(FormQuestion, { form, values, check, verified: false, checking: false, busy: false, onValue: () => {}, onDone: () => {}, onFill: () => {}, onCancel: () => {} }));
};

describe("210 review round 3", () => {
  it.each([
    ["a required choice not asked yet", { name: "Nimal Perera", joinedOn: "", onProbation: "" }, "Fill this in", false],
    ["a later answer that's wrong", { name: "Nimal Perera", joinedOn: "soon", onProbation: "no" }, "Pick a real start date", true],
  ])("the first question shows %s: %#", async (_name, values, message, shown) => {
    expect((await asked(values)).includes(message)).toBe(shown);
  });
});

const branch: CardForm = { fields: [{ name: "defaultBranch", label: "Branch", kind: "chips", value: "main", options: [{ value: "main", label: "main" }], other: "other…" },
  { name: "onProbation", label: "Contract type", kind: "chips", value: "no", options: [{ value: "no", label: "Permanent" }, { value: "yes", label: "Probation" }] },
  { name: "entity", label: "Region", kind: "chips", options: [{ value: "Lumen Labs Lanka", label: "Sri Lanka" }] },
  { name: "managerEmployeeNo", label: "Manager", kind: "pick", options: [{ value: "LL-0101", label: "Maya (fictional)" }] },
  { name: "title", label: "Role", kind: "pick", options: [{ value: "QA engineer", label: "QA engineer" }], free: true },
  { name: "department", label: "Department", kind: "pick", options: [{ value: "Engineering", label: "Engineering" }], add: "+ Add new department" }] };

describe("210 review round 4: how a choice question starts", () => {
  it.each([
    ["typed text on a choice that allows other", { defaultBranch: "release" }, "defaultBranch", "release"],
    ["a listed value", { onProbation: "yes" }, "onProbation", "yes"],
    ["no value, so the field's own", {}, "defaultBranch", "main"],
    ["an unlisted value falls back to a listed default", { onProbation: "maybe" }, "onProbation", "no"],
    ["an unlisted value with no default starts empty", { entity: "Narnia" }, "entity", ""],
    ["a manager not in a closed pick list starts empty", { managerEmployeeNo: "Someone the model made up" }, "managerEmployeeNo", ""],
    ["a listed manager is kept", { managerEmployeeNo: "LL-0101" }, "managerEmployeeNo", "LL-0101"],
    ["a new role on a free pick is kept", { title: "Data steward" }, "title", "Data steward"],
    ["a new department on a pick that can add is kept", { department: "Research" }, "department", "Research"],
  ])("%s", (_name, input, field, want) => {
    expect(startValues(branch, input)[field]).toBe(want);
  });
});

describe.skipIf(!hasDb)("210 review round 3 (Postgres)", () => {
  let db: Awaited<ReturnType<typeof hrDatabase>>;
  let lanka: string;
  beforeAll(async () => {
    db = await hrDatabase();
    lanka = String((await db.tx((tx) => tx.execute(sql`select name from core.legal_entity where country = 'LK'`)))[0].name);
  }, 60_000);
  afterAll(() => db?.t.drop());

  it.each([["Sri Lanka"], ["sri lanka"], ["LK"]])("the card starts on the full entity name for %s", async (entity) => {
    const card = await addPersonCard(await db.as("sahan"), { entity });
    expect(startValues(card.form!, { entity }).entity).toBe(lanka);
  });

  it("an unknown region, then a region two entities share, start empty so the person picks", async () => {
    const empty = async (entity: string) => startValues((await addPersonCard(await db.as("sahan"), { entity })).form!, { entity }).entity;
    expect(await empty("India")).toBe("");
    await db.tx((tx) => tx.execute(sql`insert into core.legal_entity (tenant_id, name, country, base_currency) select tenant_id, 'Lumen Labs Lanka Two (fictional)', 'LK', 'LKR' from core.legal_entity limit 1`));
    expect(await empty("Sri Lanka")).toBe("");
  });
});
