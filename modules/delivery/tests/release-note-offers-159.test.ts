import { describe, expect, it } from "vitest";
import { offersOf } from "@amax/mcp";
import { mcpTools } from "../mcp";

const tool = (name: string) => mcpTools.find((t) => t.name === name)!;
const release = { id: "6f1c9a52-3d0e-4b7a-9a51-0c2b8e7d4f10", projectKey: "ORB", projectName: "Orbit Notes", version: "v0.12.0" };
const note = (offered: boolean) => ({ release, env: "PROD", offered, reason: offered ? null : "A PROD release note is offered once the release is completed.",
  download: offered ? `/api/delivery/releases/${release.id}/note?env=prod` : null, filename: "Orbit Notes_PROD Release Note_v0.12.0.docx", fields: null });

describe("159 get_release_note offers", () => {
  it("AC1 an offered note offers its download, and pins for the release and the note", () => {
    const o = offersOf(tool("get_release_note"), note(true), { releaseId: release.id, env: "prod" });
    expect(o.files).toEqual([{ href: `/api/delivery/releases/${release.id}/note?env=prod`, label: "Download PROD .docx", name: "Download PROD .docx release note for v0.12.0" }]);
    expect(o.pins).toEqual([
      { label: "Orbit Notes v0.12.0", tool: "get_release", args: { releaseId: release.id } },
      { label: "PROD release note · Orbit Notes v0.12.0", tool: "get_release_note", args: { releaseId: release.id, env: "prod" } },
    ]);
  });

  it("AC2 a refused note offers no download, a missing one nothing, and a record tool its own pin", () => {
    expect(offersOf(tool("get_release_note"), note(false), { releaseId: release.id, env: "prod" })).toEqual({ files: [], pins: [{ label: "Orbit Notes v0.12.0", tool: "get_release", args: { releaseId: release.id } }] });
    expect(offersOf(tool("get_release_note"), null, { env: "prod" })).toEqual({ files: [], pins: [] });
    expect(offersOf({ ...tool("get_release_note"), offers: () => ({ files: [{ href: "https://evil.test/x", label: "x", name: "x" }, { href: "//evil.test", label: "y", name: "y" }] }) }, {}, {}).files).toEqual([]);
    expect(offersOf(tool("get_release"), { ...release, name: "Spring" }, { releaseId: release.id }).pins).toEqual([{ label: "Orbit Notes v0.12.0", tool: "get_release", args: { releaseId: release.id } }]);
  });
});
