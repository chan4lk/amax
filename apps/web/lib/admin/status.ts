import { sql } from "drizzle-orm";
import { withTenant } from "@amax/db";
import { aiConfigured, blockedReason, REGIONS } from "@amax/ai";
import { aiStats } from "@amax/ai/admin";
import { aiUsageTotals } from "@amax/ai/usage";
import { costLabel, PRICE_HIDDEN } from "@amax/ai/usage-format";
import { usageViewer } from "@amax/ai/usage-tool";
import { auditStatus, listStalledJobs, logError, type AuditStatus } from "@amax/core/server";
import { CONNECTORS, listCredentials } from "@amax/core/secrets";
import { connectedClients } from "@amax/mcp/admin";
import { listRuns, listSchedules, WORKFLOWS_ADMIN } from "@amax/workflows/server";
import { AUDIT_READ } from "@amax/mcp/audit-tools";
import { listRequests, PRIVACY_READ, privacyRules, readPrivacy } from "@amax/core/privacy";
import { BACKUP_READ, backupOverview } from "@amax/core/backup";
import { can, canEver, type Viewer } from "@amax/auth";
import { daysUntil, expiringSoon, pastExpiry } from "./credentials";
import { readScheduler, type SchedulerState } from "../scheduler";
import { ctxFor, type AdminDeps } from "./tool";
import { installed, settingsEntries } from "../registry";

export type Tone = "good" | "warn" | "bad" | "info";
export type Area = { id: string; title: string; href: string | null; blurb: string; stat: string; chip: { tone: Tone; text: string }; attention?: string };

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

async function keys(v: Viewer): Promise<Area> {
  const base = { id: "keys", title: "Connections and keys", href: "/settings/keys", blurb: "Connector credentials, encrypted with your own key, with rotation and expiry." };
  const data = await listCredentials(ctxFor(v, "ui"));
  const now = new Date();
  const live = data.rows.filter((r) => r.status !== "revoked");
  // The Keys screen's own rules (053): an active credential already past its expiry is expired, not expiring.
  const expired = live.filter((r) => pastExpiry(r, now));
  const soon = live.filter((r) => expiringSoon(r, now)).sort((a, b) => a.expiresAt!.getTime() - b.expiresAt!.getTime());
  const stat = plural(live.length, "credential");
  if (!data.key) return { ...base, stat, chip: { tone: "bad", text: "No key service" }, attention: "no key service is configured, so credentials are off" };
  if (expired.length) return { ...base, stat, chip: { tone: "bad", text: `${expired.length} expired` }, attention: `the ${CONNECTORS[expired[0].connector].name} credential has expired` };
  if (soon.length) {
    const days = daysUntil(soon[0].expiresAt!, now);
    return { ...base, stat, chip: { tone: "warn", text: `${soon.length} expiring` }, attention: `the ${CONNECTORS[soon[0].connector].name} credential expires in ${plural(days, "day")}` };
  }
  return { ...base, stat, chip: { tone: "good", text: "All current" } };
}

async function ai(d: AdminDeps, v: Viewer): Promise<Area[]> {
  // The usage screen's totals and label (048 AC-5, 053): calls with no price show as unknown, never $0.
  const [s, usage] = await Promise.all([aiStats(d.db(), v.tenantId), aiUsageTotals(d.db(), usageViewer(v), { scope: "tenant" })]);
  const blocked = blockedReason(s.policy) ?? (aiConfigured() ? null : "no API key is configured on the server");
  const region = s.policy.dataRegion ? (REGIONS as Record<string, string>)[s.policy.dataRegion] ?? s.policy.dataRegion : "No data region";
  return [
    { id: "ai", title: "AI and data", href: "/settings/ai", blurb: "Where your data lives, which AI provider and region, and what may be sent to it.", stat: region,
      chip: blocked ? { tone: "bad", text: "AI off" } : s.policy.dataRegion ? { tone: "good", text: "In region" } : { tone: "warn", text: "No region set" }, ...(blocked ? { attention: `AI is off: ${blocked}` } : {}) },
    { id: "ai-usage", title: "AI usage", href: "/settings/ai/usage", blurb: "What chat and agents cost this month, by person, feature and model.", stat: plural(usage.calls, "call"), chip: { tone: "info", text: usage.costUsd === undefined ? PRICE_HIDDEN : `${costLabel(usage)} this month` } },
  ];
}

async function scheduler(d: AdminDeps, v: Viewer): Promise<Area> {
  // The Scheduler screen's own reads (207), so the card and the screen it opens agree.
  const [schedules, runs, jobs, state] = await Promise.all([
    listSchedules(d.db(), d.workflows(), v.tenantId), listRuns(d.db(), d.workflows(), v.tenantId, () => false, { screen: true }),
    withTenant(d.db(), v.tenantId, (tx) => listStalledJobs(tx)), readScheduler(d.db()),
  ]);
  return schedulerArea({
    total: schedules.length, off: schedules.filter((s) => !s.enabled).length, noZone: schedules.filter((s) => s.enabled && !s.timezone).length,
    failed: runs.filter((r) => r.status === "failed").length, stalledRuns: runs.filter((r) => r.shown === "stalled").length, stalledJobs: jobs.total, state,
  });
}

/** The Scheduler card, worst first: a stopped or unreadable scheduler, then stalled work, failed runs and schedules with no zone. */
export function schedulerArea(s: { total: number; off: number; noZone: number; failed: number; stalledRuns: number; stalledJobs: number; state: SchedulerState }): Area {
  const { off, noZone, failed, stalledRuns, stalledJobs, state } = s;
  const base = { id: "scheduler", title: "Scheduler", href: "/settings/workflows", blurb: "Recurring agent work and every run, with pause, resume, cancel and retry.", stat: `${s.total - off} of ${s.total} on` };
  if (state === "unavailable") return { ...base, chip: { tone: "bad", text: "Status unavailable" }, attention: "amax couldn't check whether the scheduler is running" };
  if (!state.running) return { ...base, chip: { tone: "bad", text: "Not running" }, attention: "the scheduler isn't running" };
  const stalled = [stalledRuns && plural(stalledRuns, "workflow run"), stalledJobs && plural(stalledJobs, "module job")].filter(Boolean).join(" and ");
  if (stalled) return { ...base, chip: { tone: "bad", text: `${stalledRuns + stalledJobs} stalled` }, attention: `${stalled} stalled` };
  if (failed) return { ...base, chip: { tone: "bad", text: `${failed} failed` }, attention: `${plural(failed, "workflow run")} failed` };
  if (noZone) return { ...base, chip: { tone: "warn", text: `${noZone} not scheduled` }, attention: `${plural(noZone, "schedule")} wait for an entity's time zone` };
  return { ...base, chip: off ? { tone: "warn", text: `${off} paused` } : { tone: "good", text: "All on" } };
}

async function integrations(d: AdminDeps, v: Viewer): Promise<Area> {
  const clients = await connectedClients(d.db(), v.tenantId);
  return { id: "integrations", title: "Integrations", href: "/settings/integrations", blurb: "Every amax capability as an MCP tool, and the clients people have connected.", stat: `${d.tools().all.length} tools`, chip: { tone: "good", text: plural(clients.length, "client") } };
}

/** A chain check older than this reads as not verified (the cached walk is refreshed hourly). */
export const VERIFY_STALE_MS = 2 * 3_600_000;

/**
 * The Audit card: anything short of "both chains verified, recently" comes first on the hub. A check
 * that failed to run, or is stale, never reads as clear (052 review rounds 1 and 2).
 */
export function auditArea(today: number, s: Pick<AuditStatus, "audit" | "trace" | "verifiedAt"> | null, now = Date.now()): Area {
  const base = { id: "audit", title: "Audit and trace", href: "/settings/audit", blurb: "Who did what, and which agent acted for them, in a tamper-evident log.", stat: "Read-only" };
  if (!s) return { ...base, chip: { tone: "bad", text: "Not verified" }, attention: "the audit and trace chains couldn't be verified" };
  const broken = [s.audit.ok ? null : "audit", s.trace.ok ? null : "trace"].filter((c): c is string => !!c);
  if (broken.length) return { ...base, chip: { tone: "bad", text: "Chain broken" }, attention: `the ${broken.join(" and ")} chain${broken.length > 1 ? "s" : ""} no longer verif${broken.length > 1 ? "y" : "ies"}` };
  const at = Date.parse(s.verifiedAt ?? "");
  if (Number.isNaN(at) || now - at > VERIFY_STALE_MS) {
    return { ...base, chip: { tone: "warn", text: "Not verified" }, attention: Number.isNaN(at) ? "the audit and trace chains haven't been verified" : `the audit and trace chains haven't been verified since ${new Date(at).toISOString().slice(0, 16).replace("T", " ")} UTC` };
  }
  return { ...base, chip: { tone: "info", text: `${today} today` } };
}

async function audit(d: AdminDeps, v: Viewer): Promise<Area> {
  // The cached chain walk (the screen's "Verify now" refreshes it), so the hub stays cheap.
  const [today, status] = await withTenant(d.db(), v.tenantId, async (tx) => {
    const [r] = await tx.execute(sql`select count(*)::int as n from core.audit_event where occurred_at >= date_trunc('day', now())`);
    return [Number(r?.n ?? 0), await auditStatus(tx, v.tenantId)] as const;
  }).catch((e) => {
    logError("settings.audit-status", e);
    return [0, null] as const;
  });
  return auditArea(today, status);
}

// 032: an open privacy request waits for a second Admin or HR person, so it comes first on the hub.
async function retention(v: Viewer): Promise<Area> {
  const base = { id: "retention", title: "Data retention", href: "/settings/retention", blurb: "How long each kind of data is kept, legal holds, and access and erasure requests.", stat: plural(privacyRules().length, "rule") };
  const waiting = (await readPrivacy(ctxFor(v, "ui"), listRequests)).filter((r) => r.status === "open").length;
  if (waiting) return { ...base, chip: { tone: "warn", text: `${waiting} waiting` }, attention: `${plural(waiting, "privacy request")} need${waiting === 1 ? "s" : ""} a second approver` };
  return { ...base, chip: { tone: "good", text: "No open requests" } };
}

// 034: a failed or missing drill, an export waiting for a second Admin, or a leaving tenant comes first.
async function backups(v: Viewer): Promise<Area[]> {
  if (!can(v, BACKUP_READ)) return [];
  const base = { id: "backups", title: "Backups and export", href: "/settings/backups", blurb: "Point-in-time recovery, weekly restore drills, and exporting all your data." };
  const s = await backupOverview(ctxFor(v, "ui"));
  const last = s.drills.find((d) => d.status !== "requested");
  const waiting = s.exports.filter((e) => e.status === "awaiting_approval").length;
  const stat = s.pitr?.windowDays ? `${s.pitr.windowDays} days to restore` : "No point-in-time recovery set";
  if (s.offboarding) return [{ ...base, stat, chip: { tone: "bad", text: "Leaving amax" }, attention: `this organisation's data key is destroyed on ${s.offboarding.destroyAfter.slice(0, 10)}` }];
  if (!last || last.status === "failed") return [{ ...base, stat, chip: { tone: "bad", text: last ? "Drill failed" : "No drill yet" }, attention: last ? "the last restore drill failed" : "no restore drill has run yet" }];
  if (waiting) return [{ ...base, stat, chip: { tone: "warn", text: `${waiting} waiting` }, attention: `${plural(waiting, "tenant export")} need${waiting === 1 ? "s" : ""} a second Admin` }];
  return [{ ...base, stat, chip: { tone: last.status === "slow" ? "warn" : "good", text: last.status === "slow" ? "Drill slow" : "Drill passed" } }];
}

const SOON: Area[] = [
  { id: "api", title: "API and webhooks", href: "/settings/api", blurb: "Service credentials for CI and tools, signed webhooks, and rate limits.", stat: "REST, MCP and webhooks", chip: { tone: "info", text: "Keys shown once" } },
];

// 038 AC-4: a card shows only to someone its screen would let in, with the screen's own check.
type Card = { gate: (v: Viewer) => boolean; load: (d: AdminDeps, v: Viewer) => Promise<Area | Area[]> };
const CARDS: Card[] = [
  { gate: (v) => can(v, "secrets:credential:read"), load: (_d, v) => keys(v) },
  { gate: (v) => can(v, "mcp:client:read"), load: integrations },
  { gate: (v) => can(v, "ai:policy:manage"), load: ai },
  { gate: (v) => can(v, WORKFLOWS_ADMIN), load: scheduler },
  { gate: (v) => can(v, AUDIT_READ), load: audit },
  { gate: (v) => can(v, PRIVACY_READ), load: (_d, v) => retention(v) },
  { gate: (v) => can(v, BACKUP_READ), load: (_d, v) => backups(v) },
  { gate: (v) => canEver(v, "api:credential:read") && canEver(v, "api:webhook:read"), load: async () => SOON },
];

// Module screens declared with parent "settings" (038 AC-2): a card each, behind the module's read.
const moduleCards: Card[] = settingsEntries(installed).map((e) => ({
  gate: (v) => can(v, `${e.module}:read`),
  load: async (_d, v) => ({ id: e.href, title: e.title, href: e.href, blurb: e.blurb, stat: (await e.status?.(v as never)) ?? e.moduleTitle, chip: { tone: "info", text: e.moduleTitle } }),
}));
CARDS.push(...moduleCards);

/** Whether the viewer may open any Settings screen: the hub and its rail item show only then. */
export const seesSettings = (v: Viewer) => CARDS.some((c) => c.gate(v));

/** The Settings hub, attention first: each admin screen this viewer may open, with a live status (047 AC-1, 038 AC-4). */
export async function settingsStatus(d: AdminDeps, v: Viewer): Promise<Area[]> {
  return (await Promise.all(CARDS.filter((c) => c.gate(v)).map((c) => c.load(d, v)))).flat();
}
