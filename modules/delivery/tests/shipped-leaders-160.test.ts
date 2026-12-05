import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { withTenant, type Db } from "@amax/db";
import { hasDb, migratedDatabase } from "@amax/db/testdb";
import { configureRuntime } from "@amax/core/server";
import { applyViewAs, installAuthorizer, setGrants, setViewerScopeResolvers, viewerForUser } from "@amax/auth";
import { authFixtures } from "@amax/auth/fixtures";
import { loadFixtures, lumen } from "@amax/testing";
import manifest from "../module";
import { deliveryOverview, deliveryPerformance } from "../server/overview";
import { shippedLeaders } from "../server/leaders";

const T = lumen.tenant.id;

describe.skipIf(!hasDb)("160 the Shipped leader (Postgres)", () => {
  let t: Awaited<ReturnType<typeof migratedDatabase>>;
  let app: Db;
  const maya = async () => {
    const [u] = await withTenant(app, T, (tx) => tx.execute(sql`select id from auth.user where email = 'maya@lumenlabs.test'`));
    return applyViewAs((await withTenant(app, T, (tx) => viewerForUser(tx, T, u.id as string)))!, "PM");
  };
  beforeAll(async () => {
    t = await migratedDatabase();
    app = t.app();
    configureRuntime({ db: app, auditKey: "k".repeat(32) });
    setGrants([manifest]);
    setViewerScopeResolvers([manifest.viewerScopes!]);
    installAuthorizer();
    await loadFixtures(app, [{ id: "auth", fixtures: [authFixtures] }, manifest], lumen);
    await withTenant(app, T, (tx) => tx.execute(sql`insert into delivery.clock_pin (tenant_id, today) values (${T}, '2026-10-16')`));
  }, 60_000);
  afterAll(() => t?.drop());

  it("AC2 ranks owners of proposals shipped to Prod this month by count then name, by the same In Prod rule as the card's count", async () => {
    const v = await maya();
    const all = (await shippedLeaders(v, 100)).leaders;
    expect(all.map((l) => [-l.proposals, l.name])).toEqual([...all.map((l) => [-l.proposals, l.name])].sort((a, b) => (a[0] as number) - (b[0] as number) || String(a[1]).localeCompare(String(b[1]))));
    const top = all[0];
    const before = (await deliveryPerformance(v)).thisMonth;
    const [r] = await withTenant(app, T, (tx) => tx.execute(sql`select p.release_id, count(*) filter (where p.owner_user_id::text = ${top.userId})::int as mine, count(*)::int as n
      from delivery.proposal p where p.release_id = (select release_id from delivery.proposal where owner_user_id::text = ${top.userId} and phase = 'released' and released_at >= '2026-10-01' limit 1)
      and p.phase = 'released' and p.released_at >= '2026-10-01' group by p.release_id`));
    await withTenant(app, T, (tx) => tx.execute(sql`update delivery.deployment set voided_at = now() where release_id = ${r.release_id as string}`));
    expect((await deliveryPerformance(v)).thisMonth).toBe(before - Number(r.n));
    const after = (await shippedLeaders(v, 100)).leaders.find((l) => l.userId === top.userId)?.proposals ?? 0;
    expect(after).toBe(top.proposals - Number(r.mine));
  });

  it("AC7 get_shipped_leaders is a read tool that returns what the Shipped tab shows and pins", async () => {
    const v = await maya();
    const tool = manifest.mcpTools!.find((x) => x.name === "get_shipped_leaders")!;
    expect(tool.readOnly).toBe(true);
    const out = (await (tool.run as (viewer: unknown, input: unknown) => Promise<unknown>)(v, {})) as Awaited<ReturnType<typeof shippedLeaders>>;
    expect(out.leaders.length).toBeLessThanOrEqual(5);
    const panel = (await deliveryOverview(v)).panels!.find((p) => p.kind === "metric");
    if (panel?.kind !== "metric") throw new Error("no metric panel");
    expect(panel.leaders[0]).toMatchObject({ tab: "Shipped", pin: { tool: "get_shipped_leaders", args: {} }, person: { name: out.leaders[0].name } });
  });
});
