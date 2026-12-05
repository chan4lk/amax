import type { FileOffer } from "@amax/core";
import { offersOf, type RegisteredTool } from "@amax/mcp";
import { pinKey, type Pin } from "./pins";

/** 159: one read call a turn made that the viewer was allowed to make: the tool, its input and what it returned. */
export type TurnRead = { tool: RegisteredTool; input: Record<string, unknown>; result: unknown };
/** `downloads`: files the turn's reads serve. `pinOffers`: up to 3 records they read, newest read first, none already pinned. */
export type TurnOffers = { downloads: FileOffer[]; pinOffers: Pin[] };

export const PIN_OFFERS = 3;

export function turnOffers(reads: TurnRead[], pinned: Pin[]): TurnOffers {
  const offered = [...reads].reverse().map((r) => offersOf(r.tool, r.result, r.input));
  const seen = new Set(pinned.map(pinKey));
  const pinOffers = offered.flatMap((o) => o.pins).filter((p) => !seen.has(pinKey(p)) && Boolean(seen.add(pinKey(p)))).slice(0, PIN_OFFERS);
  const hrefs = new Set<string>();
  const downloads = offered.flatMap((o) => o.files).filter((f) => !hrefs.has(f.href) && Boolean(hrefs.add(f.href)));
  return { downloads, pinOffers };
}
