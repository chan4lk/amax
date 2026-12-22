import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./ask";

const TAGS = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const CHIPS = ["Add a person", "Whose probation ends this month?", "Show this quarter's joiners", "Who reports to me?", "What can you help me do here?"];

async function openWelcome(page: Page) {
  await page.getByRole("button", { name: /Ask amax/i }).click();
  const welcome = page.locator("aside#chat .c-welcome");
  await expect(welcome.locator(".cw-greet")).toBeVisible();
  return welcome;
}

test("209 AC-6 AC-7 AC-8 AC-9 AC-10 the welcome on People: greeting, chips, reopen, mobile, reduced motion, axe, no hydration warning", async ({ page }) => {
  const warnings: string[] = [];
  page.on("console", (m) => { if (/hydrat/i.test(m.text())) warnings.push(m.text()); });
  await signIn(page, "maya@lumenlabs.test", "/hr");
  const chat = page.locator("aside#chat");
  let welcome = await openWelcome(page);
  await expect(welcome.locator(".cw-pill")).toHaveText("People assistant");
  await expect(welcome.locator(".cw-greet")).toContainText("Maya");
  await expect(welcome.locator(".cw-greet [aria-hidden=true]")).toHaveCount(await welcome.locator(".cw-greet span").count());
  await expect(welcome.getByRole("list", { name: "Suggestions for this page" }).getByRole("button")).toHaveText(CHIPS);
  await expect(chat.getByLabel("Message amax")).toHaveAttribute("placeholder", "Ask amax anything about your people…");
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const { violations } = await new AxeBuilder({ page }).include("aside#chat").withTags(TAGS).analyze();
    expect(violations.map((v) => `${scheme} ${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  }
  const first = await welcome.locator(".cw-hello").innerText();

  await chat.getByLabel("Message amax").fill("Who reports to me?");
  await page.keyboard.press("Enter");
  await expect(welcome).toHaveCount(0);
  await expect(chat.locator(".m.me")).toContainText("Who reports to me?");
  await expect(chat.getByRole("button", { name: "Send", exact: true })).toBeEnabled();
  await chat.getByRole("button", { name: "Close chat" }).click();
  welcome = await openWelcome(page);
  expect(await welcome.locator(".cw-hello").innerText()).not.toBe(first);
  await chat.getByRole("button", { name: "Chat history" }).click();
  await expect(chat.locator(".c-history")).toContainText("Who reports to me?");
  await chat.getByRole("button", { name: "Chat history" }).click();

  await welcome.getByRole("button", { name: "Add a person" }).click();
  await expect(chat.getByRole("heading", { name: "How would you like to add a new person?" })).toBeVisible();
  await expect(chat.locator(".c-welcome")).toHaveCount(0);
  await expect(chat.getByRole("list", { name: "Suggestions for this page" })).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await chat.getByRole("button", { name: "Close chat" }).click();
  welcome = await openWelcome(page);
  await expect(welcome.getByRole("list", { name: "Suggestions for this page" }).getByRole("button")).toHaveText(CHIPS);
  const log = await chat.locator(".c-log").boundingBox();
  const input = await chat.locator("form.c-input").boundingBox();
  expect(log!.y + log!.height).toBeLessThanOrEqual(input!.y + 1);
  expect(await page.evaluate(() => [".mw-arm", ".cw-greet", ".c-welcome .c-suggest li"].map((s) => getComputedStyle(document.querySelector(s)!).animationName))).toEqual(["none", "none", "none"]);
  expect(warnings).toEqual([]);
});
