import { expect, test } from "@playwright/test";
import { signIn } from "./ask";

test("205 AC1 an open Add person card hides the chips, a second Add person goes back to it, and Cancel brings the chips back", async ({ page }) => {
  await signIn(page, "maya@lumenlabs.test", "/hr");
  const chat = page.locator("aside#chat");
  const chips = chat.locator('ul[aria-label="Suggestions for this page"]');
  await page.getByRole("button", { name: /Ask amax/i }).click();
  await expect(chips).toBeVisible();
  await chat.getByRole("button", { name: "Add a person" }).click();
  await chat.getByRole("radio", { name: /Enter details manually/ }).click();
  await chat.getByLabel("Name").fill("Only One Card");
  await chat.getByLabel("Name").press("Enter");
  await expect(chat.getByText("What's their role?")).toBeVisible();
  await expect(chips).toHaveCount(0);
  await chat.getByRole("button", { name: "Close chat" }).click();
  await page.locator("main").getByRole("button", { name: "Add person" }).click();
  await expect(chat).toHaveClass(/open/);
  await expect(chat.locator("form.cq")).toHaveCount(1);
  await expect(chat.locator(".cs-me")).toContainText("Only One Card");
  await expect(chat.getByRole("combobox", { name: "Role" })).toBeFocused();
  await chat.getByRole("button", { name: "Cancel" }).click();
  await expect(chips).toBeVisible();
  await chat.getByRole("button", { name: "Add a person" }).click();
  await chat.getByRole("radio", { name: /Enter details manually/ }).click();
  await expect(chat.getByLabel("Name")).toHaveCount(1);
  await expect(chat.getByLabel("Name")).toHaveValue("");
});
