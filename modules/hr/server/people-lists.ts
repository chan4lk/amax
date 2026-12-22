import { sql, type SQL } from "drizzle-orm";
import type { Viewer } from "@amax/auth";
import { employmentAt, localToday } from "./inforce";
import { readHr } from "./read";

export const LISTS = ["probation_due", "quarter_joiners", "my_reports"] as const;
export type ListName = (typeof LISTS)[number];
export type Listed = { name: string; employeeNo: string; title: string; department: string | null; on: string | null };

const iso = (v: unknown) => (v ? (v instanceof Date ? v.toISOString() : String(v)).slice(0, 10) : null);
const listed = (found: Record<string, unknown>[]): Listed[] => found.map((r) => ({ name: String(r.name), employeeNo: String(r.employee_no),
  title: String(r.title ?? ""), department: (r.department as string | null) ?? null, on: iso(r.on) }));

const people = (v: Viewer, on: SQL, join: SQL, where: SQL, order: SQL) => readHr(v, async (tx) => listed(await tx.execute(
  sql`select p.name, p.employee_no, p.title, emp.department, ${on} as on from hr.person p ${employmentAt()} ${join} where ${where} order by ${order}`)));

const month = sql`date_trunc('month', ${localToday()})`;

export const probationDue = (v: Viewer) => people(v, sql`b.ends_on`, sql`join hr.probation b on b.person_id = p.id`,
  sql`b.status = 'open' and p.status = 'active' and b.ends_on >= ${month}::date and b.ends_on < (${month} + interval '1 month')::date`, sql`b.ends_on, p.name`);

export const quarterJoiners = (v: Viewer) => people(v, sql`p.joined_on`, sql``,
  sql`p.joined_on between date_trunc('quarter', ${localToday()})::date and ${localToday()}`, sql`p.joined_on desc, p.name`);

export const joiningSoon = (v: Viewer) => people(v, sql`p.joined_on`, sql``, sql`p.status = 'joining'`, sql`p.joined_on, p.name`);

export const myReports = (v: Viewer) => people(v, sql`null`, sql``,
  sql`p.status <> 'left' and emp.manager_person_id in (select me.id from hr.person me where me.user_id = ${v.userId})`, sql`p.name`);
