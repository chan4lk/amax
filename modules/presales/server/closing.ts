import { sql } from "drizzle-orm";
import type { Tx } from "@amax/db";
import { numberOf, type Stage } from "../contracts";
import { LIVE } from "./sql";

export type ClosingDeal = { id: string; number: string; title: string; client: string; stage: Stage; winChance: number; valueUsd: number; expectedClose: string; estimateDays: number | null; competing: string | null };

export async function dealsClosing(tx: Tx, range: { from: string; to: string }): Promise<ClosingDeal[]> {
  const rows = await tx.execute(sql`select o.id, o.number, o.title, c.name as client, o.stage, o.win_chance, o.value_usd, o.expected_close::text as expected_close, o.estimate_days, o.competing
    from presales.opportunity o left join presales.client c on c.id = o.client_id
    where ${LIVE} and o.stage not in ('won', 'lost') and o.expected_close between ${range.from}::date and ${range.to}::date order by o.expected_close, o.number`);
  return rows.map((r) => ({ id: r.id as string, number: numberOf(Number(r.number)), title: r.title as string, client: (r.client as string | null) ?? "", stage: r.stage as Stage, winChance: Number(r.win_chance), valueUsd: Number(r.value_usd),
    expectedClose: r.expected_close as string, estimateDays: r.estimate_days == null ? null : Number(r.estimate_days), competing: (r.competing as string | null) || null }));
}
