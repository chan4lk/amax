import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Viewer } from "@amax/auth";
import type { ModuleManifest } from "@amax/core";
import type { Registry } from "@amax/mcp";
import hr from "@amax/hr/module";
import { pageInfo, type PageInfo } from "../lib/page-context";
import { Suggestions } from "../components/chat/Suggestions";
import { Welcome, welcomeText } from "../components/chat/Welcome";

const tools = (names: string[]) => ({ toolsFor: () => names.map((name) => ({ name })) }) as unknown as Registry;
const viewer = { userId: "u1" } as unknown as Viewer;
const time: PageInfo = { module: "time", page: "Team time", label: "Team time", params: {}, suggestions: [] };

describe("209 chat welcome", () => {
  it("AC-1 the welcome reads pill, intro, then Try asking me and the chips; People has its own text, other pages their title, no page amax", async () => {
    const people = await pageInfo([hr as ModuleManifest], tools(["add_person", "people_lists"]), viewer, "/hr");
    const html = renderToStaticMarkup(createElement(Welcome, { page: people, open: false, chips: createElement("ul", null, "chips") }));
    expect(html.indexOf("People assistant")).toBeLessThan(html.indexOf("Your friendly People assistant. Ask me anything about your team, joiners, probation and more."));
    expect(html.indexOf("probation and more.")).toBeLessThan(html.indexOf("Try asking me…"));
    expect(html.indexOf("Try asking me…")).toBeLessThan(html.indexOf("<ul>chips</ul>"));
    expect(welcomeText(time)).toMatchObject({ assistant: "Team time assistant", intro: "Ask me anything about Team time." });
    expect(welcomeText(null)).toMatchObject({ assistant: "amax", intro: "Ask me anything." });
  });

  it("AC-5 the chips are pageInfo's, in order, then What can you help me do here?, each with an icon, for the viewer's tools only", async () => {
    const maya = await pageInfo([hr as ModuleManifest], tools(["add_person", "people_lists"]), viewer, "/hr");
    const pm = await pageInfo([hr as ModuleManifest], tools(["people_lists"]), viewer, "/hr");
    const html = renderToStaticMarkup(createElement(Suggestions, { items: maya?.suggestions ?? [], onPick: () => {} }));
    const labels = [...html.matchAll(/<\/svg>([^<]+)<\/button>/g)].map((m) => m[1].replace("&#x27;", "'"));
    expect(labels).toEqual(["Add a person", "Whose probation ends this month?", "Show this quarter's joiners", "Who reports to me?", "What can you help me do here?"]);
    expect([...html.matchAll(/data-icon="([^"]+)"/g)].map((m) => m[1])).toEqual(["add-person", "calendar", "chart", "person", "sparkle"]);
    expect(html).toContain('aria-label="Suggestions for this page"');
    expect(pm?.suggestions.map((s) => s.label)).not.toContain("Add a person");
  });

  it("AC-8 the input asks about the page: your people on People, the page title elsewhere, anything with no page", async () => {
    const people = await pageInfo([hr as ModuleManifest], tools([]), viewer, "/hr");
    expect([people, time, null].map((p) => welcomeText(p).placeholder)).toEqual(["Ask amax anything about your people…", "Ask amax anything about Team time…", "Ask amax anything…"]);
  });
});
