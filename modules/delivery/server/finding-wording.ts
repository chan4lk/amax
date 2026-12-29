import { sql } from "drizzle-orm";
import { z } from "zod";
import type { Viewer } from "@amax/auth";
import type { ToolCard } from "@amax/core";
import { defineService } from "@amax/core/server";
import { ToolError } from "@amax/mcp";
import type { Finding } from "./findings";
import { CLOSE, lockedFor, ref, visibleFinding } from "./finding-state";
import { neutralLine, printedCover } from "./known-issues";
import { getProposal, read } from "./queries";
import { invalid } from "./refusal";

export const WordInput = z.object({ finding: ref, wording: z.string().trim().min(3).max(300).nullable() });
type Word = z.infer<typeof WordInput>;
const WHAT = "word for release notes";

const ABBREVIATIONS = new Set(["e.g.", "i.e.", "a.m.", "p.m.", "etc."]);
const namesPath = (token: string) => {
  const word = token.replace(/^[(["'\u201c\u2018]+|[)\]"',;:!?\u201d\u2019]+$/g, "");
  const core = word.replace(/\.+$/, "");
  return !ABBREVIATIONS.has(word.toLowerCase()) && !/^\d+(?:\.\d+)*$/.test(core) && /[./\\]/.test(core);
};
const CODE = /[`{}]|=>|->|::|==|!=|&&|\|\||\w\(\)|\b[a-z]{2,}[A-Z][a-z]|\b[a-z0-9]+_[a-z0-9_]+\b/;

export function wordingRefusal(text: string | null) {
  if (text === null) return null;
  if (text.split(/\s+/).some(namesPath)) return "the wording names a file or path; say what a customer notices instead";
  if (CODE.test(text)) return "the wording has code in it; say what a customer notices instead";
  return null;
}

const refusalOf = (f: Finding, wording: string | null, printed: boolean) =>
  f.withdrawn && !printed ? `${f.proposalKey} was withdrawn`
  : f.severity === "minor" ? `${f.ref} is minor, and a minor finding is never in a release note`
  : f.state === "closed" && wording !== null ? `${f.ref} is closed, and a closed finding is never in a release note` : wordingRefusal(wording);

export const wordFinding = defineService({
  scoped: true, name: "delivery.finding.word", action: CLOSE, resource: "delivery.finding", input: WordInput,
  async run(tx, input, ctx) {
    const f = await lockedFor(tx, ctx, input.finding, WHAT);
    const why = refusalOf(f, input.wording, f.withdrawn && (await printedCover(tx, f.proposalId)));
    if (why) throw invalid(why);
    await tx.execute(sql`update delivery.finding set wording = ${input.wording}, updated_at = now() where id = ${f.id}`);
    return { result: { finding: f.ref, wording: input.wording }, resourceId: f.id, before: { ref: f.ref, wording: f.wording }, after: { ref: f.ref, wording: input.wording } };
  },
});

export async function proposeWord(v: Viewer, a: Word) {
  const f = await visibleFinding(v, a.finding, WHAT);
  const why = refusalOf(f, a.wording, f.withdrawn && (await read(v, (tx) => printedCover(tx, f.proposalId))));
  if (why) throw new ToolError(why, "invalid_input", "wording");
}

export async function wordCard(v: Viewer, a: Word): Promise<ToolCard> {
  const f = await visibleFinding(v, a.finding, WHAT);
  const proposal = await getProposal(v, { proposalId: f.proposalId });
  const title = a.wording ? `Word ${a.finding} for release notes` : `Clear the wording of ${a.finding}`;
  const lines = [{ label: "Finding", value: f.text }, { label: "In release notes", value: a.wording ?? `the neutral line, ${neutralLine(f.severity, proposal?.title ?? f.proposalKey)}` }];
  return { title, lines, look: { kind: "Word a known issue", subject: title, confirm: a.wording ? "Use wording" : "Clear wording", done: `Done: ${a.finding} ${a.wording ? "has its wording" : "uses the neutral line"}` } };
}
