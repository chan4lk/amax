import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { proposeWrite } from "@amax/chat/engine";
import { hasDb } from "@amax/db/testdb";
import { createRegistry } from "@amax/mcp";
import delivery from "../module";
import { getFinding } from "../server/findings";
import { finding, reviewDb, reviewed, specRecord } from "./review-db";

const registry = createRegistry([delivery]);
const word = registry.all.find((t) => t.name === "word_finding")!;
const REFUSED = [
  ["Export fails in src/export/run.ts", /file or path/],
  ["Export fails under modules/delivery/server", /file or path/],
  ["Export fails when exportNotes() runs", /code/],
  ["Export fails when retry_count is 0", /code/],
  ["Export fails: `notes` is empty", /code/],
  ["Export crashes in Main.php", /file or path/],
  ["Export fails under C:\\notes\\export", /file or path/],
  ["Export fails under lib\\notes\\save", /file or path/],
  ["Export fails in server/notes", /file or path/],
  ["Export reads config.xml twice", /file or path/],
  ["Export ignores the .env settings", /file or path/],
  ["Export fails in a.ts", /file or path/],
  ["Export can't open archive.7z", /file or path/],
  ["Export fails in a.c and x.h", /file or path/],
  ["Export skips m.R scripts", /file or path/],
  ["Export can't open .7z files", /file or path/],
  ["Export fails (see “lib/notes”)", /file or path/],
] as const;
const ALLOWED = ["Some item(s) may be missing from an export.", "Works on iPhone; not yet on iPad.", "Exports to PowerPoint and YouTube are slow.", "Exports under 5 MB (< 1 minute) are fine.", "Use e.g. the menu, i.e. Settings.", "Version 1.2 runs at 9 a.m. daily.", "Wait... then retry (e.g., at 5 p.m.), etc."];

describe.skipIf(!hasDb)("210 AC-4 a PM words a known issue in chat (Postgres)", () => {
  let d: Awaited<ReturnType<typeof reviewDb>>;
  const run = (wording: string | null) => registry.call(d.maya, "word_finding", { finding: "FLT-501-F1", wording } as never, { source: "chat" } as never);
  beforeAll(async () => {
    d = await reviewDb();
    await d.push([specRecord("501", reviewed(1, finding("a")))]);
  }, 120_000);
  afterAll(() => d?.db.t.drop());

  it("AC4 sets and clears it through the confirm card, audited before and after, kept by a later sync; paths and code are refused, plain prose isn't", async () => {
    const said = "Notes added while an export is running aren't included in it.";
    expect(await proposeWrite(word, d.maya, { finding: "FLT-501-F1", wording: said })).toMatchObject({ action: { look: { confirm: "Use wording" }, lines: expect.arrayContaining([{ label: "In release notes", value: said }]) } });
    await run(said);
    await d.push([specRecord("501", reviewed(2, finding("a", { lastRound: 2, text: "Still a problem." })))]);
    expect(await getFinding(d.maya, { ref: "FLT-501-F1" })).toMatchObject({ wording: said, text: "Still a problem.", lastRound: 2 });
    expect(await proposeWrite(word, d.maya, { finding: "FLT-501-F1", wording: null })).toMatchObject({ action: { lines: expect.arrayContaining([{ label: "In release notes", value: "the neutral line, A major issue in Change 501" }]) } });
    await run(null);
    expect(await getFinding(d.maya, { ref: "FLT-501-F1" })).toMatchObject({ wording: null });
    const audits = await d.db.q(sql`select before->>'wording' as was, after->>'wording' as now from core.audit_event where action = 'delivery.finding.word' order by seq`);
    expect(audits.slice(0, 2)).toEqual([{ was: null, now: said }, { was: said, now: null }]);
    for (const [text, why] of REFUSED) {
      expect((await proposeWrite(word, d.maya, { finding: "FLT-501-F1", wording: text }) as { refused: { note: string } }).refused.note).toMatch(why);
      await expect(run(text)).rejects.toThrow(why);
    }
    for (const text of ALLOWED) expect(await proposeWrite(word, d.maya, { finding: "FLT-501-F1", wording: text })).toHaveProperty("action");
    await run(said);
    await registry.call(d.maya, "close_finding", { finding: "FLT-501-F1", reason: "Not a defect" } as never, { source: "chat" } as never);
    await expect(run(said)).rejects.toThrow(/closed, and a closed finding is never in a release note/);
    await run(null);
    expect(await getFinding(d.maya, { ref: "FLT-501-F1" })).toMatchObject({ state: "closed", wording: null });
  });
});
