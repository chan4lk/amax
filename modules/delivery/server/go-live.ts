import { sql } from "drizzle-orm";
import { z } from "zod";
import { assertCan, viewerOf } from "@amax/auth";
import { defineService } from "@amax/core/server";
import { MANAGE } from "./manager";
import { invalid, notFound } from "./refusal";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "give the day as YYYY-MM-DD").refine((s) => new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s, "that is not a real day")
export const GoLiveInput = z.object({ projectKey: z.string(), goLiveDate: day.nullable().describe("The day the project must be live in production; null clears it") });

export const setGoLiveDate = defineService({
  scoped: true,
  name: "delivery.project.go_live",
  action: MANAGE,
  resource: "delivery.project",
  input: GoLiveInput,
  async run(tx, input, ctx) {
    const [p] = await tx.execute(sql`select id, go_live_date::text as go_live from delivery.project where key = ${input.projectKey} for update`);
    if (!p) throw notFound(`no project ${input.projectKey}`);
    const v = viewerOf(ctx);
    if (v) assertCan(v, MANAGE, { projectId: p.id as string });
    const before = (p.go_live as string | null) ?? null;
    if (before === input.goLiveDate) throw invalid(`${input.projectKey} already has that go-live date`);
    await tx.execute(sql`update delivery.project set go_live_date = ${input.goLiveDate} where id = ${p.id}`);
    return { result: { projectKey: input.projectKey, goLiveDate: input.goLiveDate }, resourceId: p.id as string, before: { goLiveDate: before }, after: { goLiveDate: input.goLiveDate } };
  },
});
