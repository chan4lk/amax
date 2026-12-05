import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { createProject, createRelease, recordDeployment } from "../server/services";
import { recentlyCompleted } from "../server/completed";
import { deliveryOverview } from "../server/overview";
import { mcpTools } from "../mcp";
import { OPEN, releaseDb } from "./release-db";

// 162: the Overall summary's recently completed releases, newest first, on active projects, with who released each
// and, for a completed Prod release, its PROD release note to export.
describe.skipIf(!hasDb)("162 recently completed releases (Postgres)", () => {
  let db: Awaited<ReturnType<typeof releaseDb>>;
  const complete = async (projectKey: string, version: string, category: "prod" | "uat", ctx = db.admin()) => {
    const r = await createRelease(db.admin(), { ...OPEN, projectKey, version, category });
    await recordDeployment(ctx, { projectKey, version, environment: category === "prod" ? "Prod" : "UAT" });
    return r;
  };
  beforeAll(async () => {
    db = await releaseDb();
    await createProject(db.admin(), { key: "OLD", name: "Old project", client: "x", billing: "internal" });
    for (const v of ["p1", "p2", "p3", "p4"]) await complete("RTK", v, "prod");
    const agent = { ...db.admin(), actor: { ...db.admin().actor, id: "agent:Claude" }, onBehalfOf: `user:${db.sahan.userId}` };
    await complete("RTK", "p5", "prod", agent as never);
    await complete("RTK", "u1", "uat");
    // Completed last, so it would lead the list if a closed project's releases weren't left out.
    await complete("OLD", "o1", "prod");
    await db.t.owner`update delivery.project set status = 'closed' where key = 'OLD'`;
  }, 180_000);
  afterAll(() => db?.t.drop());

  it("AC3 the five newest on active projects, newest first, each with its day and who recorded the completing deployment", async () => {
    const list = await recentlyCompleted(db.sahan);
    expect(list.map((r) => `${r.projectName} ${r.version}`)).toEqual(["Release tracking u1", "Release tracking p5", "Release tracking p4", "Release tracking p3", "Release tracking p2"]);
    expect(list[0].day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(list.map((r) => [r.by, r.agent])).toEqual([[db.sahan.name, false], [`Claude for ${db.sahan.name}`, true], [db.sahan.name, false], [db.sahan.name, false], [db.sahan.name, false]]);
    const part = await deliveryOverview(db.sahan);
    const rows = part.waiting!.filter((w) => w.group === "release");
    expect(rows.map((w) => [w.title, w.pin.tool, w.pin.args])).toEqual(list.map((r) => [`${r.projectName} ${r.version}`, "get_release", { releaseId: r.id }]));
    // 163 AC-5: each row reads "Completed <day>", who released it is its own item (marked when an agent), and the group
    // links to the completed releases.
    expect([rows[1].detail, rows[1].raisedBy, rows[1].agent]).toEqual([`Completed ${new Date(`${list[1].day}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`, `Claude for ${db.sahan.name}`, true]);
    expect(part.groups![0].href).toBe("/delivery/releases?status=completed");
  });

  // Review round 1: the group's pin reads the rows the card shows, not every completed release.
  const tool = (name: string) => mcpTools.find((t) => t.name === name)!;
  it.each([
    ["the same releases, in the same order", (shown: string[], pinned: string[]) => expect(pinned).toEqual(shown)],
    ["no closed project's release, though one completed last", (shown: string[], pinned: string[]) => expect([...shown, ...pinned].some((t) => t.startsWith("Old project"))).toBe(false)],
    ["at most five", (shown: string[], pinned: string[]) => expect([shown.length, pinned.length]).toEqual([5, 5])],
  ])("AC3 the group's pin, list_recent_releases, gives %s", async (_n, check) => {
    const part = await deliveryOverview(db.sahan);
    const pin = part.groups!.find((g) => g.group === "release")!.pin;
    expect(pin).toEqual({ label: "Recently completed releases", tool: "list_recent_releases", args: {} });
    const pinned = (await tool(pin.tool).run(db.sahan as never, pin.args as never, "mcp")) as { projectName: string; version: string }[];
    check(part.waiting!.filter((w) => w.group === "release").map((w) => w.title), pinned.map((r) => `${r.projectName} ${r.version}`));
    expect(tool(pin.tool).pin).toBe("view");
  });

  it("AC4 a completed Prod release exports its PROD note; a UAT release offers none", async () => {
    const [uat, prod] = await recentlyCompleted(db.sahan);
    expect([uat.version, uat.download]).toEqual(["u1", null]);
    expect([prod.version, prod.download]).toEqual(["p5", `/api/delivery/releases/${prod.id}/note?env=prod`]);
  });
});
