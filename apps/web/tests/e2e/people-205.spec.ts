import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { signIn } from "./ask";

test("205 AC12 overdue probation rows say Review overdue, and the review rows pass axe, colour contrast included, in light and dark", async ({ page }) => {
  await signIn(page, "sahan@lumenlabs.test", "/hr/all");
  const flagged = page.locator("main tr.review-due, main tr.review-overdue");
  await expect(page.locator("main tr.review-overdue").first()).toContainText("Review overdue");
  for (const row of await page.locator("main tr.review-due").all()) await expect(row).toContainText("Review due");
  expect(await flagged.count()).toBeGreaterThan(0);
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const { violations } = await new AxeBuilder({ page }).include("tr.review-due").include("tr.review-overdue").withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map((v) => `${scheme} ${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  }
});
