import type { ProposalType } from "../contracts";

// A type-only import: this file is bundled into the plugin's reader, which mustn't pull in contracts.ts at run time.
const TYPES: readonly ProposalType[] = ["feature", "fix"];
const AROUND = /^[`"'*_,;:.!?()[\]<>]+|[`"'*_,;:.!?()[\]<>]+$/g;

/**
 * 206 AC-2: a change's `**Type:**` header line (before the first `## ` section), read the way the Owner line is
 * (owner-line.ts): the first word after the label, any case, with markup and punctuation around it dropped. A missing
 * line is a feature. Any other word is a feature too, and `unknown` keeps what was written so the sync can name it.
 */
export function typeFromHeader(change: string): { type: ProposalType; unknown: string | null } {
  const header = change.split(/^## /m)[0];
  const at = header.indexOf("**Type:**");
  if (at < 0) return { type: "feature", unknown: null };
  const word = header.slice(at + "**Type:**".length).split("\n")[0].split("·")[0].trim().split(/\s+/)[0] ?? "";
  const value = word.replace(AROUND, "").toLowerCase();
  if ((TYPES as readonly string[]).includes(value)) return { type: value as ProposalType, unknown: null };
  return { type: "feature", unknown: value || "(empty)" };
}

/** 206 AC-2: what the sync says about a Type value it didn't recognise; the CLI, CI and the plugin all print it. */
export const typeNotes = (records: readonly { dir: string; typeUnknown?: string | null }[]) =>
  records.filter((r) => r.typeUnknown).map((r) => `${r.dir}: Type "${r.typeUnknown}" isn't feature or fix, so it syncs as a feature`);
