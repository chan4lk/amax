import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { signIn } from "./ask";

const TAGS = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];

async function axe(page: Page) {
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const { violations } = await new AxeBuilder({ page }).include("form.cq").withTags(TAGS).analyze();
    expect(violations.map((v) => `${scheme} ${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  }
}

async function press(page: Page, target: Locator, key = "Tab") {
  await expect(target).toBeEnabled();
  for (let i = 0; i < 15 && !(await target.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press(key);
  await expect(target).toBeFocused();
  await page.keyboard.press("Enter");
}

async function pick(page: Page, box: Locator, text: string) {
  await expect(box).toBeFocused();
  await page.keyboard.type(text);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
}

test("206 AC1 AC7 AC9 add a person by questions with the keyboard only, one add at a time, axe in light and dark", async ({ page }) => {
  await signIn(page, "maya@lumenlabs.test", "/hr");
  const chat = page.locator("aside#chat");
  const ask = chat.locator("form.cq");
  const next = ask.locator('button[type="submit"]');
  await page.getByRole("button", { name: /Ask amax/i }).click();
  await press(page, chat.getByRole("button", { name: "Add a person" }), "Shift+Tab");
  await expect(chat.getByRole("radio", { name: /Enter details manually/ })).toBeFocused();
  await page.keyboard.press("Space");
  await expect(chat.getByText("Let's add them. I'll ask one thing at a time.")).toBeVisible();
  await expect(ask.locator(".cs-step")).toHaveText("1 of 7");
  await expect(ask.getByLabel("Name")).toBeFocused();
  await axe(page);
  await page.keyboard.type("Keyboard Only Person");
  await page.keyboard.press("Enter");
  await expect(ask.locator(".cs-me")).toContainText("Keyboard Only Person");
  await page.locator("main").getByRole("button", { name: "Add person" }).focus();
  await page.keyboard.press("Enter");
  await expect(ask).toHaveCount(1);
  await pick(page, ask.getByRole("combobox", { name: "Role" }), "QA engineer");
  await pick(page, ask.getByRole("combobox", { name: "Department" }), "Engineering");
  await expect(ask.getByRole("radio", { name: /^Today/ })).toBeFocused();
  await page.keyboard.press("Space");
  await press(page, next);
  await expect(ask.getByRole("radio", { name: "Permanent" })).toBeFocused();
  await page.keyboard.press("Space");
  await press(page, next);
  await pick(page, ask.getByRole("combobox", { name: "Reporting manager" }), "Nimal");
  await expect(ask.locator(".cq-ask")).toHaveText("Which region will they work in?");
  await expect(next).toHaveAccessibleName("Review");
  await press(page, next);
  await expect(chat.getByText("Add Keyboard Only Person?")).toBeVisible();
  await press(page, chat.getByRole("button", { name: "Add person", exact: true }));
  await expect(chat.locator(".cs-done-line").last()).toContainText("Keyboard Only Person added");
});
