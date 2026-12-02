import type { Tx } from "@amax/db";
import { canEver, type Viewer } from "@amax/auth";
import { listContractRefs, readyToInvoice } from "@amax/finance/contracts";
import type { Money } from "./health-types";
import { moduleOn } from "./health-scope";

export async function money(tx: Tx, v: Viewer): Promise<Money> {
  if (!canEver(v, "finance:read")) return { state: "hidden", ready: [], books: [] };
  if (!(await moduleOn(tx, "finance", "finance.contract"))) return { state: "off", ready: [], books: [] };
  const ready = (await readyToInvoice(tx, v)).map((r) => ({ currency: r.currency, total: Number(r.total) }));
  const books = new Map<string, { currency: string; value: number; invoiced: number }>();
  for (const c of await listContractRefs(tx, v)) {
    const b = books.get(c.currency) ?? { currency: c.currency, value: 0, invoiced: 0 };
    books.set(c.currency, { ...b, value: b.value + Number(c.value), invoiced: b.invoiced + Number(c.invoiced) });
  }
  return { state: "ok", ready, books: [...books.values()] };
}
