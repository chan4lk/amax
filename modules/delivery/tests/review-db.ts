import { sql } from "drizzle-orm";
import { applyViewAs, type Viewer } from "@amax/auth";
import { ctxFor } from "../server/context";
import { listFindings } from "../server/findings";
import { pushSpecclaw } from "../server/push";
import { linkProjectRepo } from "../server/repo-sync";
import type { Review, ReviewFinding } from "../sync/review-findings";
import { proposalDb } from "./proposal-db";

const REPO = "https://github.com/example/fleet-tracker.git";

export const finding = (fp: string, o: Partial<ReviewFinding> = {}): ReviewFinding => ({ fp, severity: "major", class: "other", text: `Problem ${fp}.`, file: "src/a.ts", firstRound: 1, lastRound: 1, state: "open", resolvedRound: null, ...o });
export const reviewed = (rounds: number, ...findings: ReviewFinding[]): Review => ({ scope: "change", coveredBy: null, rounds, findings });
export const specRecord = (number: string, review?: Review, o: object = {}) => ({
  number, dir: `${number}-change`, title: `Change ${number}`, lane: "", module: "", phase: "verified" as const, approved: true, claim: null, hard: [], optional: [], tasksDone: 0, tasksTotal: 0, tasks: [], acs: 0,
  pr: null, verdict: "PASS", done: false, status: "ready" as const, waiting: [], updatedAt: null, releasedAt: null, source: "main@abcdef1", unreadable: false, duplicate: false, owner: null, review, ...o,
});

export async function reviewDb() {
  const db = await proposalDb();
  const maya: Viewer = applyViewAs(await db.as("maya"), "Admin");
  await linkProjectRepo(ctxFor(maya), { projectKey: "FLT", repoUrl: REPO, defaultBranch: "main" });
  let hour = 0;
  const at = () => new Date(Date.UTC(2026, 9, 8, ++hour)).toISOString();
  const push = (records: ReturnType<typeof specRecord>[], o: object = {}) =>
    pushSpecclaw(maya, { projectKey: "FLT", repoUrl: REPO, ref: "main", sha: `abc${String(hour).padStart(5, "0")}`, committedAt: at(), records, dryRun: false, ...o });
  const states = async (key: string) => (await listFindings(maya, { key }))!.findings.map((f) => [f.ref.split("-").at(-1), f.state, f.lastRound, f.resolvedRound]).sort();
  const audits = async (action: string) => Number((await db.q(sql`select count(*)::int as n from core.audit_event where action = ${action}`))[0].n);
  return { db, maya, at, push, states, audits };
}
