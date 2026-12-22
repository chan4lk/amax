import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CardField, CardForm } from "@amax/core";
import { FormDate } from "../components/chat/FormDate";
import { monthsKey } from "../components/chat/form-dates";
import { startValues, withValue } from "../components/chat/form-values";

type DateField = Extract<CardField, { kind: "date" }>;
const start: DateField = { name: "joinedOn", label: "Start date", kind: "date", chips: [{ label: "Today", value: "2026-12-06" }] };
const end: DateField = { name: "probationEndsOn", label: "Probation end date", kind: "date", from: "joinedOn", months: 6,
  chips: [{ label: "3 months", months: 3 }, { label: "6 months", months: 6 }, { label: "1 year", months: 12 }] };
const form: CardForm = { fields: [start, end] };
const set = (values: Record<string, string>, name: string, value: string) => withValue(form, values, new Set(), name, value);

describe("205 date fields", () => {
  it("AC4 month chips count from the start date, follow it, and give way to a typed date", () => {
    let v = startValues(form, { joinedOn: "2027-01-05" });
    expect(v.probationEndsOn).toBe("2027-07-05");
    v = set(v, "joinedOn", "2026-08-31");
    expect(v.probationEndsOn).toBe("2027-02-28");
    v = set(v, monthsKey("probationEndsOn"), "12");
    expect(v.probationEndsOn).toBe("2027-08-31");
    v = set(v, "probationEndsOn", "2027-03-15");
    v = set(v, "joinedOn", "2026-09-01");
    expect(v.probationEndsOn).toBe("2027-03-15");
  });

  it("AC5 a probation end on or before the start says what to fix under the field", () => {
    const html = renderToStaticMarkup(createElement(FormDate, { field: end, values: { joinedOn: "2027-01-05", probationEndsOn: "2027-01-05" },
      fromLabel: "Start date", disabled: false, onValue: () => {} }));
    expect(html).toContain('class="err"');
    expect(html).toContain("Pick a date after the start date.");
    expect(html).toContain('aria-invalid="true"');
  });
});
