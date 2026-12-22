import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { withTenant, type Db } from "@amax/db";
import { hasDb, migratedDatabase } from "@amax/db/testdb";
import { configureRuntime } from "@amax/core/server";
import { installAuthorizer, setGrants, setViewerScopeResolvers, viewerForUser, type Viewer } from "@amax/auth";
import { authFixtures } from "@amax/auth/fixtures";
import { configureAi } from "@amax/ai";
import { fakeProvider } from "@amax/ai/fake";
import { cancelAction, checkCardEdits, confirmAction, openCard } from "@amax/chat";
import { createRegistry, type Registry } from "@amax/mcp";
import { loadFixtures, lumen } from "@amax/testing";
import hr from "@amax/hr/module";
import { asking, startStage } from "../components/chat/ask-step";
import { startValues } from "../components/chat/form-values";

const T = lumen.tenant.id;

describe.skipIf(!hasDb)("206 Add person as questions (Postgres)", () => {
  let t: Awaited<ReturnType<typeof migratedDatabase>>;
  let app: Db;
  let registry: Registry;
  let maya: Viewer;
  let calls = 0;
  const named = (name: string) => withTenant(app, T, (tx) => tx.execute(sql`select p.status, b.ends_on::text as ends from hr.person p left join hr.probation b on b.person_id = p.id where p.name = ${name}`));
  beforeAll(async () => {
    t = await migratedDatabase();
    app = t.app();
    configureRuntime({ db: app, auditKey: "k".repeat(32) });
    setGrants([hr]);
    setViewerScopeResolvers([hr.viewerScopes!]);
    installAuthorizer();
    await loadFixtures(app, [{ id: "auth", fixtures: [authFixtures] }, hr], lumen);
    configureAi({ db: app, model: "m", provider: fakeProvider([() => { calls += 1; throw new Error("AI is off"); }]) });
    registry = createRegistry([hr]);
    const [u] = await withTenant(app, T, (tx) => tx.execute(sql`select id from auth.user where email = 'maya@lumenlabs.test'`));
    maya = (await withTenant(app, T, (tx) => viewerForUser(tx, T, u.id as string)))!;
  }, 120_000);
  afterAll(() => t?.drop());

  it("AC1 Add a person opens with amax's line and the first question, with no model call", async () => {
    const opened = await openCard(app, registry, maya, { tool: "add_person", text: "Add a person" });
    expect(opened.reply).toBe("Let's add them. I'll ask one thing at a time.");
    const form = opened.pending[0].form!;
    const values = startValues(form, opened.pending[0].input);
    expect(startStage(form, values)).toBe("start");
    expect(asking(form, values, [])).toMatchObject({ field: { name: "name" }, question: "What's their full name?", step: 1, of: 7 });
    expect(calls).toBe(0);
  });

  it("AC7 AC8 only Confirm adds the person; answering and Cancel add nobody; no model call with AI off", async () => {
    const [boss] = await withTenant(app, T, (tx) => tx.execute(sql`select employee_no from hr.person where name = 'Maya Fernando'`));
    const answers = { name: "Ravindu Jayasekara", title: "QA engineer", department: "Quality", joinedOn: "2027-01-05", onProbation: "yes",
      probationEndsOn: "2027-07-05", managerEmployeeNo: String(boss.employee_no), entity: "Sri Lanka" };
    const dropped = await openCard(app, registry, maya, { tool: "add_person", text: "Add a person" });
    await checkCardEdits(app, registry, maya, dropped.conversationId, dropped.pending[0].id, answers);
    await cancelAction(app, maya, dropped.conversationId, dropped.pending[0].id);
    expect(await named("Ravindu Jayasekara")).toHaveLength(0);
    const opened = await openCard(app, registry, maya, { tool: "add_person", text: "Add a person" });
    let edits: Record<string, string> = {};
    for (const [field, value] of Object.entries(answers)) {
      edits = { ...edits, [field]: value };
      expect(await checkCardEdits(app, registry, maya, opened.conversationId, opened.pending[0].id, edits)).not.toMatchObject({ field, message: expect.any(String) });
    }
    expect(await named("Ravindu Jayasekara")).toHaveLength(0);
    await confirmAction(app, registry, maya, opened.conversationId, opened.pending[0].id, { edits });
    expect(await named("Ravindu Jayasekara")).toEqual([{ status: "joining", ends: "2027-07-05" }]);
    expect(calls).toBe(0);
  });
});
