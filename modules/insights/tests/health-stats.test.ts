import { describe, expect, it } from "vitest";
import { statsOf } from "../server/health-stats";
import type { Pieces } from "../server/health-rows";

const pieces = (over: Partial<Pieces>) => ({ delivery: { state: "ok", rows: [], onTrack: 0, tight: 0, behind: 0 }, over: { people: ["A"], months: ["2026-11"] }, sheets: { span: "last 365 days", open: 2, waiting: 1 }, certs: [], review: null, backlog: null, movers: [], roles: null, ...over }) as unknown as Pieces;
const by = (p: Pieces, h: "90d" | "12m", months: string[]) => Object.fromEntries(statsOf({ value: 84, target: 80 }, p, h, months).map((s) => [s.key, s]));

describe("142 the four figures", () => {
  it("AC1 utilisation says what it measures, and the over-allocated line names the months that are clear", () => {
    const s = by(pieces({}), "90d", ["2026-10", "2026-11", "2026-12"]);
    expect(s.utilisation.sub).toMatch(/this month so far/);
    expect(s.over.sub).toBe("Nov · none in Oct, Dec");
  });

  it("AC2 timesheets and certifications say which horizon they cover", () => {
    const s = by(pieces({}), "12m", ["2026-10"]);
    expect(s.timesheets.label).toBe("Timesheets in draft");
    expect(s.timesheets.sub).toMatch(/waiting for approval · last 365 days/);
    expect(s.certifications.sub).toBe("next 12 months");
  });
});
