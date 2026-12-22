import { can, ScopeError, type Viewer } from "@amax/auth";
import { countryName } from "../ui/parts";

const ADD = "hr:person:create";
type Entity = Record<string, unknown>;

export const canAddIn = (v: Viewer, entityId: string) => can(v, ADD, { legalEntityId: entityId });
export const canAddTo = (v: Viewer, department: string) => can(v, ADD, { department });

export function addScopeProblem(v: Viewer | undefined, e: Entity | undefined, department?: string) {
  if (!v) return undefined;
  if (e && !canAddIn(v, String(e.id))) {
    const where = countryName(String(e.country), String(e.name));
    return { field: "entity", message: `You can't add people to ${where} (${String(e.name)}). Ask an admin who manages ${where}.` };
  }
  if (department && !can(v, ADD, { ...(e ? { legalEntityId: String(e.id) } : {}), department })) {
    return { field: "department", message: `You can't add people to ${department}. Ask an admin who manages ${department}.` };
  }
  return undefined;
}

export class AddScopeError extends ScopeError {
  constructor(message: string) {
    super(ADD);
    this.message = message;
  }
}
