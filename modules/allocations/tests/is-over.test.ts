import { expect, it } from "vitest";
import { isOver } from "../contracts";

it("a person is over only above their own capacity, and never when they have none", () => {
  for (const [total, capacity, over] of [[120, 100, true], [100, 100, false], [60, 50, true], [50, 50, false], [10, 0, false]] as const) expect(isOver(total, capacity)).toBe(over);
});
