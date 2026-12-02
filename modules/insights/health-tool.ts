import { z } from "zod";
import type { Viewer } from "@amax/auth";
import { HORIZONS } from "./contracts";
import { getHealth } from "./server/health";
import type { Health, Part } from "./server/health-types";

export const PARTS = ["delivery", "money", "utilisation", "over", "timesheets", "certifications", "spare", "attention", "coming"] as const;

export const healthInput = z.object({
  horizon: z.enum(HORIZONS).optional().describe("90d = the next 90 days (default), 12m = the next 12 months"),
  id: z.string().optional().describe("With part coming: one dated event, by its id"),
  part: z.enum(PARTS).optional().describe("Only one part of the health board: delivery, money, utilisation, over (over-allocated people), timesheets, certifications, spare (capacity by month), attention (the ranked list) or coming (dated events)"),
});

export const healthDescription = "The Insights health board as the viewer may see it: delivery health (projects on plan, behind or over plan for this month), money (ready to invoice, invoiced against contract value; only for people who may read finance), utilisation against the target, over-allocated people, timesheets still open, certifications expiring, spare capacity by month against the open pipeline, the ranked needs-attention list and the dated coming-up events. A PM gets their own projects and people; an Admin gets everyone. Every figure comes from its own module. show is the page path that shows the same figures.";

const only = (h: Health, part: Part) => {
  if (part === "delivery") return { delivery: h.delivery };
  if (part === "money") return { money: h.money };
  if (part === "spare") return { spare: h.spare };
  if (part === "attention") return { attention: h.attention };
  if (part === "coming") return { coming: h.coming };
  return { stat: h.stats.find((s) => s.key === part) ?? null };
};

export async function healthTool(v: Viewer, a: z.infer<typeof healthInput>) {
  const h = await getHealth(v, a.horizon);
  const show = `/insights${h.horizon === "90d" ? "" : `?horizon=${h.horizon}`}`;
  if (a.part === "coming" && a.id) return { show, today: h.today, scope: h.scope, coming: h.coming.filter((c) => c.id === a.id), note: h.coming.some((c) => c.id === a.id) ? undefined : "That event is not in this view's next 8 dated events (or it has passed)." };
  return a.part ? { show, today: h.today, scope: h.scope, ...only(h, a.part) } : { show, ...h };
}

export const showInput = z.object({ horizon: z.enum(HORIZONS).optional().describe("90d or 12m") });
export const showDescription = "Open the Insights page at a horizon so the user sees the health board on screen as well as in chat. Returns the page path and the headline counts.";

export async function showTool(v: Viewer, a: z.infer<typeof showInput>) {
  const h = await getHealth(v, a.horizon);
  return { show: `/insights${h.horizon === "90d" ? "" : `?horizon=${h.horizon}`}`, showing: h.scope === "all" ? "everyone you may see" : "your projects", needsAttention: h.attention.filter((r) => r.level !== "ok").length, projectsBehindOrTight: h.delivery.behind + h.delivery.tight };
}
