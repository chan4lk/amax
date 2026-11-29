import { describe, expect, it } from "vitest";
import { deliveryRisk } from "../server/risk";

const p = { id: "p1", key: "FLT", name: "Fleet Tracker", client: "Acme", billing: "t&m", managerUserId: "u1", managerName: "Maya", legalEntityId: null };
const sched = (over: Partial<Parameters<typeof deliveryRisk>[1]> = {}) => ({ id: "p1", key: "FLT", goLiveDate: "2026-10-23", sprintStart: "2026-10-12", sprintDone: 5, tasksLeft: 31, ...over });
const pct = (over = {}) => deliveryRisk(p, sched(over), "2026-10-16", "steady")?.data?.percent;

describe("delivery risk of missing the production date", () => {
  it("1 - days left / days needed: 31 tasks at 1.25 a day need 24.8 days, 7 remain", () => {
    expect(pct()).toBe(72);
  });
  it("is 0 when there is enough time, and 100-capped at 95 when no task is done", () => {
    expect(pct({ goLiveDate: "2026-12-01" })).toBe(0);
    expect(pct({ sprintDone: 0 })).toBe(95);
  });
  it("makes no estimate without a date, a sprint start, open tasks, or once the date has passed", () => {
    expect(pct({ goLiveDate: null })).toBeUndefined();
    expect(pct({ sprintStart: null })).toBeUndefined();
    expect(pct({ tasksLeft: 0 })).toBeUndefined();
    expect(pct({ goLiveDate: "2026-10-10" })).toBeUndefined();
  });
  it("writes the working in plain words and keeps the given trend", () => {
    const r = deliveryRisk(p, sched(), "2026-10-16", "worse")!;
    expect(r.data).toMatchObject({ tab: "delivery", trend: "worse", action: "Ask amax", daysLeft: 7, tasksLeft: 31 });
    expect(r.body).toBe("18 days late. Done about Nov 10.");
    expect(r.data?.how).toContain("31 tasks left");
    expect(r.data?.how).toContain("1.3 a day");
  });
});

import { commercialRisk } from "../server/risk";
describe("commercial: how much of the contract is invoiced", () => {
  const contract = { id: "c1", projectId: "p1", legalEntityId: "e1", kind: "tm" as const, currency: "USD", value: "210000.00", invoiced: "151200.00", open: "18315.00" };
  it("stores shares only: 72% invoiced, 28% still to invoice, and no amount", () => {
    const r = commercialRisk(p, contract, "2026-10-16")!;
    expect(r.body).toBe("72% invoiced. 28% still to invoice.");
    expect(r.data).toMatchObject({ tab: "commercial", invoiced: 72, left: 28 });
    expect(JSON.stringify(r)).not.toMatch(/210000|151200|18315/);
    expect(r.needs).toBe("finance:read");
  });
  it("makes no row for a contract with no value", () => {
    expect(commercialRisk(p, { ...contract, value: "0" }, "2026-10-16")).toBeNull();
  });
});
