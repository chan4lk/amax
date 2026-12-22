import type { CardField, CardForm } from "@amax/core";
import { addMonths, isDate } from "@amax/core/form-dates";

type Values = Record<string, string>;
type DateField = Extract<CardField, { kind: "date" }>;

export const monthsKey = (name: string) => `${name}~months`;

const dates = (form: CardForm) => form.fields.filter((f): f is DateField => f.kind === "date");

const counted = (f: DateField, values: Values) => {
  const months = Number(values[monthsKey(f.name)]);
  return f.from && months ? addMonths(values[f.from] ?? "", months) ?? "" : values[f.name] ?? "";
};

export function startDates(form: CardForm, values: Values): Values {
  const next = { ...values };
  for (const f of dates(form)) {
    if (f.months && !next[f.name]) next[monthsKey(f.name)] = String(f.months);
    next[f.name] = counted(f, next);
  }
  return next;
}

export function followDates(form: CardForm, values: Values, changed: string): Values {
  const next = { ...values };
  for (const f of dates(form)) {
    if (changed === f.name) next[monthsKey(f.name)] = "";
    else if (changed === f.from || changed === monthsKey(f.name)) next[f.name] = counted(f, next);
  }
  return next;
}

export function dateError(f: DateField, values: Values, fromLabel?: string): string | undefined {
  const value = values[f.name] ?? "";
  if (value && !isDate(value)) return "Enter a real date, like 2027-01-05.";
  const start = f.from ? values[f.from] ?? "" : "";
  if (value && isDate(start) && value <= start) return `Pick a date after the ${(fromLabel ?? "start date").toLowerCase()}.`;
  return undefined;
}
