import type { CardField, CardForm } from "@amax/core";

type Values = Record<string, string>;

export const isShown = (f: CardField, values: Values) => !("when" in f && f.when) || values[f.when.field] === f.when.value;

export const shownFields = (form: CardForm, values: Values) => form.fields.filter((f) => isShown(f, values));

export const missingRequired = (form: CardForm, values: Values) =>
  shownFields(form, values).some((f) => form.required?.includes(f.name) && !values[f.name]?.trim());
