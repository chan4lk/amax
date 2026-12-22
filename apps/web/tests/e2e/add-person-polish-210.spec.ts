import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { signIn } from "./ask";

const TAGS = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const DATE = /\(\d{1,2} [A-Z][a-z]{2} \d{4}\)/;

async function axe(page: Page, where: string) {
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const { violations } = await new AxeBuilder({ page }).include(where).withTags(TAGS).analyze();
    expect(violations.map((v) => `${scheme} ${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  }
  await page.emulateMedia({ colorScheme: "light" });
}

async function choose(card: Locator, label: string, text: string) {
  await card.getByRole("combobox", { name: label }).fill(text);
  await card.getByRole("combobox", { name: label }).press("Enter");
}

test("210 AC1-AC8 AC10 the polished Add person flow: start, bubbles, cards, dates, length, summary and Done, axe in light and dark", async ({ page }) => {
  await signIn(page, "maya@lumenlabs.test", "/hr");
  const chat = page.locator("aside#chat"), card = chat.locator(".cc").last(), go = card.locator(".btn-continue");
  await page.getByRole("button", { name: /Ask amax/i }).click();
  await chat.getByRole("button", { name: "Add a person" }).click();
  await expect(card.getByRole("heading", { name: "How would you like to add a new person?" })).toBeVisible();
  const upload = card.getByRole("radio", { name: /Upload a document/ });
  await expect(upload).toBeDisabled();
  await expect(card.locator(".cs-soon")).toHaveText("Coming soon");
  await expect(card.getByRole("radio", { name: /Enter details manually/ })).toBeFocused();
  await expect(upload).toHaveAccessibleDescription(/Coming soon/);
  await expect(chat.getByText("Let's add them. I'll ask one thing at a time.")).toHaveCount(0);
  await axe(page, "aside#chat .cc");
  await card.locator(".cs-opt.off").click({ force: true });
  await expect(card.getByRole("heading", { name: "How would you like to add a new person?" })).toBeVisible();
  await card.getByRole("radio", { name: /Enter details manually/ }).click();
  await expect(card.locator(".cs-step")).toHaveText("1 of 7");
  await expect(chat.getByText("Let's add them. I'll ask one thing at a time.")).toHaveCount(1);
  await expect(chat.getByText("Confirm · Add to HR")).toHaveCount(0);
  await expect(go).toHaveText("Continue→");
  await card.getByLabel("Name").fill("Polish Test Person");
  await go.click();
  await expect(card.locator(".cs-me")).toContainText("Polish Test Person");
  for (const [label, text] of [["Role", "QA engineer"], ["Department", "Engineering"]]) { await choose(card, label, text); await go.click(); }
  for (const name of [/^Today/, /^Next Monday/, /^1st of next month/]) await expect(card.getByRole("radio", { name })).toHaveAccessibleDescription(DATE);
  await card.getByText("Next Monday").click();
  await go.click();
  await expect(card.locator(".cq-ask")).toHaveText("What contract type should they be on?");
  await card.getByRole("radio", { name: /Permanent/ }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(card.getByRole("radio", { name: /Probation/ })).toBeChecked();
  await expect(card.locator(".cs-step")).toHaveText("5 of 8");
  await axe(page, "aside#chat .cc");
  await go.click();
  await expect(card.locator(".cq-ask")).toHaveText("How long should the probation be?");
  await expect(card.getByRole("radio", { name: "6 months" })).toBeChecked();
  await expect(card.locator(".cs-calc")).toContainText(/Probation ends on \d{1,2} [A-Z][a-z]{2} \d{4}/);
  await card.getByText("Other (custom)").click();
  await expect(card.getByLabel("Probation end date")).toBeVisible();
  await card.getByText("6 months").click();
  await go.click();
  await choose(card, "Reporting manager", "Nimal");
  await go.click();
  await expect(go).toHaveText("Review→");
  await go.click();
  await expect(card.getByText("Add Polish Test Person?")).toBeVisible();
  await expect(card.locator(".cs-tick")).toHaveCount(8);
  await expect(card.locator(".cs-none")).toHaveText("Not given");
  await expect(card.getByText("Nothing is saved until you confirm.")).toBeVisible();
  await axe(page, "aside#chat .cc");
  await card.getByRole("button", { name: "Add person", exact: true }).click();
  const done = chat.locator(".cs-done").last();
  await expect(done.locator("h3 + .cs-done-who")).toHaveText("Polish Test Person");
  await expect(done.getByText(/Polish Test Person (joins on|added)/)).toHaveCount(1);
  await expect(done.getByRole("link", { name: "View their profile" })).toHaveAttribute("href", /^\/hr\/p\/[A-Z]+-\d+$/);
  await axe(page, "aside#chat .cs-done");
  await done.getByRole("button", { name: "Add another person" }).click();
  await expect(chat.getByRole("heading", { name: "How would you like to add a new person?" })).toBeVisible();
});
