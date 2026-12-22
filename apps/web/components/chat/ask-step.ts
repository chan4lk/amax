import type { CardField, CardForm } from "@amax/core";
import { shownFields } from "./form-when";
import type { Values } from "./form-values";
import type { Stage } from "./review-step";

export type Asking = { field: CardField; question: string; step: number; of: number; confirm: boolean };

const askOrder = (form: CardForm, values: Values) => {
  const optional = new Set(form.optional?.fields ?? []);
  const status = form.ask?.status ?? {};
  return shownFields(form, values).filter((f) => !optional.has(f.name) && status[f.name] !== "found");
};

export function asking(form: CardForm, values: Values, answered: readonly string[]): Asking | null {
  const order = askOrder(form, values);
  const field = order.find((f) => !answered.includes(f.name));
  if (!field) return null;
  return { field, question: form.ask?.questions[field.name] ?? field.label, step: order.indexOf(field) + 1, of: order.length,
    confirm: form.ask?.status?.[field.name] === "confirm" };
}

export function startStage(form: CardForm, values: Values): Stage {
  if (!form.ask?.open) return "form";
  if (form.ask.start) return "start";
  return asking(form, values, []) ? "ask" : "summary";
}
