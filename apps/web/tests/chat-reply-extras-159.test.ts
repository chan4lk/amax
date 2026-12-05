import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReplyExtras } from "../components/chat/ReplyExtras";

const R = "6f1c9a52-3d0e-4b7a-9a51-0c2b8e7d4f10";
const download = { href: `/api/delivery/releases/${R}/note?env=prod`, label: "Download PROD .docx", name: "Download PROD .docx release note for v0.12.0" };
const release = { label: "Orbit Notes v0.12.0", tool: "get_release", args: { releaseId: R } };
const note = { label: "PROD release note · Orbit Notes v0.12.0", tool: "get_release_note", args: { releaseId: R, env: "prod" } };
const html = (props: Parameters<typeof ReplyExtras>[0]) => renderToStaticMarkup(createElement(ReplyExtras, props));

// 159: what an amax reply shows under its text, from the tools' results.
describe("159 reply extras", () => {
  it("AC1 a served file is a download link with its accessible name; one off amax isn't shown", () => {
    const out = html({ downloads: [download, { href: "https://evil.test/x", label: "Evil", name: "Evil" }], pinned: [], live: true });
    expect(out).toContain(`<a class="btn sm primary" href="/api/delivery/releases/${R}/note?env=prod" download="" aria-label="Download PROD .docx release note for v0.12.0">Download PROD .docx</a>`);
    expect(out).not.toContain("evil.test");
  });

  it("AC4 AC5 pin chips name their record, skip what's pinned, and go once the next message is sent", () => {
    const out = html({ pinOffers: [release, note], pinned: [note], live: true });
    expect(out).toContain('role="group" aria-label="Suggested pins"');
    expect(out).toContain('aria-label="Pin Orbit Notes v0.12.0 to chat"');
    expect(out).toContain("Pin Orbit Notes v0.12.0");
    expect(out).not.toContain("Pin PROD release note");
    expect(html({ pinOffers: [release], pinned: [], live: false })).toBe("");
  });
});
