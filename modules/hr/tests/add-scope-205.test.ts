import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Viewer } from "@amax/auth";
import type { CardField } from "@amax/core";
import { hasDb } from "@amax/db/testdb";
import { addPersonCard, refuseAdd } from "../server/add-person-card";
import { ctxFor } from "../server/context";
import { addPerson } from "../server/services";
import { hrDatabase } from "./setup";

const labels = (f?: CardField) => ((f as { options: { label: string }[] }).options).map((o) => o.label);

describe.skipIf(!hasDb)("205 adding only where the viewer may (Postgres)", () => {
  let db: Awaited<ReturnType<typeof hrDatabase>>;
  let lankaOnly: Viewer, engineeringOnly: Viewer;
  let au: string;
  beforeAll(async () => {
    db = await hrDatabase();
    const entities = await db.tx((tx) => tx.execute(sql`select id, name, country from core.legal_entity`));
    const lk = String(entities.find((e) => e.country === "LK")!.id);
    au = String(entities.find((e) => e.country === "AU")!.name);
    lankaOnly = { ...db.maya, assignments: db.maya.assignments.map((a) => ({ ...a, legalEntityIds: [lk] })) };
    engineeringOnly = { ...db.maya, assignments: db.maya.assignments.map((a) => ({ ...a, departments: ["Engineering"] })) };
  }, 60_000);
  afterAll(() => db?.t.drop());

  it("AC5 the card offers only regions and departments the viewer may add to; anything else is refused in plain words", async () => {
    const field = async (v: Viewer, name: string) => (await addPersonCard(v, {})).form!.fields.find((f) => f.name === name);
    expect(labels(await field(await db.as("sahan"), "entity"))).toEqual(["Sri Lanka", "Australia"]);
    expect(labels(await field(lankaOnly, "entity"))).toEqual(["Sri Lanka"]);
    expect(labels(await field(engineeringOnly, "department"))).toEqual(["Engineering"]);
    const noAu = `You can't add people to Australia (${au}). Ask an admin who manages Australia.`;
    await expect(refuseAdd(lankaOnly, { entity: au })).rejects.toMatchObject({ field: "entity", message: noAu });
    await expect(refuseAdd(lankaOnly, { entity: "Australia" })).rejects.toMatchObject({ field: "entity", message: noAu });
    await expect(refuseAdd(engineeringOnly, { department: "Finance" })).rejects.toMatchObject({ field: "department", message: "You can't add people to Finance. Ask an admin who manages Finance." });
    await expect(refuseAdd(lankaOnly, { entity: "Sri Lanka", department: "Finance" })).resolves.toBeUndefined();
    await expect(addPerson(ctxFor(lankaOnly, "mcp"), { name: "Nimal Perera", title: "QA engineer", department: "Engineering", entity: au })).rejects.toThrow(noAu);
  });
});
