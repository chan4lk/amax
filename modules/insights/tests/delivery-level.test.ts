import { expect, it } from "vitest";
import { levelOf } from "../server/health-delivery";

it("AC3 a late project is never on track: behind from 60%, tight from 25% or any day late, on track only when nothing is late", () => {
  for (const [percent, late, level] of [[72, 18, "bad"], [60, 0, "bad"], [50, 2, "warn"], [25, 0, "warn"], [13, 1, "warn"], [0, 0, "ok"], [10, 0, "ok"]] as const) expect(levelOf(percent, late)).toBe(level);
});
