import type { SpecRecord } from "./specclaw";

export const MAX_BYTES = 1_000_000;
const MAX_RECORDS = 200;
const size = (x: unknown) => Buffer.byteLength(JSON.stringify(x));

const withoutFindings = (r: SpecRecord): SpecRecord => ({ ...r, review: r.review && { scope: r.review.scope, coveredBy: r.review.coveredBy } });
const tooLarge = (dir: string) => `${dir}: review findings too large to send, so amax keeps the ones it has`;

export function splitPush(records: SpecRecord[], maxBytes = MAX_BYTES): { records: SpecRecord[]; reviewBatches: SpecRecord[][]; notes: string[] } {
  if (size(records) <= maxBytes) return { records, reviewBatches: [], notes: [] };
  const reviewBatches: SpecRecord[][] = [];
  const big = new Set<string>();
  let used = maxBytes;
  for (const { commits: _, ...r } of records.filter((x) => x.review?.findings)) {
    const bytes = size([r]);
    if (bytes > maxBytes) { big.add(r.dir); continue; }
    if (used + bytes > maxBytes || reviewBatches.at(-1)!.length === MAX_RECORDS) { reviewBatches.push([]); used = 2; }
    reviewBatches.at(-1)!.push(r);
    used += bytes;
  }
  return { records: records.map((r) => withoutFindings(r)), reviewBatches, notes: [...big].map(tooLarge) };
}
