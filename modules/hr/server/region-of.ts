export const COUNTRY: Record<string, string> = { "sri lanka": "LK", australia: "AU" };

type Named = { id: string; name: string; country: string };
export type EntityMatch<R> = { hit: R } | { none: true } | { many: number };

export function matchEntity<R extends Named>(rows: R[], entity: string): EntityMatch<R> {
  const key = entity.trim(), low = key.toLowerCase();
  const code = (COUNTRY[low] ?? key).toLowerCase();
  const exact = rows.filter((r) => r.id === key || r.name.toLowerCase() === low);
  const hits = exact.length ? exact : rows.filter((r) => r.country.toLowerCase() === code);
  return hits.length === 1 ? { hit: hits[0] } : hits.length ? { many: hits.length } : { none: true };
}

export function regionFor<R extends Named>(regions: R[], entity?: string): R | undefined {
  if (!entity?.trim()) return undefined;
  const m = matchEntity(regions, entity);
  return "hit" in m ? m.hit : undefined;
}
