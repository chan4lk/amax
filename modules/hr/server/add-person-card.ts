import { z } from "zod";
import type { Viewer } from "@amax/auth";
import type { CardField, ToolCard } from "@amax/core";
import { getRuntime } from "@amax/core/server";
import { withTenant } from "@amax/db";
import { CONTRACTS } from "../contracts";
import { personOptions, sameNameWarning, startChips } from "./add-person-options";
import { ToolError } from "@amax/mcp";
import { linkableAccount } from "./link";
import { probationProblem } from "./probation-on-add";
import { zoneNote } from "./services";
import { entityNamed } from "./region-check";
import { addScopeProblem, canAddIn, canAddTo } from "./add-scope";
import { regionFor } from "./region-of";

export const AddPersonInput = z.object({ name: z.string().min(2, "Enter their full name"), title: z.string().min(1, "Enter their role"),
  department: z.string().min(1, "Pick a department, or add a new one"), entity: z.string().min(2, "Pick Sri Lanka or Australia"), joinedOn: z.string().optional(),
  managerEmployeeNo: z.string().optional(), contract: z.enum(CONTRACTS).optional(), fte: z.number().optional(), grade: z.string().optional(), workEmail: z.string().optional(), forProject: z.string().optional(),
  onProbation: z.enum(["yes", "no"]).optional(), probationEndsOn: z.string().optional() });
export type AddPerson = z.infer<typeof AddPersonInput>;

const REQUIRED = ["name", "title", "department", "joinedOn", "onProbation", "probationEndsOn", "managerEmployeeNo", "entity"];

const linksTo = (v: Viewer, email?: string) => withTenant(getRuntime().db, v.tenantId, (tx) => linkableAccount(tx, email));

export const linkNote = async (v: Viewer, a: Partial<AddPerson>) => {
  const [account, zone] = await Promise.all([linksTo(v, a.workEmail),
    a.entity ? withTenant(getRuntime().db, v.tenantId, (tx) => zoneNote(tx, a.entity!)) : undefined]);
  const notes = [account ? `Links to ${account.name}'s sign-in` : undefined, zone].filter(Boolean);
  return notes.length ? notes.join(". ") : undefined;
};



export async function refuseAdd(v: Viewer, a: Partial<AddPerson>, at?: { draft?: boolean }) {
  const problem = addScopeProblem(v, await entityNamed(v, a.entity, at?.draft), a.department) ?? probationProblem(a, at?.draft);
  if (problem) throw new ToolError(problem.message, "invalid_input", problem.field);
}

const ASK = { lead: "Let's add them. I'll ask one thing at a time.", questions: {
  name: "What's their full name?", title: "What's their role?", department: "Which department are they joining?", joinedOn: "When do they start?",
  onProbation: "What contract type should they be on?", probationEndsOn: "How long should the probation be?",
  managerEmployeeNo: "Who will they report to?", entity: "Which region will they work in?" },
  start: { question: "How would you like to add a new person?", lead: "We'll go step by step, and nothing is saved until you confirm.", options: [
    { value: "upload", label: "Upload a document", hint: "I'll read it and fill in the details for you.", icon: "doc", soon: "Coming soon" },
    { value: "manual", label: "Enter details manually", hint: "I'll ask a few simple questions, one by one.", icon: "user" }] } };

const options = (values: string[]) => values.map((v) => ({ value: v, label: v }));

export async function addPersonCard(v: Viewer, a: Partial<AddPerson>): Promise<ToolCard> {
  const all = await personOptions(v);
  const o = { ...all, regions: all.regions.filter((r) => canAddIn(v, r.id)), departments: all.departments.filter((d) => canAddTo(v, d)) };
  const found = regionFor(all.regions, a.entity), region = a.entity ? o.regions.find((r) => r.id === found?.id) : o.regions[0];
  const [note, warn] = await Promise.all([linkNote(v, { ...a, entity: region?.name ?? a.entity }), sameNameWarning(v, a)]);
  const fields: CardField[] = [
    { name: "name", label: "Name", kind: "text" },
    { name: "title", label: "Role", kind: "pick", options: options(o.titles), free: true, add: "+ Add new role" },
    { name: "department", label: "Department", kind: "pick", options: options(o.departments), add: "+ Add new department" },
    { name: "joinedOn", label: "Start date", kind: "date", chips: region?.today ? startChips(region.today) : [], other: "Or choose a specific date" },
    { name: "onProbation", label: "Contract type", kind: "chips", options: [{ value: "no", label: "Permanent", hint: "A regular, ongoing role.", icon: "briefcase" },
      { value: "yes", label: "Probation", hint: "A trial period before permanent employment.", icon: "clock" }], required: true },
    { name: "probationEndsOn", label: "Probation end date", kind: "date", from: "joinedOn", months: 6, when: { field: "onProbation", value: "yes" }, other: "Other (custom)", ends: "Probation ends on {date}",
      chips: [{ label: "3 months", months: 3 }, { label: "6 months", months: 6 }, { label: "1 year", months: 12 }] },
    { name: "managerEmployeeNo", label: "Reporting manager", kind: "pick", options: o.managers },
    { name: "entity", label: "Working region", kind: "chips", value: region?.name, options: o.regions.map((r) => ({ value: r.name, label: r.label })), required: true },
    { name: "workEmail", label: "Company email (optional)", kind: "text", help: "Links their amax sign-in. You can add it later." },
  ];
  return {
    title: a.name ? `Add ${a.name}` : "Add person", lines: [],
    look: { kind: "Add to HR", confirm: "Confirm", done: `Added ${a.name ?? "them"} to HR`, again: { label: "Add another person", tool: "add_person", prompt: "Add another person" }, success: { title: "Done!", name: "name" },
      ...(a.forProject && a.name ? { next: { label: `Add ${a.name} to ${a.forProject}`, prompt: `Add ${a.name} to ${a.forProject}` } } : {}) },
    form: {
      fields, required: REQUIRED, optional: { label: "More details", fields: ["workEmail"] },
      confirm: { label: "Add {name}", unless: { field: "name", label: "Add person" } },
      review: { title: "Add {name}?", lead: "Check the details before I add {name}.", button: "Add person" }, ask: ASK,
      ...(note ? { note } : {}), ...(warn ? { warn } : {}),
    },
  };
}
