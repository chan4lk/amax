import { expect, it } from "vitest";
import type { Viewer } from "@amax/auth";
import { wide } from "../server/health-scope";

const who = (actualRoles: string[], managedProjects: string[]) => ({ actualRoles, managedProjects }) as unknown as Viewer;

it("an Admin, or someone who manages no project, sees every project; a PM sees the projects they manage (Leadership is not decided yet)", () => {
  for (const [v, all] of [[who(["Admin"], ["p1"]), true], [who(["PM"], []), true], [who(["PM"], ["p1"]), false]] as const) expect(wide(v)).toBe(all);
});
