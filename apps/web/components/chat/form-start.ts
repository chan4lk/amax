import type { CardField } from "@amax/core";

const open = (f: CardField) => (f.kind === "chips" && Boolean(f.other)) || (f.kind === "pick" && (Boolean(f.free) || Boolean(f.add)));

export function startOf(f: CardField, given: unknown) {
  if ((f.kind !== "chips" && f.kind !== "pick") || given === undefined) return given ?? f.value;
  const listed = (v: unknown) => f.options.some((o) => o.value === String(v));
  if (listed(given) || open(f)) return given;
  return f.value && listed(f.value) ? f.value : "";
}
