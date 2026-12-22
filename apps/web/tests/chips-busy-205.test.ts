import { describe, expect, it } from "vitest";
import { NOT_THROUGH, whileBusy } from "../components/chat/while-busy";

describe("205 the chips come back on an empty chat", () => {
  it("AC1 a chat request that fails or throws never leaves chat busy, so the suggestions show again", async () => {
    const states: boolean[] = [];
    expect(await whileBusy((b) => states.push(b), () => Promise.reject(new Error("Failed to find Server Action")))).toEqual({ ok: false, error: NOT_THROUGH });
    expect(states).toEqual([true, false]);
    expect(await whileBusy((b) => states.push(b), async () => ({ ok: true as const, reply: "Fill in the card." }))).toEqual({ ok: true, reply: "Fill in the card." });
    expect(states).toEqual([true, false, true, false]);
  });
});
