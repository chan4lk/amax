import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { noteDb, words } from "./note-db-210";
import { finding, reviewed, specRecord } from "./review-db";

const NUMBERS = Array.from({ length: 200 }, (_, i) => String(600 + i));
const findingsFor = (i: number) => Array.from({ length: i < 100 ? 3 : 2 }, (_, j) => finding(`f${j}`, { state: j === 0 ? "resolved" : "open", resolvedRound: j === 0 ? 1 : null }));

describe.skipIf(!hasDb)("210 a big release's note (Postgres)", () => {
  let d: Awaited<ReturnType<typeof noteDb>>;
  beforeAll(async () => {
    d = await noteDb();
    await d.push(NUMBERS.map((n, i) => specRecord(n, reviewed(1, ...findingsFor(i)))));
    await d.ship("v9.0.0", NUMBERS.map((n) => `FLT-${n}`));
  }, 600_000);
  afterAll(() => d?.db.t.drop());

  it("AC9 a note for 200 proposals and 500 findings exports in under 3 seconds", async () => {
    const start = performance.now();
    const text = words(await d.docx("v9.0.0", "uat"));
    expect(performance.now() - start).toBeLessThan(3000);
    expect(text.match(/A major issue in/g)).toHaveLength(500);
  });
});
