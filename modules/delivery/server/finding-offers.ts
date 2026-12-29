import { can, type Viewer } from "@amax/auth";
import { CLOSE } from "./finding-state";
import { getFinding } from "./findings";
import type { Offer } from "./pin-offers";

export async function findingOffers(v: Viewer, a: Record<string, unknown>): Promise<Offer[]> {
  if (typeof a.findingId !== "string" || !can(v, "delivery:read")) return [];
  const f = await getFinding(v, { findingId: a.findingId });
  if (!f || f.withdrawn || f.state === "resolved" || !can(v, CLOSE, { projectId: f.projectId })) return [];
  return f.state === "open" ? [{ label: `Close ${f.ref}`, prompt: `Close finding ${f.ref}. Reason: `, tool: "close_finding" }] : [{ label: `Reopen ${f.ref}`, prompt: `Reopen finding ${f.ref}`, tool: "reopen_finding" }];
}
