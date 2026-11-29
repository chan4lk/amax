import type { ProjectRef } from "@amax/delivery/contracts";
import { KIND_LABELS, type ContractRef } from "@amax/finance/contracts";
import type { InsightInput } from "./write";

export function commercialRisk(p: ProjectRef, c: ContractRef, today: string): InsightInput | null {
  const value = Number(c.value);
  if (!(value > 0)) return null;
  const invoiced = Math.min(100, Math.max(0, Math.round((Number(c.invoiced) / value) * 100))), left = 100 - invoiced;
  return {
    kind: "risk", key: `risk:commercial:${p.key}`, title: p.name, body: `${invoiced}% invoiced. ${left}% still to invoice.`, confidence: "high", asOf: today,
    scope: p.legalEntityId, needs: "finance:read",
    data: { tab: "commercial", percent: invoiced, invoiced, left, kind: KIND_LABELS[c.kind], due: KIND_LABELS[c.kind], action: "Ask amax", project: p.key },
    sources: [{ label: "the contract and invoices in Finance", evidenceRef: "/finance" }],
  };
}
