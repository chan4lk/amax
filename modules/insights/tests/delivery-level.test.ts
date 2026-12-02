import { expect, it } from "vitest";
import { levelOf } from "../server/health-delivery";

it("AC3 a project is behind from 60% risk, tight from 25%, and on track under 25%", () => {
  for (const [percent, level] of [[72, "bad"], [60, "bad"], [50, "warn"], [25, "warn"], [24, "ok"], [13, "ok"], [0, "ok"]] as const) expect(levelOf(percent)).toBe(level);
});
