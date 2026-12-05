import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { sql } from "drizzle-orm";
import { setGrants } from "@amax/auth";
import type { ModuleManifest } from "@amax/core";
import { repoRoot } from "@amax/db/testdb";
import { loadFixtures, lumen } from "@amax/testing";
import gitAccounts from "../module";
import { gitAccountsDatabase, T } from "./setup";

/**
 * 164: the git-accounts database with Lumen Labs' people, projects and allocations, and the GitHub app set up. Nimal
 * manages Fleet Tracker and is made a PM; Ayesha manages HR Insights but isn't one.
 */
export async function peopleDatabase() {
  const db = await gitAccountsDatabase();
  const others = await Promise.all(["hr", "delivery", "allocations"].map(async (n) => (await import(pathToFileURL(join(repoRoot, "modules", n, "module.ts")).href)).default as ModuleManifest));
  setGrants([gitAccounts, ...others]);
  await loadFixtures(db.app, others, lumen);
  await db.setUpApp();
  await db.tx((tx) => tx.execute(sql`insert into auth.role_assignment (tenant_id, user_id, role, source) select ${T}, id, 'PM', 'manual' from auth.user where email = 'nimal@lumenlabs.test'`));
  return db;
}
