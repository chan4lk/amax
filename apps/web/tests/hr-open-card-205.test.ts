import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { withTenant, type Db } from "@amax/db";
import { hasDb, migratedDatabase } from "@amax/db/testdb";
import { configureRuntime } from "@amax/core/server";
import { applyViewAs, installAuthorizer, setGrants, setViewerScopeResolvers, viewerForUser, type Viewer } from "@amax/auth";
import { authFixtures } from "@amax/auth/fixtures";
import { configureAi } from "@amax/ai";
import { fakeProvider } from "@amax/ai/fake";
import { answerChip, checkCardEdits, openCard } from "@amax/chat";
import { createRegistry, type Registry } from "@amax/mcp";
import { loadFixtures, lumen } from "@amax/testing";
import hr from "@amax/hr/module";
import { pageInfo } from "../lib/page-context";

const T = lumen.tenant.id;

describe.skipIf(!hasDb)("205 opening the chat on People (Postgres)", () => {
  let t: Awaited<ReturnType<typeof migratedDatabase>>;
  let app: Db;
  let registry: Registry;
  let maya: Viewer;
  let calls = 0;
  beforeAll(async () => {
    t = await migratedDatabase();
    app = t.app();
    configureRuntime({ db: app, auditKey: "k".repeat(32) });
    setGrants([hr]);
    setViewerScopeResolvers([hr.viewerScopes!]);
    installAuthorizer();
    await loadFixtures(app, [{ id: "auth", fixtures: [authFixtures] }, hr], lumen);
    configureAi({ db: app, model: "m", provider: fakeProvider([() => { calls += 1; return { text: "unused" }; }]) });
    registry = createRegistry([hr]);
    const [u] = await withTenant(app, T, (tx) => tx.execute(sql`select id from auth.user where email = 'maya@lumenlabs.test'`));
    maya = (await withTenant(app, T, (tx) => viewerForUser(tx, T, u.id as string)))!;
  }, 120_000);
  afterAll(() => t?.drop());

  it("AC1 four chips on People, Add a person only for who may add; the chip opens the card and editing it makes no model call", async () => {
    const chips = (await pageInfo([hr], registry, maya, "/hr"))!.suggestions;
    expect(chips).toMatchObject([
      { label: "Add a person", prompt: "Add a person", card: "add_person" },
      { label: "Whose probation ends this month?", prompt: "Whose probation ends this month?", answer: { tool: "people_lists", args: { list: "probation_due" } } },
      { label: "Show this quarter's joiners", prompt: "Show this quarter's joiners", answer: { tool: "people_lists", args: { list: "quarter_joiners" } } },
      { label: "Who reports to me?", prompt: "Who reports to me?", answer: { tool: "people_lists", args: { list: "my_reports" } } },
    ]);
    const pm = applyViewAs(maya, "PM");
    expect((await pageInfo([hr], registry, pm, "/hr"))!.suggestions.map((s) => s.label)).not.toContain("Add a person");
    await expect(openCard(app, registry, pm, { tool: "add_person", text: "Add a person" })).rejects.toThrow(/can't be opened/);
    const opened = await openCard(app, registry, maya, { tool: "add_person", text: "Add a person" });
    expect(opened.reply).toBe("Let's add them. I'll ask one thing at a time.");
    expect(opened.pending[0].form!.ask?.open).toBe(true);
    const card = opened.pending[0];
    expect(card.form!.fields.map((f) => f.label)).toEqual(["Name", "Role", "Department", "Start date", "Contract type", "Probation end date", "Reporting manager", "Working region", "Company email (optional)"]);
    const check = (edits: Record<string, string>) => checkCardEdits(app, registry, maya, opened.conversationId, card.id, edits);
    expect(await check({ name: "N" })).toMatchObject({ field: "name", message: "Enter their full name" });
    expect(await check({ name: "Nimal Perera", onProbation: "yes", joinedOn: "2026-10-01", probationEndsOn: "2026-09-01" })).toMatchObject({ field: "probationEndsOn" });
    expect(await check({ name: "nimal silva", onProbation: "yes" })).toMatchObject({ field: "probationEndsOn", warn: { field: "name", message: expect.stringMatching(/^Nimal Silva is already in People \(Tech lead, /) } });
    expect(calls).toBe(0);
  });

  it("AC1 the three question chips answer from the records with zero model calls, and the answer joins the conversation", async () => {
    const asked = (await pageInfo([hr], registry, maya, "/hr"))!.suggestions.filter((s) => s.answer);
    expect(asked).toHaveLength(3);
    let conversationId: string | undefined;
    for (const chip of asked) {
      const r = await answerChip(app, registry, maya, { conversationId, tool: chip.answer!.tool, args: chip.answer!.args, text: chip.prompt });
      conversationId = r.conversationId;
      expect(r.reply).toMatch(/due this month|joined this quarter|to you/);
    }
    expect(calls).toBe(0);
  });
});
