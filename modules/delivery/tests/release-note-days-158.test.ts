import { readFileSync } from "node:fs";
import PizZip from "pizzip";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { RELEASE_NOTE_TEMPLATE } from "../templates/release-note-templates";
import { createRelease, recordDeployment } from "../server/services";
import { noteContext, noteDeployments, releaseNoteOf } from "../server/release-note";
import { getRelease } from "../server/queries";
import { categoriesOf } from "../server/release-tracking";
import { dayLabel } from "../server/release-status";
import { OPEN, releaseDb, T } from "./release-db";

const dayIn = (zone: string, at: string) => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(at));

// Review round 1: the template ships in the bundle (no file reads at run time), so the bundled bytes must be the .docx.
it("158 AC-1 the bundled template is templates/release-note.docx (run templates/build.mjs after editing it)", () => {
  const docx = readFileSync(new URL("../templates/release-note.docx", import.meta.url));
  expect(Buffer.from(RELEASE_NOTE_TEMPLATE, "base64").equals(docx)).toBe(true);
  // One plain template for every workspace (Q6): no vendor's name, contacts, addresses, logos or SharePoint parts.
  const zip = new PizZip(docx);
  const parts = Object.keys(zip.files).filter((n) => /\.(xml|rels)$/.test(n)).map((n) => zip.file(n)!.asText()).join(" ");
  expect(parts).not.toMatch(/bistec|Jayathilake|York St|681 014|https?:\/\/(?!schemas\.|purl\.org)/i);
  expect(Object.keys(zip.files).filter((n) => /^(word\/media|customXml|word\/webextensions)\//.test(n))).toEqual([]);
});

// Review round 1: a note lists the deployments to the environments release tracking says complete its category.
const ENVS = [{ name: "Dev", isProd: false }, { name: "uat", isProd: false }, { name: "UAT 2", isProd: false }, { name: "Live", isProd: true }, { name: "Prod", isProd: false }];
it.each([["uat", ["uat"]], ["prod", ["Live"]]] as const)("158 AC-3 a %s note lists the environments that complete that category", (env, names) => {
  const history = ENVS.map((e) => ({ environment: e.name, status: "deployed", at: "2026-11-02T10:00:00Z", voidedAt: null, recordedBy: "x" }));
  expect(noteDeployments(history, ENVS, env).map((d) => d.environment)).toEqual(names);
  expect(ENVS.filter((e) => categoriesOf(e.name, e.isProd).includes(env)).map((e) => e.name)).toEqual(names);
});

describe.skipIf(!hasDb)("158 a release note's days follow Delivery's clock and the entity zone (Postgres)", () => {
  let db: Awaited<ReturnType<typeof releaseDb>>;
  let entity: string;
  beforeAll(async () => {
    db = await releaseDb();
    entity = (await db.t.owner`select id from core.legal_entity where tenant_id = ${T} limit 1`)[0].id as string;
    await db.t.owner`insert into delivery.clock_pin (tenant_id, today) values (${T}, '2026-10-16')`;
  }, 120_000);
  afterAll(() => db?.t.drop());

  // Kiritimati and Pago Pago are 25 hours apart, so a UTC-day rule would show the wrong day in at least one of them.
  it.each(["Pacific/Kiritimati", "Pacific/Pago_Pago"])("AC-3 in %s: prepared on the pinned day and deployed on the day, both in the zone release status uses", async (zone) => {
    await db.t.owner`insert into workflows.entity_zone (legal_entity_id, tenant_id, timezone) values (${entity}, ${T}, ${zone}) on conflict (legal_entity_id) do update set timezone = excluded.timezone`;
    await db.t.owner`update delivery.project set legal_entity_id = ${entity} where key = 'RTK'`;
    const version = `z-${zone.replace(/\W+/g, "-")}`;
    await createRelease(db.admin(), { ...OPEN, projectKey: "RTK", version });
    await recordDeployment(db.admin(), { projectKey: "RTK", version, environment: "UAT" });
    const note = (await releaseNoteOf(db.maya, { projectKey: "RTK", version }, "uat"))!;
    const at = note.fields && (await db.t.owner`select d.at from delivery.deployment d join delivery.release r on r.id = d.release_id where r.version = ${version}`)[0].at as Date;
    const day = dayLabel(dayIn(zone, at!.toISOString()));
    // The pinned "today" read in the project's zone, as release status reads it (statusAt: releaseDay(zone, clockOf)).
    const prepared = dayLabel(dayIn(zone, "2026-10-16T15:00:00Z"));
    expect(note.fields).toMatchObject({ preparedOn: prepared, date: day, deployments: [{ environment: "UAT", date: day }] });
  });

  // Review round 4 (B1): the note's environments and days come through the release's id, so a project key renamed after
  // getRelease read it loses neither, and "no environments" never stands in for a missed lookup.
  it.each([
    ["the key unchanged", "RTK", true],
    ["the key renamed after getRelease", "RTKRENAMED", true],
    ["the release gone", "RTK", false],
  ] as const)("R4 with %s, the note reads the project's environments and days or nothing", async (_n, key, exists) => {
    const version = `ctx-${key}-${exists}`;
    await createRelease(db.admin(), { ...OPEN, projectKey: "RTK", version });
    const r = (await getRelease(db.maya, "RTK", version))!;
    await db.t.owner`update delivery.project set key = ${key} where key = 'RTK'`;
    try {
      const ctx = await noteContext(db.maya, exists ? r : { ...r, id: crypto.randomUUID() });
      if (!exists) return expect(ctx).toBeNull();
      expect(ctx!.envs.map((e) => e.name)).toContain("UAT");
      expect(ctx!.days.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    } finally {
      await db.t.owner`update delivery.project set key = 'RTK' where key = ${key}`;
    }
  });
});
