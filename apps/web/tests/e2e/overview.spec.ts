import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./ask";
import postgres from "postgres";
import { completedRelease } from "./releases";

test("008 AC-4, 157 AC-9 and AC-12 the Overview's Agent activity lists only what agents did, naming the person each acted for", async ({ page }) => {
  await page.goto("/signin");
  await page.getByLabel("Demo user (fixtures only)").fill("maya@lumenlabs.test");
  await page.getByRole("button", { name: "Sign in as demo user" }).click();
  const feed = page.locator(".card", { has: page.getByRole("heading", { name: "Agent activity" }) });
  await expect(feed.locator(".feed li").first()).toContainText("Claude for Nimal finished task 3 of CON-014 Invoice export");
  await expect(feed.locator(".feed li .by").first()).toHaveText("Claude for Nimal");
  await expect(feed.locator(".feed li", { hasText: "promoted Contoso v2.4.0 to QA" })).toHaveCount(0);
  await expect(feed.locator(".feed li b")).toHaveCount(0);
  expect(await feed.locator(".feed li").count()).toBeLessThanOrEqual(10);
  await expect(feed.locator(".feed li", { hasText: "verified CON-012" }).locator(".by")).toHaveText("specclaw");
  for (const li of await feed.locator(".feed li").all()) await expect(li.getByRole("button", { name: /^Add .* to chat$/ })).toHaveCount(1);
  await page.mouse.move(900, 500);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
});

test("068 AC-1 to AC-9 the Overview leads with tickets, the hours chart and decisions, then insights, performance, time split and release readiness", async ({ page }) => {
  await page.goto("/signin");
  await page.getByLabel("Demo user (fixtures only)").fill("maya@lumenlabs.test");
  await page.getByRole("button", { name: "Sign in as demo user" }).click();
  const tickets = page.locator(".overview-tickets .ticket");
  // 157 AC-4: Ready to invoice is hidden from the Overview (SCRUM-8).
  await expect(tickets.locator(".k")).toHaveText(["Hours this week", "Proposals in flight"]);
  await expect(page.getByText("Ready to invoice")).toHaveCount(0);
  // 104 AC-15: "this week" is the real current week (the fixtures' hours are in 2026-W42), so the figure isn't fixed.
  await expect(tickets.locator(".v")).toHaveText([/^\d+(\.\d+)?$/, /^\d+$/]);
  for (const t of await tickets.all()) await expect(t.getByRole("button", { name: /^Add .* to chat$/ })).toHaveCount(1);

  const chart = page.locator(".card", { has: page.getByRole("heading", { name: "Hours logged" }) });
  await expect(chart.getByRole("group", { name: /Hours logged per week/ })).toBeVisible();
  await expect(chart.locator("table.sr tbody tr")).toHaveCount(12);
  // 157 AC-7: each week is a keyboard stop whose tooltip shows the week and its total.
  const point = chart.getByRole("img", { name: /^W\d+: [\d.]+ h \(/ }).last();
  await point.focus();
  await expect(point).toBeFocused();
  await expect(point.locator(".tip")).toHaveCSS("opacity", "1");
  await expect(point.locator(".tip text")).toHaveText(/^W\d+: [\d.]+ h \(Logged by agents [\d.]+ h, Logged by people [\d.]+ h\)$/);
  await chart.getByLabel("Project").selectOption({ label: "Contoso Portal" });
  await expect(page).toHaveURL(/[?&]hp=[0-9a-f-]{36}/);
  await expect(chart.getByLabel("Project")).toHaveValue(/[0-9a-f-]{36}/);

  const waiting = page.locator(".card", { has: page.getByRole("heading", { name: "Overall summary" }) });
  const rollback = waiting.locator("li.os-row", { hasText: "v1.8.0 failed in UAT" });
  await expect(rollback.getByRole("button", { name: "Retry UAT" })).toBeVisible();
  await expect(waiting.locator("li.os-row", { hasText: ", W42 timesheet" }).first()).toBeVisible();
  for (const r of await waiting.locator("li.os-row, .os-alert").all()) await expect(r.getByRole("button", { name: /^Add .* to chat$/ })).toHaveCount(1);
  await expect(waiting.getByRole("button", { name: "Approve selected" })).toBeDisabled();
  await rollback.getByRole("checkbox").check();
  await expect(waiting.getByRole("button", { name: "Approve selected" })).toBeEnabled();
  await rollback.getByRole("button", { name: "Retry UAT" }).click();
  await expect(page.getByRole("textbox", { name: /message/i })).toHaveValue("Retry Fleet Tracker v1.8.0 in UAT");

  const insights = page.locator(".card", { has: page.getByRole("heading", { name: "Agent insights" }) });
  expect(await insights.locator(".list li").count()).toBeLessThanOrEqual(3);
  await expect(insights.getByRole("link", { name: "Open insights" })).toHaveAttribute("href", "/insights");
  // 160 AC-2: the top contributor is ranked by proposals shipped to Prod (the 160 test covers the tabs).
  await expect(page.locator(".card", { has: page.getByRole("heading", { name: "Delivery performance" }) })).toContainText(/proposals? shipped to Prod|No completed proposals this month/);
  await expect(page.locator(".card", { has: page.getByRole("heading", { name: "Where time went" }) })).toBeVisible();
  const ready = page.locator(".card", { has: page.getByRole("heading", { name: "Release readiness" }) });
  await expect(ready).toContainText("Fleet v1.8.0");
  await expect(ready).toContainText("2 of 4");
  await expect(page.locator(".overview-failed")).toHaveCount(0);

  await page.keyboard.press("Escape");
  await page.mouse.move(900, 500);
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map((v) => `${scheme} ${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  }
});

test("207 AC-3 to AC-7 the badge is empty with only schedules on, then counts a running and a stalled run and links to them", async ({ page }) => {
  // A run launched on Temporal, and a Postgres one with no wake time: no tick claims either, so none can finish or revive them.
  const db = postgres(Object.assign(new URL(process.env.DATABASE_MIGRATE_URL ?? "postgres://amax:amax@127.0.0.1:5440/amax"), { pathname: `/${process.env.E2E_DB ?? "amax_e2e"}` }).toString(), { max: 1, onnotice: () => {} });
  const [tenant] = await db`select tenant_id as id from auth.user where email = 'maya@lumenlabs.test'`;
  const add = (engine: "temporal" | "postgres", lock: string | null) => db`insert into workflows.run (tenant_id, workflow, engine, status, started_by, launched_at, locked_until, wake_at)
    values (${tenant.id}, 'e2e.badge-207', ${engine}, 'running', 'e2e', now(), now() - ${lock}::interval, null) returning id`;
  const clear = () => db`delete from workflows.run where workflow = 'e2e.badge-207'`;
  try {
    await clear();
    await page.goto("/signin");
    await page.getByLabel("Demo user (fixtures only)").fill("maya@lumenlabs.test");
    await page.getByRole("button", { name: "Sign in as demo user" }).click();
    await expect(page.getByRole("heading", { name: "Agent activity" })).toBeVisible();
    const running = page.getByRole("link", { name: /^\d+ running agent runs?: see which$/ });
    const stalled = page.getByRole("link", { name: /^\d+ stalled agent runs?: see which$/ });
    await expect.poll(async () => { await page.reload(); await expect(page.getByRole("heading", { name: "Agent activity" })).toBeVisible(); return running.count(); }).toBe(0);

    await add("temporal", null);
    const [stuck] = await add("postgres", "11 minutes");
    await page.reload();
    await expect(running).toBeVisible();
    await expect(stalled).toBeVisible();

    // WCAG 1.4.13 (159): Escape hides the list and keeps focus; the pointer can move onto it.
    const tip = page.getByRole("group", { name: "Stalled" });
    await stalled.focus();
    await expect(tip).toBeVisible();
    await stalled.press("Escape");
    await expect(tip).toBeHidden();
    await expect(stalled).toBeFocused();
    // From a link in the list, Escape gives focus back to the badge, since the link is hidden with the list.
    await stalled.blur();
    await stalled.focus();
    await expect(tip).toBeVisible();
    await tip.getByRole("link").first().focus();
    await page.keyboard.press("Escape");
    await expect(tip).toBeHidden();
    await expect(stalled).toBeFocused();
    await stalled.blur();
    await stalled.hover();
    await tip.hover();
    await expect(tip).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);

    await tip.locator(`a[href$="#run-${stuck.id}"]`).click();
    await expect(page).toHaveURL(new RegExp(`/settings/workflows\\?run=${stuck.id}#run-${stuck.id}$`));
    const row = page.locator(`[id="run-${stuck.id}"]`);
    await expect(row).toContainText("Stalled");
    await expect(row.getByRole("button", { name: /^Ask to cancel/ })).toBeVisible();
    await expect(page.locator("table", { has: row }).locator("tbody tr").first()).toContainText("Stalled");
  } finally {
    await clear();
    await db.end();
  }
});

test("160 AC-1, AC-2, AC-3, AC-5, AC-7 and AC-8 the top contributor by Shipped and by Time", async ({ page }) => {
  await page.goto("/signin");
  await page.getByLabel("Demo user (fixtures only)").fill("maya@lumenlabs.test");
  await page.getByRole("button", { name: "Sign in as demo user" }).click();
  const card = page.locator(".card", { has: page.getByRole("heading", { name: "Delivery performance" }) });
  const tabs = card.getByRole("tablist", { name: "Top contributor by" });
  const shipped = tabs.getByRole("tab", { name: "Shipped" }), time = tabs.getByRole("tab", { name: "Time" });
  await expect(shipped).toHaveAttribute("aria-selected", "true");
  await expect(time).toHaveAttribute("tabindex", "-1");
  const panel = card.getByRole("tabpanel");
  await expect(panel).toHaveAccessibleName("Shipped");
  await expect(panel).toContainText(/\d+ proposals? shipped to Prod|No completed proposals this month/);
  if (await panel.getByText(/shipped to Prod/).count()) await expect(panel.getByRole("button", { name: "Add Shipped leaders this month to chat" })).toBeVisible();
  await shipped.focus();
  await page.keyboard.press("ArrowRight");
  await expect(time).toBeFocused();
  await expect(time).toHaveAttribute("aria-selected", "true");
  await expect(panel).toHaveAccessibleName("Time");
  await expect(panel).toContainText(/[\d.]+ h logged this month|No hours logged this month/);
  for (const [key, tab] of [["ArrowRight", shipped], ["ArrowLeft", time], ["Home", shipped], ["End", time]] as const) {
    await page.keyboard.press(key);
    await expect(tab).toBeFocused();
    await expect(tab).toHaveAttribute("aria-selected", "true");
  }
  await page.mouse.move(900, 500);
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    const { violations } = await new AxeBuilder({ page }).include(".overview-cols").withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map((v) => `${scheme} ${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  }
});

test("162 and 163: the Overall summary's sections, selection, alerts, and a recently completed release's PROD note", async ({ page }) => {
  test.setTimeout(120_000);
  const version = `v9.6.${Date.now() % 100000}`;
  await completedRelease(version);
  await signIn(page, "maya@lumenlabs.test", "/");
  const card = page.locator(".card", { has: page.getByRole("heading", { name: "Overall summary" }) });

  // 163 AC-1: the sections come in their order, each labelled by its heading and present only when it has rows.
  const order = ["Pending decisions", "Active alerts", "Recently completed releases"];
  await expect(card.getByRole("heading", { level: 3 }).last()).toHaveText("Recently completed releases");
  const sections = await card.getByRole("heading", { level: 3 }).allTextContents();
  expect(sections).toEqual(order.filter((g) => sections.includes(g)));
  for (const name of sections) await expect(card.getByRole("region", { name })).toBeVisible();
  await expect(card.locator("table")).toHaveCount(0);

  // 162 AC-3, AC-4 and 163 AC-5: the new release leads its section; Export downloads its PROD note, from the keyboard.
  const released = card.getByRole("region", { name: "Recently completed releases" });
  await expect(released.getByRole("link", { name: "View all completed releases" })).toHaveAttribute("href", "/delivery/releases?status=completed");
  await expect(released.getByRole("button", { name: "Add Recently completed releases to chat" })).toHaveCount(1);
  const rows = released.locator("li.os-row");
  expect(await rows.count()).toBeLessThanOrEqual(5);
  const row = rows.first();
  await expect(row).toContainText(`Contoso Portal ${version}`);
  await expect(row.locator(".os-meta span")).toHaveText([/^Completed [A-Z][a-z]{2} \d{1,2}$/, /^by Maya/]);
  await expect(row.getByRole("checkbox")).toHaveCount(0);
  await expect(row.getByRole("button", { name: `Add Contoso Portal ${version} to chat` })).toHaveCount(1);
  const exportLink = row.getByRole("link", { name: `Export PROD release note for Contoso Portal ${version}` });
  await exportLink.focus();
  await expect(exportLink).toBeFocused();
  const [download] = await Promise.all([page.waitForEvent("download"), page.keyboard.press("Enter")]);
  expect(download.suggestedFilename()).toBe(`Contoso Portal_PROD Release Note_${version}.docx`);

  // 163 AC-3: Select all, in the Pending decisions header, takes only its rows.
  const pending = card.getByRole("region", { name: "Pending decisions" });
  await expect(pending.getByRole("button", { name: "Approve selected" })).toBeDisabled();
  await pending.getByRole("checkbox", { name: "Select all decisions and approvals" }).check();
  for (const c of await pending.locator("li.os-row").getByRole("checkbox").all()) await expect(c).toBeChecked();
  await expect(pending.getByRole("button", { name: "Approve selected" })).toBeEnabled();
  await pending.getByRole("checkbox", { name: "Select all decisions and approvals" }).uncheck();
  await expect(card.locator(".os-alert").getByRole("checkbox")).toHaveCount(0);
  await expect(released.getByRole("checkbox")).toHaveCount(0);

  // 163 AC-6: at every width the card never scrolls sideways and nothing in a row overlaps.
  for (const width of [1440, 1024, 768, 375]) {
    await page.setViewportSize({ width, height: 900 });
    const bad = await card.evaluate((el) => {
      const out: string[] = [];
      if (el.scrollWidth > el.clientWidth + 1) out.push(`card scrolls ${el.scrollWidth} > ${el.clientWidth}`);
      for (const r of el.querySelectorAll(".os-row, .os-alert")) {
        const kids = [...r.children].map((k) => k.getBoundingClientRect()).filter((b) => b.width && b.height);
        kids.forEach((a, i) => kids.slice(i + 1).forEach((b) => {
          if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push(`overlap in "${r.textContent?.slice(0, 30)}"`);
        }));
      }
      return out;
    });
    expect(bad, `${width} px`).toEqual([]);
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  // 163 AC-8: axe in light and dark.
  await page.mouse.move(900, 500);
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map((v) => `${scheme} ${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  }
});

// 164: the summary shows the six oldest, and the e2e database holds older decisions than the fixtures' W42 timesheets,
// so for this test they are made the oldest (submitted in January); the returned function puts them back.
async function w42SubmittedFirst() {
  const url = Object.assign(new URL(process.env.DATABASE_MIGRATE_URL ?? "postgres://amax:amax@127.0.0.1:5440/amax"), { pathname: `/${process.env.E2E_DB ?? "amax_e2e"}` }).toString();
  const db = postgres(url, { max: 1, onnotice: () => {} });
  const before = await db`select id, submitted_at from time.week where status = 'submitted' and iso_year = 2026 and iso_week = 42`;
  await db`update time.week set submitted_at = '2026-01-05T09:00:00Z' where id in ${db(before.map((r) => r.id as string))}`;
  return async () => {
    for (const r of before) await db`update time.week set submitted_at = ${r.submitted_at as Date} where id = ${r.id as string}`;
    await db.end();
  };
}

test("164 AC-1, AC-2, AC-3 and AC-8 a timesheet waiting for approval is one row per person and week", async ({ page }) => {
  const restore = await w42SubmittedFirst();
  try { await approvals(page); } finally { await restore(); }
});

async function approvals(page: Page) {
  await signIn(page, "maya@lumenlabs.test", "/");
  const pending = page.locator(".card", { has: page.getByRole("heading", { name: "Overall summary" }) }).getByRole("region", { name: "Pending decisions" });
  const weeks = pending.locator("li.os-row", { hasText: /, W42 timesheet/ });
  await expect(weeks.first()).toBeVisible();
  expect(await weeks.count()).toBeGreaterThanOrEqual(2);
  const first = weeks.first();
  const name = (await first.locator(".os-title").innerText()).split(",")[0];
  await expect(first.locator(".os-tag")).toHaveText("Approval");
  await expect(first.locator(".os-meta")).toContainText("Oct 12 – Oct 18");
  await expect(first.locator(".os-meta")).toContainText(/[\d.]+ h, \d+% from agents · Submitted/);
  await expect(first.getByRole("button", { name: `Add ${name}, W42 timesheet to chat` })).toHaveCount(1);
  await first.getByRole("button", { name: "Review" }).click();
  await expect(page.getByLabel("Message amax")).toHaveValue(`Review ${name}'s W42 timesheet`);

  // AC-3: two people's weeks, chosen together, go to chat as one request; chat approves only after its confirm.
  await weeks.nth(0).getByRole("checkbox").check();
  await weeks.nth(1).getByRole("checkbox").check();
  await pending.getByRole("button", { name: "Approve selected" }).click();
  await expect(page.getByLabel("Message amax")).toHaveValue("Approve these 2 items");

  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await pending.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), `${width} px`).toBe(true);
  }
}
