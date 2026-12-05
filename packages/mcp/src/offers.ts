import type { PinnedRecord, ToolOffers } from "@amax/core";
import { inApp } from "@amax/core/in-app";
import { pinArgs, type RegisteredTool } from "./registry";

/**
 * 159: what one read call offers in chat. A tool's own `offers` wins; otherwise a record pin spec offers that record's
 * pin, by its id, but only when the id alone is a valid input (review round 1: `get_proposal_event` also needs its
 * `line`, so an id-only pin couldn't be read). A file whose href isn't an in-app path is dropped, so a result can never
 * offer a link off amax.
 */
export function offersOf(t: Pick<RegisteredTool, "name" | "scope" | "pin" | "offers" | "input">, result: unknown, input: Record<string, unknown>): Required<ToolOffers> {
  if (t.scope !== "read") return { files: [], pins: [] };
  if (t.offers) {
    const o = (t.offers as (r: unknown, i: unknown) => ToolOffers)(result, input);
    return { files: (o.files ?? []).filter((f) => inApp(f.href)), pins: o.pins ?? [] };
  }
  if (!t.pin || t.pin === "view") return { files: [], pins: [] };
  const rec = (t.pin.of as (r: unknown) => PinnedRecord | null)(result);
  const args = rec ? pinArgs(t.pin, rec.id, input) : null;
  return { files: [], pins: rec && args && t.input.safeParse(args).success ? [{ label: rec.label, tool: t.name, args }] : [] };
}
