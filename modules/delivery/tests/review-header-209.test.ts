import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { reviewLine } from "../sync/review-findings";

type Scope = (md: string) => { scope: string; by: string | null };
let reviewScope: Scope;
beforeAll(async () => { ({ reviewScope } = await import(pathToFileURL(join(__dirname, "../../../scripts/review-gate/evidence.mjs")).href)); });
const md = (header: string) => `# T\n\n${header}\n\n## Problem\n**Review:** module-end`;

describe("209 the sync and the CI review gate read a Review header the same way", () => {
  it.each([
    "", "**Review:** change", "**Review:** module-end", "**Review:** covered-by", "**Review:** covered-by 207-running", "**Review:** covered-by `207-running`",
    "**Review:** covered-by 1207-running", `**Review:** covered-by 207-${"a".repeat(100)}`, `**Review:** covered-by 207-${"a".repeat(101)}`, "**Review:** covered-by 20-short",
  ])("AC1 AC4 %s", (header) => {
    const sync = reviewLine(md(header));
    const gate = reviewScope(md(header));
    expect({ coveredBy: sync.coveredBy, broken: sync.broken }).toEqual({ coveredBy: gate.by, broken: gate.scope === "covered-by" && !gate.by });
  });
});
