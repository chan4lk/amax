import type { ReviewInput } from "./review-input";

type Row = Record<string, unknown>;
export type FindingWrite = { id: string | null; fingerprint: string; severity: string; class: string | null; body: string; file: string | null; first_round: number | null; last_round: number | null; state: string; resolved_round: number | null };

const COMPARED = ["severity", "class", "body", "file", "first_round", "last_round", "state", "resolved_round"] as const;
const differs = (a: Row, b: FindingWrite) => COMPARED.some((k) => (a[k] ?? null) !== (b[k] ?? null));

function incoming(f: NonNullable<ReviewInput["findings"]>[number], cur: Row | undefined): FindingWrite {
  const closed = cur?.state === "closed";
  return {
    id: (cur?.id as string | undefined) ?? null, fingerprint: f.fp, severity: f.severity, class: f.class, body: f.text, file: f.file,
    first_round: f.firstRound ?? (cur?.first_round as number | null) ?? null, last_round: f.lastRound ?? (cur?.last_round as number | null) ?? null,
    state: closed ? "closed" : f.state, resolved_round: closed ? (cur.resolved_round as number | null) : f.resolvedRound,
  };
}

const missing = (cur: Row) => ({
  id: cur.id, fingerprint: cur.fingerprint, ...Object.fromEntries(COMPARED.map((k) => [k, cur[k]])), state: cur.state === "open" ? "resolved" : cur.state,
}) as FindingWrite;

export function planFindings(stored: Row[], findings: NonNullable<ReviewInput["findings"]>): FindingWrite[] {
  const byFp = new Map(stored.map((s) => [s.fingerprint as string, s]));
  const named = new Set(findings.map((f) => f.fp));
  const next = [...new Map(findings.map((f) => [f.fp, incoming(f, byFp.get(f.fp))])).values(), ...stored.filter((s) => !named.has(s.fingerprint as string)).map(missing)];
  return next.filter((n) => !n.id || differs(byFp.get(n.fingerprint)!, n));
}
