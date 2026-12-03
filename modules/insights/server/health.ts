import type { Viewer } from "@amax/auth";
import { listProjectRefs } from "@amax/delivery/contracts";
import type { Horizon } from "../contracts";
import { accessReview, backlog, certs, movers, roles } from "./health-attention";
import { delivery } from "./health-delivery";
import { money } from "./health-money";
import { overAllocated, spare, timesheets, utilisationStat } from "./health-people";
import { attentionRows, comingRows, type Pieces } from "./health-rows";
import { horizonMonths, wide } from "./health-scope";
import { statsOf } from "./health-stats";
import type { Health } from "./health-types";
import { read, settingsOf } from "./read";

export async function getHealth(v: Viewer, horizon: Horizon = "90d"): Promise<Health> {
  return read(v, async (tx) => {
    const { today } = await settingsOf(tx);
    const months = horizonMonths(today, horizon);
    const pieces: Pieces = {
      delivery: await delivery(tx, v, horizon),
      over: await overAllocated(tx, v, months),
      sheets: await timesheets(tx, v, today, horizon),
      certs: await certs(tx, v, today, horizon),
      review: await accessReview(tx, v, today),
      backlog: await backlog(tx, v),
      roles: await roles(tx, v),
      movers: await movers(tx, v, today),
    };
    const util = await utilisationStat(tx, v, today);
    const off = (label: string, gone: boolean) => (gone ? [`${label} isn't installed or isn't visible to you, so it is left out.`] : []);
    return {
      today, horizon, scope: wide(v) ? "all" : "mine", projects: wide(v) ? (await listProjectRefs(tx)).length : v.managedProjects.length,
      delivery: pieces.delivery, money: await money(tx, v), stats: statsOf(util, pieces, horizon, months), spare: await spare(tx, v, today, months),
      attention: attentionRows(pieces), coming: comingRows(pieces),
      notes: [...off("Delivery", pieces.delivery.state === "off"), ...off("Utilisation", !util), ...off("Certifications", !pieces.certs), ...off("Timesheets", !pieces.sheets)],
    };
  });
}
