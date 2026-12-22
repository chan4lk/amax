import { expect, test } from "@playwright/test";
import { signIn } from "./ask";

const CHIPS = ["Add a person", "Whose probation ends this month?", "Show this quarter's joiners", "Who reports to me?"];

test("205 AC1 the People chips are back after adding someone, closing amax and opening it again", async ({ page }) => {
  await signIn(page, "maya@lumenlabs.test", "/hr");
  const chat = page.locator("aside#chat");
  const chips = chat.locator('ul[aria-label="Suggestions for this page"] button');
  await page.getByRole("button", { name: /Ask amax/i }).click();
  await expect(chips).toContainText(CHIPS);
  await chat.getByRole("button", { name: "Add a person" }).click();
  await chat.getByRole("radio", { name: /Enter details manually/ }).click();
  await chat.getByRole("button", { name: "Fill it all at once" }).click();
  await chat.getByLabel("Name").fill("Chip Return Person");
  for (const [label, text] of [["Role", "QA engineer"], ["Department", "Engineering"], ["Reporting manager", "Nimal"]]) {
    const box = chat.getByRole("combobox", { name: label });
    await box.fill(text);
    await box.press("Enter");
  }
  await chat.getByRole("button", { name: "Today" }).first().click();
  await chat.getByRole("radio", { name: "Permanent" }).check();
  await chat.getByRole("button", { name: "Add Chip Return Person" }).click();
  await chat.getByRole("button", { name: "Add person", exact: true }).click();
  await expect(chat.locator(".cs-done-line").last()).toContainText("Chip Return Person added");
  await chat.getByRole("button", { name: "Close chat" }).click();
  await page.getByRole("button", { name: /Ask amax/i }).click();
  await expect(chips).toContainText(CHIPS);
});
