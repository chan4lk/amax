import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./ask";

async function openAddPerson(page: Page) {
  await signIn(page, "maya@lumenlabs.test", "/hr");
  await page.getByRole("button", { name: /Ask amax/i }).click();
  const chat = page.locator("aside#chat");
  await chat.getByRole("button", { name: "Add a person" }).click();
  await chat.getByRole("radio", { name: /Enter details manually/ }).click();
  return chat;
}

test("210 review: Escape closes an open pick list first, then the drawer", async ({ page }) => {
  const chat = await openAddPerson(page), card = chat.locator(".cc").last();
  await card.getByLabel("Name").fill("Escape Test Person");
  await card.locator(".btn-continue").click();
  const role = card.getByRole("combobox", { name: "Role" });
  await role.fill("QA");
  await expect(role).toHaveAttribute("aria-expanded", "true");
  await role.press("Escape");
  await expect(role).toHaveAttribute("aria-expanded", "false");
  await expect(chat).toHaveClass(/\bopen\b/);
  await expect(chat).not.toHaveAttribute("inert", "");
  await role.press("Escape");
  await expect(chat).toHaveAttribute("inert", "");
});

test("210 review: an open card asked for again closes History and shows the card", async ({ page }) => {
  const chat = await openAddPerson(page), log = chat.getByRole("log", { name: "Conversation" });
  for (const history of [true, false]) {
    if (history) {
      await chat.getByRole("button", { name: "Chat history" }).click();
      await expect(log).toBeHidden();
    }
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("amax:chat", { detail: { card: "add_person", prompt: "Add a person" } })));
    await expect(log).toBeVisible();
    await expect(chat.getByRole("button", { name: "Chat history" })).toHaveAttribute("aria-pressed", "false");
    await expect(chat.locator(".cc").last().getByLabel("Name")).toBeFocused();
  }
});

test("210 review: a page whose context can't be read drops the last page's suggestions", async ({ page }) => {
  await signIn(page, "maya@lumenlabs.test", "/hr");
  await page.getByRole("button", { name: /Ask amax/i }).click();
  const chat = page.locator("aside#chat");
  await expect(chat.getByRole("button", { name: "Add a person" })).toBeVisible();
  await page.route("**/*", (route) => (route.request().method() === "POST" && route.request().headers()["next-action"] ? route.abort() : route.continue()));
  await page.getByRole("link", { name: "Overview" }).first().click();
  await expect(page).toHaveURL((u) => u.pathname === "/");
  await expect(chat.getByRole("button", { name: "Add a person" })).toHaveCount(0, { timeout: 20_000 });
});
