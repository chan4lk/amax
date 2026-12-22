import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Markdown } from "../components/chat/Markdown";

const html = (text: string) => renderToStaticMarkup(createElement(Markdown, { text }));

describe("chat markdown links stay inside the app", () => {
  it.each([
    ["[People](/hr)", '<a href="/hr">People</a>'],
    ["[Maya](/hr/people/7?tab=1)", '<a href="/hr/people/7?tab=1">Maya</a>'],
  ])("links %s", (text, out) => expect(html(text)).toContain(out));

  it.each([["[x](//evil.test/a)"], ["[x](/\\evil.test)"], ["[x](//evil.test)"]])("shows %s as text, never a link", (text) => {
    expect(html(text)).not.toContain("<a");
    expect(html(text)).toContain(">x<");
  });
});
