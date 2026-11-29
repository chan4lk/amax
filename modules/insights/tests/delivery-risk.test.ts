import { describe, expect, it } from "vitest";
import { commercialRisk } from "../server/risk-commercial";
import { windowEnd } from "../server/risk-days";
import { deliveryRisk } from "../server/risk-delivery";

const p = { id: "p1", key: "FLT", name: "Fleet Tracker", client: "Acme", billing: "t&m", managerUserId: "u1", managerName: "Maya", legalEntityId: null };
const sched = (over = {}) => ({ id: "p1", key: "FLT", goLiveDate: "2026-10-23", sprintStart: "2026-10-12", sprintDone: 5, tasksLeft: 31, ...over });
const risk = (over = {}, before: number | null = null) => deliveryRisk(p, sched(over), "2026-10-16", before);
const contract = { id: "c1", projectId: "p1", legalEntityId: "e1", kind: "tm" as const, currency: "USD", value: "210000.00", invoiced: "151200.00", open: "18315.00" };

describe("projects at risk", () => {
  it("AC3 delivery risk is 1 minus days left over days needed, and a project that cannot be judged gets no row", () => {
    expect(risk()?.data?.percent).toBe(72);
    expect(risk({ goLiveDate: "2026-12-01" })?.data?.percent).toBe(0);
    expect(risk({ sprintDone: 0 })?.data?.percent).toBe(95);
    for (const none of [{ goLiveDate: null }, { sprintStart: null }, { tasksLeft: 0 }, { goLiveDate: "2026-10-10" }]) expect(risk(none)).toBeNull();
  });

  it("AC4 AC5 the headline says how late and when it is done, and the trend of the previous run is kept", () => {
    const r = risk({}, 40)!;
    expect(r.body).toBe("18 days late. Done about Nov 10.");
    expect(r.data).toMatchObject({ tab: "delivery", projectId: "p1", trend: "worse", action: "Ask amax", daysLeft: 7, tasksLeft: 31, sprintDone: 5 });
    expect([risk({}, null), risk({}, 70), risk({}, 90)].map((x) => x?.data?.trend)).toEqual(["steady", "steady", "better"]);
    expect(risk({ goLiveDate: "2026-12-01" })?.body).toMatch(/^On time/);
  });

  it("AC6 commercial stores shares only: 72% invoiced, 28% still to invoice, no amount, finance access needed", () => {
    const r = commercialRisk(p, [contract], "2026-10-16")!;
    expect(r.body).toBe("72% invoiced. 28% still to invoice.");
    expect(r.data).toMatchObject({ tab: "commercial", invoiced: 72, left: 28 });
    expect(JSON.stringify(r)).not.toMatch(/210000|151200|18315/);
    expect(r.needs).toBe("finance:read");
    expect(commercialRisk(p, [{ ...contract, value: "0" }], "2026-10-16")).toBeNull();
    const two = commercialRisk(p, [contract, { ...contract, id: "c2", value: "90000.00", invoiced: "0.00" }], "2026-10-16");
    expect(two?.data).toMatchObject({ invoiced: 50, left: 50 });
  });

  it("AC7 the people window ends at the go-live date, or after 90 days when there is none or it is later", () => {
    expect(windowEnd("2026-10-16", 90, "2026-10-23")).toBe("2026-10-23");
    expect(windowEnd("2026-10-16", 90, null)).toBe("2027-01-14");
    expect(windowEnd("2026-10-16", 90, "2027-03-01")).toBe("2027-01-14");
  });
});
