type Logged = { kind: string; state?: string; action?: { id: string; tool: string; form?: unknown } };
type Field = { value: string; closest: (selector: string) => unknown; focus: (o?: FocusOptions) => void };

const LIVE = new Set(["open", "working"]);

export const openFormCard = (log: readonly Logged[], tool?: string): string | null =>
  log.find((e) => e.kind === "confirm" && LIVE.has(e.state ?? "") && e.action?.form && (!tool || e.action.tool === tool))?.action?.id ?? null;

export const FILLABLE = "input:not([type=hidden]):not([type=radio]):not([type=checkbox]):not([disabled]), textarea:not([disabled])";

export const firstEmpty = <F extends Field>(fields: Iterable<F>): F | null =>
  [...fields].find((f) => f.value.trim() === "" && !f.closest("[hidden]") && !f.closest("details:not([open])")) ?? null;
