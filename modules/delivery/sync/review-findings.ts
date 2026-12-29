import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { shortText, textFingerprint, textKey } from "./finding-text";
import { asRound, COVERED_BY, reviewFits, type Round } from "./review-limits";
import { readFollowUps, type FollowUp, type Severity } from "./follow-ups";

export type ReviewFinding = {
  fp: string; severity: Severity; class: string | null; text: string; file: string | null;
  firstRound: number | null; lastRound: number | null; state: "open" | "resolved"; resolvedRound: number | null;
};
export type Review = { scope: "change" | "module-end" | "covered-by"; coveredBy: string | null; rounds?: number; findings?: ReviewFinding[] };
export type { Round };
type Seen = NonNullable<Round["findings"]>[number] & { first: number; last: number };

const NOT_RAN = new Set(["not_run", "skipped"]);
const REVIEW_LINE = new RegExp("\\*\\*Review:\\*\\*[ \\t]*`?(change|module-end|covered-by)`?(?:[ \\t]+`?(" + COVERED_BY + ")(?![\\w-])`?)?");

export function reviewLine(change: string): Pick<Review, "scope" | "coveredBy"> & { broken: boolean } {
  const [, scope, by] = REVIEW_LINE.exec(change.split(/^## /m)[0]) ?? [];
  if (scope === "covered-by" && by) return { scope, coveredBy: by, broken: false };
  return { scope: scope === "module-end" ? scope : "change", coveredBy: null, broken: scope === "covered-by" };
}

function seenIn(rounds: Round[]) {
  const seen = new Map<string, Seen>();
  for (const r of rounds) for (const f of r.findings ?? []) seen.set(f.fp, { ...f, first: seen.get(f.fp)?.first ?? r.round, last: r.round });
  return seen;
}

function ticks(lines: FollowUp[], seen: Map<string, Seen>) {
  const byText = new Map([...seen.values()].map((f) => [textKey(f.file ?? null, f.message), f.fp]));
  const out = new Map<string, FollowUp>();
  for (const line of lines) {
    const key = textKey(line.file, line.message);
    const fp = line.fp ?? byText.get(key) ?? textFingerprint(key);
    out.set(fp, { ...line, ticked: line.ticked && (out.get(fp)?.ticked ?? true) });
  }
  return out;
}

export function findingsOf(all: Round[], lines: FollowUp[]): Pick<Review, "rounds" | "findings"> {
  const ran = all.filter((r) => !NOT_RAN.has(r.status)).sort((a, b) => a.round - b.round);
  if (!ran.length && !lines.length) return {};
  const lastRound = ran.at(-1)?.round;
  const seen = seenIn(ran);
  const listed = ticks(lines, seen);
  const findings = [...new Set([...seen.keys(), ...listed.keys()])].map((fp): ReviewFinding => {
    const [inRounds, line] = [seen.get(fp), listed.get(fp)];
    const from = (inRounds ?? line)!;
    const open = line ? !line.ticked : inRounds!.last === lastRound;
    const gone = inRounds && ran.find((r) => r.round > inRounds.last)?.round;
    return {
      fp, severity: from.severity, class: from.class ?? null, text: shortText(from.message), file: from.file ?? null,
      firstRound: inRounds?.first ?? null, lastRound: inRounds?.last ?? null, state: open ? "open" : "resolved", resolvedRound: open ? null : gone ?? null,
    };
  });
  return { rounds: ran.length, findings };
}

export function readReview(base: string, change: string): { review?: Review; reviewUnreadable: string | null } {
  const { broken, ...line } = reviewLine(change);
  if (broken) return { reviewUnreadable: "its Review header" };
  const dir = join(base, "review");
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => /^round-\d+\.json$/.test(f)) : [];
  const rounds: Round[] = [];
  for (const file of files) {
    const parsed = (() => { try { return asRound(JSON.parse(readFileSync(join(dir, file), "utf8"))); } catch { return null; } })();
    if (!parsed) return { reviewUnreadable: `review/${file}` };
    rounds.push(parsed);
  }
  const followUps = join(base, "follow-ups.md");
  const lines = (() => { try { return existsSync(followUps) ? readFollowUps(readFileSync(followUps, "utf8")) : []; } catch { return null; } })();
  if (!lines) return { reviewUnreadable: "follow-ups.md" };
  const review = { ...line, ...findingsOf(rounds, lines) };
  return reviewFits(review) ? { review, reviewUnreadable: null } : { reviewUnreadable: "its review files" };
}

export const reviewNotes = (records: readonly { dir: string; reviewUnreadable?: string | null }[]) =>
  records.filter((r) => r.reviewUnreadable).map((r) => `${r.dir}: ${r.reviewUnreadable} can't be read, so its findings are left as they are`);
