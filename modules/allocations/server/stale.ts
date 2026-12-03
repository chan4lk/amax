import { sql } from "drizzle-orm";
import type { Viewer } from "@amax/auth";
import { isOver } from "./is-over";
import { capacitiesOf } from "./load";
import { readAlloc } from "./read";

type Row = { id: string; proposed: Record<string, unknown> };

export async function stillOver(viewer: Viewer, rows: Row[]) {
  if (!rows.length) return new Set<string>();
  const people = [...new Set(rows.map((r) => String(r.proposed.personId)))];
  const over = await readAlloc(viewer, (tx) => tx.execute(sql`select person_id::text as person, month::text as month, sum(percent)::int as total from allocations.allocation
    where person_id::text in (${sql.join(people.map((p) => sql`${p}`), sql`, `)}) group by person_id, month having sum(percent) > 0`));
  const flagged = new Set<string>();
  for (const o of over) {
    const [capacity] = await readAlloc(viewer, (tx) => capacitiesOf(tx, viewer, o.person as string, [o.month as string]));
    if (isOver(Number(o.total), capacity)) flagged.add(`${o.person}:${o.month}`);
  }
  return new Set(rows.filter((r) => flagged.has(`${r.proposed.personId}:${r.proposed.month}`)).map((r) => r.id));
}
