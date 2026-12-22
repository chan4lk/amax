import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { DirectoryRow } from "../server/queries";
import { Directory } from "../ui/Directory";

const row = (name: string, probationEnds: string | null) => ({ id: name, employeeNo: name, name, initials: "XX", title: "QA engineer", department: "Engineering",
  country: "LK", entityName: "Lumen Labs Lanka (Pvt) Ltd", managerName: null, status: "active", joinedOn: "2026-06-01", leftOn: null, probationEnds, asOf: "2026-12-07" } as unknown as DirectoryRow);

describe("205 review due and overdue rows", () => {
  it("AC12 a probation ending this month is an amber row saying Review due, an overdue one a red row saying Review overdue, with the icon hidden and the words read", () => {
    const html = renderToStaticMarkup(Directory({ rows: [row("Due", "2026-12-31"), row("Late", "2026-12-06"), row("Fine", "2027-02-01"), row("Done", null)], total: 4 }));
    const rowOf = (name: string) => "<tr " + html.split("<tr ").find((r) => r.includes(`href="/hr/p/${name}"`))!;
    expect(rowOf("Due")).toMatch(/^<tr class="pinnable review-due">/);
    expect(rowOf("Due")).toContain(`<span class="review-flag"><span aria-hidden="true">⚠</span> Review due</span>`);
    expect(rowOf("Late")).toMatch(/^<tr class="pinnable review-overdue">/);
    expect(rowOf("Late")).toContain(`<span aria-hidden="true">⚠</span> Review overdue</span>`);
    for (const calm of ["Fine", "Done"]) expect(rowOf(calm)).toMatch(/^<tr class="pinnable">(?![\s\S]*review-flag)/);
  });
});
