import type { CardField } from "@amax/core";
import { matchesAnywhere } from "@amax/core/form-match";
import type { PickItem } from "./PickList";

type Pick = Extract<CardField, { kind: "pick" }>;

export function pickItems(field: Pick, text: string): PickItem[] {
  const query = text.trim();
  const found = field.options.filter((o) => matchesAnywhere(o.label, query));
  const exact = field.options.some((o) => o.label.toLowerCase() === query.toLowerCase());
  if (!field.add) return found;
  const label = query && !exact ? `${field.add}: “${query}”` : field.add;
  return [...found, { value: query, label, adds: true }];
}
