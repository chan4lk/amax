import { describe, expect, it } from "vitest";
import { PAGE_TRIES, readPage } from "../components/chat/page-read";

const chips = { suggestions: ["Add a person", "Whose probation ends this month?", "Show this quarter's joiners", "Who reports to me?"] };
const noWait = () => Promise.resolve();

describe("205 the chips survive a failed page read", () => {
  it("AC1 after Confirm, close and reopen, a page read that fails is asked again until the chips come back, and never clears them", async () => {
    let calls = 0;
    const shown: unknown[] = [];
    await readPage(async () => { calls += 1; if (calls < 3) throw new Error("page context failed"); return chips; }, (p) => shown.push(p), () => true, noWait);
    expect([calls, shown]).toEqual([3, [chips]]);

    const kept: unknown[] = [];
    let tries = 0;
    await readPage(async () => { tries += 1; throw new Error("Failed to find Server Action"); }, (p) => kept.push(p), () => true, noWait);
    expect([tries, kept]).toEqual([PAGE_TRIES, []]);

    const closed: unknown[] = [];
    await readPage(async () => chips, (p) => closed.push(p), () => false, noWait);
    expect(closed).toEqual([]);
  });
});
