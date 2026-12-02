import { sql } from "drizzle-orm";
import { z } from "zod";
import { defineService } from "@amax/core/server";
import { getProjectRef, listProjectRefs } from "@amax/delivery/contracts";
import { monthOf } from "../contracts";
import { MAX_MONTHS, personOf, projectNamed, setAllocation, span } from "./services";

const month = z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/, "a month, e.g. 2026-11").transform(monthOf);

export const onlyInput = z.object({ person: z.string().min(2), projectKey: z.string().optional(), work: z.string().min(2).optional(), month, through: month.optional(), percent: z.number().int().min(1).max(200).default(100) })
  .refine((i) => Boolean(i.projectKey) !== Boolean(i.work), "name a project key or other work, not both")
  .refine((i) => !i.through || i.through >= i.month, { message: "through can't be before month", path: ["through"] })
  .refine((i) => !i.through || span(i.month, i.through) <= MAX_MONTHS, { message: `at most ${MAX_MONTHS} months at a time`, path: ["through"] });

export const allocateOnly = defineService({
  scoped: true,
  name: "allocations.allocation.only",
  action: "allocations:allocate",
  resource: "allocations.allocation",
  input: onlyInput,
  async run(tx, asked, ctx) {
    const input = await projectNamed(tx, asked);
    const through = input.through ?? input.month;
    const person = await personOf(tx, ctx, input.person);
    const projects = await listProjectRefs(tx);
    const rows = await tx.execute(sql`select distinct project_id, work from allocations.allocation where person_id = ${person.id} and month between ${input.month}::date and ${through}::date`);
    const others = [];
    for (const r of rows) {
      const ref = r.project_id ? (projects.find((p) => p.id === r.project_id) ?? (await getProjectRef(tx, r.project_id as string))) : null;
      const key = ref?.key;
      if ((key ?? r.work) !== (input.projectKey ?? input.work)) others.push(key ? { projectKey: key } : { work: r.work as string });
    }
    const cleared: Awaited<ReturnType<typeof setAllocation>>[] = [];
    for (const slot of others) cleared.push(await setAllocation(tx, { person: input.person, ...slot, month: input.month, through, percent: 0 }, ctx));
    const set = await setAllocation(tx, input, ctx);
    const rowsOf = (side: "before" | "after") => [...cleared, set].flatMap((c) => ((c as Record<string, unknown>)[side] as { rows?: unknown[] } | undefined)?.rows ?? []);
    return { ...set, before: { rows: rowsOf("before") }, result: { ...set.result, cleared: others.length }, events: [...cleared.flatMap((c) => c.events), ...set.events] };
  },
});
