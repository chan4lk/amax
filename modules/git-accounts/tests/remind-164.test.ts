import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { sql } from "drizzle-orm";
import { hasDb } from "@amax/db/testdb";
import { EVENTS } from "../contracts";
import { remindCard } from "../server/remind";
import { peopleWithoutGitHub, type Missing } from "../server/missing";
import { configureSecrets, localKms, putSecret, revokeSecret } from "@amax/core/secrets";
import { contextFor } from "@amax/core/server";
import { forgetAppCheck } from "../server/app";
import { T } from "./setup";
import { peopleDatabase } from "./people-164";

// 164 AC-6: Remind to connect, through chat's confirm, only for someone whose alert the sender sees.
describe.skipIf(!hasDb)("164 remind someone to connect GitHub (Postgres)", () => {
  let db: Awaited<ReturnType<typeof peopleDatabase>>;
  beforeAll(async () => { vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-10-16T08:00:00Z") }); db = await peopleDatabase(); }, 180_000);
  afterAll(() => { vi.useRealTimers(); return db?.drop(); });
  const idOf = async (who: string, name: string) => ((await peopleWithoutGitHub(await db.as(who))) as Missing[]).find((m) => m.name === name)!.personId;
  const remind = async (who: string, personId: string) => db.registry.call(await db.as(who), "remind_connect_github", { personId, message: "Please connect today" }, { source: "mcp" });

  it("AC6 a PM reminds someone on their project: the card names them, the event reaches them, and it is audited", async () => {
    const nimal = await db.as("nimal");
    const kasun = await idOf("nimal", "Kasun Dias");
    expect(await remindCard(nimal, { personId: kasun, message: "Please connect today" })).toMatchObject({ title: "Remind Kasun Dias to connect GitHub", look: { confirm: "Send reminder" } });
    expect(await remind("nimal", kasun)).toEqual({ reminded: "Kasun Dias" });
    const [event] = await db.tx((tx) => tx.execute(sql`select payload from core.event where name = ${EVENTS.remind}`));
    const [user] = await db.tx((tx) => tx.execute(sql`select id from auth.user where email = 'kasun@lumenlabs.test'`));
    expect(event.payload).toMatchObject({ userId: user.id, message: "Please connect today" });
    const audit = await db.tx((tx) => tx.execute(sql`select action from core.audit_event where action = 'git-accounts.github.remind'`));
    expect(audit).toHaveLength(1);
  });

  it.each([
    [undefined, "Connect GitHub so your commits and proposals are credited to you."],
    ["   ", "Connect GitHub so your commits and proposals are credited to you."],
    ["  Please connect today ", "Please connect today"],
  ])("AC6 the card shows the message that is sent (%j)", async (message, shown) => {
    const nimal = await db.as("nimal");
    const card = await remindCard(nimal, { personId: await idOf("nimal", "Kasun Dias"), message });
    expect(card.lines.find((l) => l.label === "Message")?.value).toBe(shown);
  });

  it.each([
    ["nimal", "Sarah Chen", "someone not on a project they manage", /isn't waiting on GitHub for you/],
    ["kasun", "Sarah Chen", "an Engineer", /permission|not allowed|forbidden/i],
  ])("AC6 %s can't remind %s (%s)", async (who, name, _why, error) => {
    await expect(remind(who, await idOf("maya", name))).rejects.toThrow(error);
  });

  // Final pass (119 AC-2): while the GitHub app isn't ready nobody is asked to connect: not by the list, the card or a
  // reminder sent straight to the service.
  const job = contextFor.job(T, "test");
  const app = async (value: string) => {
    forgetAppCheck(T);
    await revokeSecret(job, { connector: "github-oauth", reason: "replaced" }).catch(() => {});
    await db.t.owner`delete from secrets.version where credential_id in (select id from secrets.credential where connector = 'github-oauth')`;
    await db.t.owner`delete from secrets.credential where connector = 'github-oauth'`;
    await putSecret(job, { connector: "github-oauth", value });
  };
  it.each([
    ["incomplete", async () => app("only-the-secret-00000000000000")],
    ["unreadable", async () => { configureSecrets({ kms: localKms(new Uint8Array(32)) }); forgetAppCheck(T); }],
    ["removed", async () => { await revokeSecret(job, { connector: "github-oauth", reason: "unused" }); forgetAppCheck(T); }],
  ])("AC6 with the GitHub app %s, the list, the card and the reminder all say it isn't ready", async (_state, breakIt) => {
    const kasun = await idOf("nimal", "Kasun Dias");
    const nimal = await db.as("nimal");
    await breakIt();
    try {
      const list = await db.registry.call(nimal, "list_people_without_github", {}, { source: "mcp" });
      expect((list as { unavailable: string }).unavailable).toMatch(/GitHub app isn't ready/);
      await expect(remindCard(nimal, { personId: kasun })).rejects.toThrow(/GitHub app isn't ready/);
      await expect(remind("nimal", kasun)).rejects.toThrow(/GitHub app isn't ready/);
    } finally {
      configureSecrets({ kms: db.kms });
      await app("app-id:app-secret-fake-0000000000");
    }
  });
});
