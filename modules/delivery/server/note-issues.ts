import type { KnownIssue, KnownIssues } from "./known-issues";
import { prLabel } from "./pull-request";

const TITLE = { blocker: "Blocker", major: "Major" } as const;

const row = (i: KnownIssue) => ({ severity: TITLE[i.severity], line: i.line, reference: i.from ? `${i.proposalKey} (${i.from})` : i.proposalKey, pr: prLabel(i.pr) });

export function issueFields(issues: KnownIssues, uat: boolean, fixes: number) {
  const found = uat ? issues.fixed : [];
  const fixSection = fixes > 0 || found.length > 0;
  const known = fixSection ? 5 : 4;
  return {
    hasFixSection: fixSection, hasFound: found.length > 0, found: found.map(row),
    knownSection: String(known), hasKnown: issues.known.length > 0, known: issues.known.map(row),
    hasUnavailable: issues.unavailable.length > 0, unavailable: issues.unavailable.join(", "),
    noKnown: issues.known.length === 0 && issues.unavailable.length === 0,
    deploySection: String(known + 1), urlSection: String(known + 2),
    findings: [...issues.known, ...found].map((i) => i.id),
  };
}
