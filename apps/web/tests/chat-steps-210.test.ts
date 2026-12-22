import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AnswerBubble, AskBubble } from "../components/chat/ChatBubbles";
import { DateOptions } from "../components/chat/DateOptions";
import { DoneCard } from "../components/chat/DoneCard";
import { OptionCards } from "../components/chat/OptionCards";

const parts = ["ChatBubbles", "OptionCards", "DateOptions", "DoneCard"];
const css = readFileSync(new URL("../../../packages/ui/src/styles/chat-steps.css", import.meta.url), "utf8");
const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
const none = () => {};

describe("210 shared step parts", () => {
  it("AC-9 every part takes its words from the caller and has no HR words of its own", () => {
    for (const p of parts) expect(readFileSync(new URL(`../components/chat/${p}.tsx`, import.meta.url), "utf8")).not.toMatch(/person|probation|contract|HR\b|employee/i);
    expect(html(createElement(AskBubble, { step: "2 of 5", children: "When does it start?" }))).toMatch(/2 of 5[\s\S]*When does it start\?/);
    expect(html(createElement(AnswerBubble, { label: "Plan", value: "Six weeks" }))).toContain("Six weeks");
    const done = html(createElement(DoneCard, { title: "Done!", name: "Test Name", line: "The line." }));
    expect(done.match(/The line\./g)).toHaveLength(1);
    const dates = html(createElement(DateOptions, { legend: "Ends", options: [{ value: "3", label: "3 months" }], value: "3", other: "Other (custom)", date: "", dateLabel: "End date", note: "Ends on 1 Jan", pills: true, onPick: none, onDate: none }));
    expect(dates).toMatch(/3 months[\s\S]*Other \(custom\)[\s\S]*Ends on 1 Jan/);
  });

  it("AC-10 a labelled radio group, a disabled option read as unavailable with its badge, and motion only without reduced motion", () => {
    const opts = html(createElement(OptionCards, { legend: "How to start", value: "", onChange: none,
      options: [{ value: "upload", label: "Upload a document", soon: "Coming soon" }, { value: "manual", label: "Enter details manually", hint: "Answer a few questions" }] }));
    expect(opts).toMatch(/<fieldset[^>]*><legend[^>]*>How to start<\/legend>/);
    expect(opts).toMatch(/<input type="radio" disabled="" aria-disabled="true"[^>]*value="upload"[\s\S]*Upload a document[\s\S]*Coming soon/);
    expect(opts).not.toMatch(/value="manual"[^>]*disabled/);
    expect(css).toMatch(/:focus-visible/);
    expect(css).toMatch(/@media \(prefers-reduced-motion:no-preference\)\{[\s\S]*animation/);
    expect(css.split("@media")[0]).not.toMatch(/animation:/);
    expect(css).toMatch(/\.c-input textarea:placeholder-shown\{white-space:nowrap;overflow:hidden;text-overflow:ellipsis\}/);
  });
});
