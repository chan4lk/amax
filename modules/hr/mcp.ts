import { z } from "zod";
import type { McpToolDef, SearchHit } from "@amax/core";
import type { Viewer } from "@amax/auth";
import { EMPLOYMENT_SENSITIVE } from "./contracts";
import { entityOf, personOf } from "./pins";
import { readHr } from "./server/read";
import { getLegalEntity } from "./server/zones";
import { ctxFor } from "./server/context";
import { getPersonView, listDirectory } from "./server/queries";
import { peopleStats } from "./server/stats";
import { addPerson, changePerson, recordLeaver } from "./server/services";
import { changeInput } from "./server/change";
import { AddPersonInput, addPersonCard, linkNote, refuseAdd } from "./server/add-person-card";
import { addPersonDone } from "./server/add-person-done";
import { LISTS } from "./server/people-lists";
import { peopleList } from "./server/people-list-reply";
import { sameNameWarning } from "./server/add-person-options";

// MCP tools (004): the same queries and services as the screens, so masking, permissions and audit match.
type Src = "mcp" | "chat";
const tool = <I extends z.ZodType>(t: Omit<McpToolDef, "input" | "run"> & { input: I; run: (v: Viewer, input: z.infer<I>, source: Src) => Promise<unknown> }) => t as unknown as McpToolDef;
const read = { scope: "read" as const, readOnly: true, permission: "hr:read" };

export const mcpTools: McpToolDef[] = [
  tool({ ...read, pin: "view", name: "list_people", description: "The people directory: name, title, department, entity, manager and status. Optional search text.",
    input: z.object({ q: z.string().optional(), limit: z.number().int().min(1).max(200).optional() }), run: (v, a) => listDirectory(v, a) }),
  tool({ ...read, pin: { id: "personId", of: personOf }, name: "get_person", description: "One person's record by personId or employee number (e.g. LL-0417): employment, documents and probation. Pay and bank details are masked unless your role may see them.",
    sensitive: EMPLOYMENT_SENSITIVE, input: z.object({ personId: z.string().uuid().optional(), employeeNo: z.string().optional() }), run: (v, a) => getPersonView(v, a) }),
  tool({ ...read, pin: "view", name: "people_stats", description: "Headcount by entity and department, joiners and leavers by month this year, probation and missing documents.",
    input: z.object({}), run: (v) => peopleStats(v) }),
  tool({ ...read, pin: { id: "entityId", of: entityOf }, name: "get_legal_entity", description: "One legal entity by id: its name, country and time zone (null when it has none, so HR can't add people or move its joiners and leavers there).",
    input: z.object({ entityId: z.string().uuid() }), run: (v, a) => readHr(v, (tx) => getLegalEntity(tx, a.entityId)) }),
  tool({ ...read, pin: "view", name: "people_lists", description: "A People list read straight from the records: probation_due (open probations ending this month), quarter_joiners (joined this quarter, newest first, plus anyone joining soon) or my_reports (people whose reporting manager is the signed-in user). Returns a short reply with links to each person, and the people.",
    input: z.object({ list: z.enum(LISTS) }), run: (v, a) => peopleList(v, a.list) }),
  tool({ name: "add_person", description: "Add a person to HR records. Entity is Sri Lanka or Australia (or the entity's name). joinedOn defaults to today; a future join date makes them 'joining'. title is their role. onProbation is yes for a probation joiner, no for permanent; probationEndsOn (YYYY-MM-DD, after joinedOn) is when the probation ends. managerEmployeeNo is the reporting manager's employee number. Fill whatever the person said and leave the rest for them on the card. A work email that someone already signs in with links the record to them. forProject (a project key) offers to add them there next.", scope: "write", permission: "hr:person:create",
    input: AddPersonInput, draft: AddPersonInput.partial(), card: addPersonCard, note: linkNote, propose: refuseAdd, doneLine: addPersonDone, warn: sameNameWarning,
    service: addPerson, run: async (v, a, s = "mcp") => { const { forProject: _, ...person } = a; const r = await addPerson(ctxFor(v, s), person);
      return { ...r, open: { label: "View their profile", url: `/hr/p/${r.employeeNo}` } }; } }),
  tool({ name: "change_person", description: "Change a person's department, grade, manager, contract, FTE or review date from an effective date (default today), or their title, location or work email (today only).", scope: "write",
    permission: "hr:person:update", input: changeInput.omit({ baseSalary: true }), service: changePerson, run: (v, a, s = "mcp") => changePerson(ctxFor(v, s), a) }),
  tool({ name: "record_leaver", description: "Record that a person leaves on a date. Their employment ends that day.", scope: "write", destructive: true, permission: "hr:person:leave",
    input: z.object({ employeeNo: z.string(), leftOn: z.string(), reason: z.string().optional() }), service: recordLeaver, run: (v, a, s = "mcp") => recordLeaver(ctxFor(v, s), a) }),
];

// Contribution to the built-in search tool.
export async function search(viewer: Viewer, query: string): Promise<SearchHit[]> {
  const { rows } = await listDirectory(viewer, { q: query, limit: 10 });
  return rows.map((p) => ({ type: "person", id: p.employeeNo, title: p.name, url: `/hr/p/${p.employeeNo}`, summary: `${p.title}, ${p.department ?? ""}` }));
}
