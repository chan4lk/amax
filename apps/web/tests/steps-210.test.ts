import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CardField, CardForm } from "@amax/core";
import { addMonths } from "@amax/core/form-dates";
import { startChips } from "@amax/hr/server/add-person-options";
import { asking } from "../components/chat/ask-step";
import { FormChips } from "../components/chat/FormChips";
import { FormDate } from "../components/chat/FormDate";
import { dateError, startDates } from "../components/chat/form-dates";

type DateField = Extract<CardField, { kind: "date" }>;
const contract: Extract<CardField, { kind: "chips" }> = { name: "onProbation", label: "Contract type", kind: "chips", required: true, options: [
  { value: "no", label: "Permanent", hint: "A regular, ongoing role.", icon: "briefcase" }, { value: "yes", label: "Probation", hint: "A trial period before permanent employment.", icon: "clock" }] };
const start = (today: string): DateField => ({ name: "joinedOn", label: "Start date", kind: "date", chips: startChips(today), other: "Or choose a specific date" });
const length: DateField = { name: "probationEndsOn", label: "Probation end date", kind: "date", from: "joinedOn", months: 6, when: { field: "onProbation", value: "yes" },
  other: "Other (custom)", ends: "Probation ends on {date}", chips: [{ label: "3 months", months: 3 }, { label: "6 months", months: 6 }, { label: "1 year", months: 12 }] };
const text = (name: string): CardField => ({ name, label: name, kind: "text" });
const form: CardForm = { ask: { open: true, questions: {} }, fields: [text("name"), text("title"), text("department"), start("2026-12-14"), contract, length, text("manager"), text("entity")] };
const date = (field: DateField, values: Record<string, string>) => renderToStaticMarkup(createElement(FormDate, { field, values, disabled: false, asked: true, fromLabel: "Start date", onValue: () => {} }));

describe("210 contract, start date and probation length", () => {
  it("AC-4 contract type is a radio group of two cards with icons and descriptions; Probation adds the length question", () => {
    const html = renderToStaticMarkup(createElement(FormChips, { field: contract, value: "yes", disabled: false, onChange: () => {} }));
    expect(html).toMatch(/<fieldset class="cs-opts"><legend class="cs-sr">Contract type<\/legend>/);
    expect(html.match(/type="radio"/g)).toHaveLength(2);
    expect(html).toMatch(/class="cs-opt on"><input(?=[^>]*value="yes")(?=[^>]*checked)/);
    expect(html).toMatch(/A regular, ongoing role\.[\s\S]*A trial period before permanent employment\./);
    expect(html.match(/class="cs-ic"/g)).toHaveLength(2);
    expect(asking(form, { onProbation: "no" }, [])?.of).toBe(7);
    expect(asking(form, { onProbation: "yes" }, [])?.of).toBe(8);
  });

  it("AC-5 each start option shows its date worked out from the given today, with a picker for any other day", () => {
    const cases: [string, string[]][] = [["2026-12-12", ["12 Dec 2026", "14 Dec 2026", "1 Jan 2027"]], ["2026-12-14", ["14 Dec 2026", "21 Dec 2026", "1 Jan 2027"]],
      ["2027-01-31", ["31 Jan 2027", "1 Feb 2027", "1 Feb 2027"]], ["2026-12-31", ["31 Dec 2026", "4 Jan 2027", "1 Jan 2027"]]];
    for (const [today, want] of cases) {
      const html = date(start(today), {});
      expect(html).toMatch(new RegExp(`Today</b><small>\\(${want[0]}\\)[\\s\\S]*Next Monday</b><small>\\(${want[1]}\\)[\\s\\S]*1st of next month</b><small>\\(${want[2]}\\)`));
      expect(html).toContain("Or choose a specific date");
    }
    expect(dateError(start("2026-12-14"), { joinedOn: "2027-02-30" })).toBe("Enter a real date, like 2027-01-05.");
  });

  it("AC-6 probation length offers 3 months, 6 months by default, 1 year and Other, and says when it ends", () => {
    const values = startDates({ fields: [start("2026-12-14"), length] }, { joinedOn: "2026-12-14", onProbation: "yes" });
    expect(values.probationEndsOn).toBe("2027-06-14");
    const html = date(length, values);
    expect(html).toMatch(/3 months[\s\S]*class="cs-opt on"><input(?=[^>]*value="6")(?=[^>]*checked)[\s\S]*1 year[\s\S]*Other \(custom\)/);
    expect(html).toContain("Probation ends on <b>14 Jun 2027</b>");
    expect(startDates({ fields: [start("2026-08-31"), length] }, { joinedOn: "2026-08-31", onProbation: "yes" }).probationEndsOn).toBe(addMonths("2026-08-31", 6));
    expect(date(length, { joinedOn: "2026-12-14", probationEndsOn: "2026-12-01" })).toContain("Pick a date after the start date.");
  });
});
