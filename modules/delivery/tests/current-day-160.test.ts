import { sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { withTenant, type Db } from "@amax/db";
import { hasDb, migratedDatabase } from "@amax/db/testdb";
import { lumen } from "@amax/testing";
import { currentDay } from "../contracts";

const T = lumen.tenant.id;

// 160 review round 2 (module standard, contracts first): `currentDay` is the day both of the Overview's top-contributor
// tabs count up to. Each case runs in a transaction that rolls back, so no other test sees the pin.
describe.skipIf(!hasDb)("160 Delivery's currentDay contract (Postgres)", () => {
  let t: Awaited<ReturnType<typeof migratedDatabase>>;
  let app: Db;
  beforeAll(async () => { t = await migratedDatabase(); app = t.app(); }, 60_000);
  afterAll(() => t?.drop());
  afterEach(() => vi.useRealTimers());

  const dayWith = async (pin: string | null) => {
    const rollback = new Error("rollback");
    let day = "";
    await expect(withTenant(app, T, async (tx) => {
      await tx.execute(sql`insert into core.tenant (id, name) values (${T}, 'Lumen Labs') on conflict do nothing`);
      if (pin) await tx.execute(sql`insert into delivery.clock_pin (tenant_id, today) values (${T}, ${pin})`);
      day = await currentDay(tx);
      throw rollback;
    })).rejects.toBe(rollback);
    return day;
  };

  it.each([
    ["a pinned clock gives the pinned day", "2026-10-16", "2026-11-30T12:00:00Z", "2026-10-16"],
    ["unpinned, today in UTC", null, "2026-10-16T08:00:00Z", "2026-10-16"],
    ["unpinned, late on the 31st west of UTC is already the 1st", null, "2026-11-01T04:30:00Z", "2026-11-01"],
  ])("%s", async (_n, pin, now, want) => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });
    expect(await dayWith(pin)).toBe(want);
  });
});
