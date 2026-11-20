import type { Tx } from "@amax/db";
import type { Viewer } from "@amax/auth";
import { hoursAgainstPlan } from "@amax/reports/contracts";
import type { Delivery, ProjectRow } from "./health-types";
import { installed } from "./read";

export async function delivery(tx: Tx, v: Viewer): Promise<Delivery> {
  if (!(await installed(tx, "reports.logged_hours"))) return { state: "off", rows: [], onPlan: 0, behind: 0, over: 0 };
  const plan = await hoursAgainstPlan(v);
  if (plan.state === "off") return { state: "off", rows: [], onPlan: 0, behind: 0, over: 0 };
  const rows: ProjectRow[] = plan.rows.filter((r) => r.planned > 0).map((r) => ({ id: r.projectId, name: r.name, planned: r.planned, logged: r.logged, drift: r.drift ?? 0, flag: r.flag }));
  const behind = rows.filter((r) => r.flag === "behind").length;
  const over = rows.filter((r) => r.flag === "over").length;
  return { state: "ok", rows, onPlan: rows.length - behind - over, behind, over };
}
