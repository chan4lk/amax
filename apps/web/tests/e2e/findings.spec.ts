import { expect, test } from "@playwright/test";
import { askAndConfirm, signIn } from "./ask";
import { reviewedProposal } from "./findings-seed";

test("209 AC-5 and AC-6 a proposal's findings show open first, and one closes and reopens through chat", async ({ page }) => {
  test.setTimeout(120_000);
  const key = `RVW-${String(Date.now() % 1_000_000).padStart(6, "0")}`;
  await reviewedProposal(key);
  await signIn(page, "maya@lumenlabs.test", `/delivery/proposals/${key}`);
  const card = page.getByRole("region", { name: "Review findings" });
  await expect(card.getByText("1 open")).toBeVisible();
  await expect(card.locator("tbody tr b:first-child").first()).toHaveText(`${key}-F2`);
  await expect(card.getByRole("row").filter({ hasText: `${key}-F1` })).toContainText("Resolved in round 3");

  await askAndConfirm(page, card.getByRole("button", { name: `Ask to close ${key}-F2` }), { pin: `${key}-F2 major finding`, prompt: `Close finding ${key}-F2. Reason: `, type: "Fixed by a later change", confirm: "Close finding", done: `Done: ${key}-F2 is closed` });
  const row = card.getByRole("row").filter({ hasText: `${key}-F2` });
  await expect(row).toContainText("Closed by Maya Fernando");
  await expect(row).toContainText("“Fixed by a later change”");
  await expect(card.getByText("None open")).toBeVisible();

  await askAndConfirm(page, card.getByRole("button", { name: `Ask to reopen ${key}-F2` }), { pin: `${key}-F2 major finding`, prompt: `Reopen finding ${key}-F2`, confirm: "Reopen finding", done: `Done: ${key}-F2 is open again` });
  await expect(card.getByText("1 open")).toBeVisible();
});
