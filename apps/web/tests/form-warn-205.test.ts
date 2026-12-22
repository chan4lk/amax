import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CardForm as Form } from "@amax/core";
import { CardForm } from "../components/chat/CardForm";
import { FormReview } from "../components/chat/FormReview";
import { checkResultOf, refusalOf } from "../components/chat/form-values";

const warn = { field: "name", message: "Nimal Silva is already in People (Tech lead, Engineering). Check this is someone new." };
const form: Form = { review: { title: "Add {name}?" }, fields: [{ name: "name", label: "Name", kind: "text" }, { name: "title", label: "Role", kind: "text" }] };
const shown = `⚠ ${warn.message}`;

describe("205 the same-name warning", () => {
  it("AC5 shows under Name on the card, survives other checks, and sits above Confirm on the summary", () => {
    const card = renderToStaticMarkup(createElement(CardForm, { form, values: { name: "Nimal Silva", title: "" }, check: { warn }, verified: true, disabled: false, onValue: () => {} }));
    expect(card.indexOf(shown)).toBeGreaterThan(card.indexOf("Nimal Silva\""));
    expect(card.indexOf(shown)).toBeLessThan(card.indexOf(">Role<"));
    expect(checkResultOf({ note: "Links to Nimal's sign-in", warn }).check).toEqual({ warn });
    expect(checkResultOf({ field: "title", message: "Enter their role", warn }).check.warn).toEqual(warn);
    expect(refusalOf({ ...form, warn }).check).toEqual({ warn });
    const summary = renderToStaticMarkup(createElement(FormReview, { title: "Add Nimal Silva?", lines: [{ label: "Name", value: "Nimal Silva" }], warning: warn.message, busy: false, onEdit: () => {}, onCancel: () => {}, onConfirm: () => {} }));
    expect(summary.indexOf(shown)).toBeGreaterThan(-1);
    expect(summary.indexOf(shown)).toBeLessThan(summary.indexOf(">Confirm</button>"));
  });
});
