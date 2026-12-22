import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { CardField, ToolCard } from "@amax/core";
import { closestOf } from "@amax/core/form-match";
import { hasDb } from "@amax/db/testdb";
import { addPersonCard, AddPersonInput } from "../server/add-person-card";
import { sql } from "drizzle-orm";
import { sameNameWarning, startChips } from "../server/add-person-options";
import { hrDatabase } from "./setup";

const field = (card: ToolCard, name: string) => card.form!.fields.find((f) => f.name === name) as CardField & Record<string, unknown>;
const labels = (f: Record<string, unknown>) => (f.options as { label: string; detail?: string }[]).map((o) => (o.detail ? `${o.label} · ${o.detail}` : o.label));

describe.skipIf(!hasDb)("205 the Add person card (Postgres)", () => {
  let db: Awaited<ReturnType<typeof hrDatabase>>;
  let card: ToolCard;
  beforeAll(async () => { db = await hrDatabase(); card = await addPersonCard(await db.as("sahan"), {}); }, 60_000);
  afterAll(() => db?.t.drop());

  it("AC1 one card holds every field, in order, with a summary step before anything is saved", () => {
    expect(card.form!.fields.map((f) => f.label)).toEqual(["Name", "Role", "Department", "Start date", "Contract type", "Probation end date", "Reporting manager", "Working region", "Company email (optional)"]);
    expect(card.form!.review?.title).toBe("Add {name}?");
    expect(card.look?.again).toEqual({ label: "Add another person", tool: "add_person", prompt: "Add another person" });
    expect(card.form!.required).toEqual(["name", "title", "department", "joinedOn", "onProbation", "probationEndsOn", "managerEmployeeNo", "entity"]);
  });

  it("AC2 Role, Department and Reporting manager are typeahead lists; managers carry their title; only Role takes free text", () => {
    expect(field(card, "title")).toMatchObject({ kind: "pick", free: true, add: "+ Add new role" });
    expect(field(card, "workEmail").help).toBe("Links their amax sign-in. You can add it later.");
    expect(labels(field(card, "department"))).toContain("People and Culture");
    expect(field(card, "department").free).toBeUndefined();
    expect(labels(field(card, "managerEmployeeNo"))).toContain("Maya Fernando · Delivery manager");
  });

  it("AC3 Department ends with + Add new department, and a near name is offered back", () => {
    expect(field(card, "department").add).toBe("+ Add new department");
    expect(closestOf("Enginering", labels(field(card, "department")))).toBe("Engineering");
    expect(closestOf("Design", labels(field(card, "department")))).toBeUndefined();
  });

  it("AC4 start date chips, Permanent or Probation, a probation end counted from the start, and Sri Lanka or Australia", () => {
    expect(startChips("2026-10-16")).toEqual([{ label: "Today", value: "2026-10-16" }, { label: "Next Monday", value: "2026-10-19" }, { label: "1st of next month", value: "2026-11-01" }]);
    expect((field(card, "joinedOn").chips as unknown[]).length).toBe(3);
    expect(labels(field(card, "onProbation"))).toEqual(["Permanent", "Probation"]);
    expect(field(card, "probationEndsOn")).toMatchObject({ from: "joinedOn", months: 6, when: { field: "onProbation", value: "yes" } });
    expect(labels(field(card, "entity"))).toEqual(["Sri Lanka", "Australia"]);
  });

  it("AC5 a same name, in any case, warns with the existing person's role and department, and a missing value says what to fill in", async () => {
    const lanka = (field(card, "entity").options as { value: string }[])[0].value;
    const [dept] = await db.tx((tx) => tx.execute(sql`select department from hr.employment e join hr.person p on p.id = e.person_id where p.name = 'Nimal Silva' order by e.starts_on desc limit 1`));
    const warn = { field: "name", message: `Nimal Silva is already in People (Tech lead, ${String(dept.department)}). Check this is someone new.` };
    expect(await sameNameWarning(await db.as("sahan"), { name: "nimal SILVA" })).toEqual(warn);
    expect((await addPersonCard(await db.as("sahan"), { name: "Nimal Silva" })).form!.warn).toEqual(warn);
    expect(await sameNameWarning(await db.as("sahan"), { name: "Nimal Perera" })).toBeUndefined();
    const r = AddPersonInput.safeParse({ name: "N", title: "QA engineer", department: "Engineering", entity: lanka });
    expect(r.success ? "" : r.error.issues[0].message).toBe("Enter their full name");
  });
});
