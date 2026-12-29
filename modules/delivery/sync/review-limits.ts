export const LIMITS = { fp: 80, class: 40, text: 300, file: 500, round: 10_000, findings: 1000, coveredBy: 100 } as const;
export const SEVERITIES = ["blocker", "major", "minor"] as const;
export type Severity = (typeof SEVERITIES)[number];
export const COVERED_BY = `\\d{3,6}-[\\w-]{1,${LIMITS.coveredBy}}`;

type Raw = { fp: string; severity: Severity; class?: string | null; file?: string | null; message: string };
export type Round = { round: number; status: string; findings?: Raw[] };
type Fits = { fp: unknown; severity: unknown; class?: unknown; file?: unknown };

const length = (v: string) => [...v].length;
const upTo = (v: unknown, max: number) => v === null || v === undefined || (typeof v === "string" && length(v) <= max);
const count = (v: unknown, max: number) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max;

export const fits = (f: Fits) =>
  typeof f.fp === "string" && f.fp.length > 0 && length(f.fp) <= LIMITS.fp && SEVERITIES.includes(f.severity as Severity) &&
  upTo(f.class, LIMITS.class) && upTo(f.file, LIMITS.file);

export const reviewFits = (r: { rounds?: number; findings?: Fits[] }) =>
  count(r.rounds ?? 0, LIMITS.round) && (r.findings?.length ?? 0) <= LIMITS.findings && (r.findings ?? []).every(fits);

export function asRound(x: unknown): Round | null {
  const r = x && typeof x === "object" ? (x as Record<string, unknown>) : null;
  if (!r || !count(r.round, LIMITS.round) || typeof r.status !== "string") return null;
  const found = r.findings ?? [];
  if (!Array.isArray(found) || !found.every((f) => f && typeof f === "object" && fits(f) && upTo(f.message, Infinity))) return null;
  return { round: r.round as number, status: r.status, findings: found.map((f) => ({ ...f, message: f.message ?? "" })) };
}
