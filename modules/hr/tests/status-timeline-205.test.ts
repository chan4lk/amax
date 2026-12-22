import { describe, expect, it } from "vitest";
import type { DirectoryRow } from "../server/queries";
import { statusChip } from "../ui/parts";

const person = (joinedOn: string, probationEnds: string | null, status = "active") => ({ joinedOn, probationEnds, status, leftOn: null } as unknown as DirectoryRow);
const chip = (p: DirectoryRow, today: string) => statusChip(p, today)[1];

describe("205 the status timeline", () => {
  it("AC11 the chip follows the dates: joining, joined for 30 days, then on probation or active, the end month, then overdue", () => {
    expect(chip(person("2027-01-05", "2027-07-05", "joining"), "2026-12-07")).toBe("Joining Jan 5");
    expect(chip(person("2026-11-01", "2027-05-01"), "2026-12-01")).toBe("Joined, probation");
    expect(chip(person("2026-11-01", "2027-05-01"), "2026-12-02")).toBe("On probation");
    expect(chip(person("2026-11-01", null), "2026-12-01")).toBe("Joined Nov 1");
    expect(chip(person("2026-11-01", null), "2026-12-02")).toBe("Active");
    expect(chip(person("2026-12-01", "2026-12-31"), "2026-12-07")).toBe("Probation ends on Dec 31");
    expect(chip(person("2026-06-01", "2026-12-31"), "2026-12-01")).toBe("Probation ends on Dec 31");
    expect(chip(person("2026-06-01", "2026-12-31"), "2026-11-30")).toBe("On probation");
    expect(chip(person("2026-06-01", "2026-12-06"), "2026-12-06")).toBe("Probation ends on Dec 6");
    expect(chip(person("2026-06-01", "2026-12-06"), "2026-12-07")).toBe("Probation review overdue");
    expect(chip(person("2026-05-01", "2026-11-30"), "2027-01-10")).toBe("Probation review overdue");
    expect(statusChip(person("2026-06-01", "2026-12-06"), "2026-12-07")[0]).toBe("bad");
    expect(statusChip(person("2026-06-01", "2026-12-31"), "2026-12-07")[0]).toBe("warn");
  });
});
