import type { Viewer } from "@amax/auth";
import { getRuntime } from "@amax/core/server";
import { withTenant } from "@amax/db";
import { ToolError } from "@amax/mcp";
import { EntityLookupError, entityOf } from "./services";

export const PICK_REGION = "Pick a working region from the list";

export async function entityNamed(v: Viewer, entity: string | undefined, draft?: boolean) {
  if (!entity) return undefined;
  try { return await withTenant(getRuntime().db, v.tenantId, (tx) => entityOf(tx, entity)); } catch (e) {
    if (!(e instanceof EntityLookupError)) throw e;
    if (draft) return undefined;
    throw new ToolError(PICK_REGION, "invalid_input", "entity");
  }
}
