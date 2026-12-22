import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CardForm } from "@amax/core";
import { CHECK_FAILED } from "@amax/chat/field-check";
import { FormConfirm } from "../components/chat/FormConfirm";
import { checkResultOf } from "../components/chat/form-values";
import { readPage } from "../components/chat/page-read";
import { closesDrawer } from "../components/chat/chat-keys";

const WARN = { field: "name", message: "Someone named Maya is already in HR." };
const noWait = async () => {};
const form = (extra: Partial<CardForm> = {}): CardForm => ({
  fields: [{ name: "name", label: "Name", kind: "text" }, { name: "title", label: "Role", kind: "text" }],
  required: ["name", "title"], review: { title: "Add {name}?", button: "Add person" }, ask: { open: true, questions: {} }, ...extra });
const found = () => form({ ask: { open: true, questions: {}, status: { name: "found", title: "found" } } });
const html = (f: CardForm, input: Record<string, unknown>, note?: string, field?: string) => renderToStaticMarkup(createElement(FormConfirm, {
  form: f, input, fallback: "Confirm", busy: false, note, field, onConfirm: () => {}, onEdit: () => {}, onCancel: () => {}, onCheck: async () => ({}) }));

describe("210 review round", () => {
  it.each([
    ["a check that couldn't run", CHECK_FAILED],
    ["a timeout", { message: "Took too long.", transient: true }],
    ["a dropped connection", { transient: true }],
  ])("%s keeps the same-name warning", (_name, result) => {
    expect(checkResultOf(result, { warn: WARN }).check).toEqual({ warn: WARN });
  });

  it.each([
    ["every try fails", 4, 1, 0],
    ["the last try works", 3, 0, 1],
    ["the first try works", 0, 0, 1],
  ])("readPage when %s: failed %#", async (_name, fails, failed, applied) => {
    let n = 0, f = 0, a = 0;
    await readPage(async () => { n += 1; if (n <= fails) throw new Error("down"); return n; }, () => { a += 1; }, () => true, noWait, () => { f += 1; });
    expect([f, a]).toEqual([failed, applied]);
  });

  it.each([
    [{ key: "Escape", defaultPrevented: false }, true],
    [{ key: "Escape", defaultPrevented: true }, false],
    [{ key: "Enter", defaultPrevented: false }, false],
  ])("closesDrawer %j", (e, closes) => expect(closesDrawer(e)).toBe(closes));

  it.each([
    ["a refusal for a field not on the card, on a question", form(), {}, "Region has no time zone", "entity"],
    ["the card's info note, on a question", form({ note: "Links to Maya's sign-in" }), {}, undefined, undefined],
    ["a refusal on the summary", found(), { name: "Maya", title: "QA" }, "Region has no time zone", "entity"],
  ])("shows %s", (_name, f, input, note, field) => {
    expect(html(f, input, note, field)).toContain(note ?? "Links to Maya&#x27;s sign-in");
  });

  it("blocks Add person on the summary while a refusal is open", () => {
    expect(html(found(), { name: "Maya", title: "QA" }, "Pick a region", "name")).toMatch(/<button class="btn-continue" type="button" disabled="">Add person/);
  });
});
