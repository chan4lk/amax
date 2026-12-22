import type { CardField, CardForm } from "@amax/core";
import { shownFields } from "./form-when";

export type Stage = "start" | "ask" | "form" | "summary";
export type Press = "add" | "edit" | "fill" | "cancel" | "confirm";
export type Step = { stage: Stage; send?: "confirm" | "cancel" };

export function press(form: CardForm, stage: Stage, button: Press): Step {
  if (button === "cancel") return { stage, send: "cancel" };
  if (button === "edit" || button === "fill") return { stage: "form" };
  if (button === "add" && form.review && stage !== "summary") return { stage: "summary" };
  return { stage, send: "confirm" };
}

export const longDate = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
};

function shownValue(f: CardField, value: string): string {
  if (f.kind === "date") return longDate(value);
  if (f.kind === "chips" || f.kind === "pick") {
    const o = f.options.find((x) => x.value === value);
    if (!o) return value;
    return "detail" in o && o.detail ? `${o.label} · ${o.detail}` : o.label;
  }
  return value;
}

export const reviewLines = (form: CardForm, values: Record<string, string>) => shownFields(form, values)
  .map((f) => ({ label: f.label, value: values[f.name]?.trim() ? shownValue(f, values[f.name].trim()) : "" }));

export const summaryLines = (form: CardForm, values: Record<string, string>) => shownFields(form, values)
  .filter((f) => values[f.name]?.trim())
  .map((f) => ({ label: f.label, value: shownValue(f, values[f.name].trim()) }));
