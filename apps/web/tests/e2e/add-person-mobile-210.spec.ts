import { expect, test } from "@playwright/test";
import { signIn } from "./ask";

test("210 AC10 at 390 px: no sideways scroll, a one-line placeholder ending in …, and no motion with reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page, "maya@lumenlabs.test", "/hr");
  const chat = page.locator("aside#chat");
  await page.getByRole("button", { name: /Ask amax/i }).click();
  const box = chat.locator(".c-input textarea");
  expect(await box.evaluate((el) => [getComputedStyle(el).whiteSpace, getComputedStyle(el).textOverflow, el.clientHeight < 44])).toEqual(["nowrap", "ellipsis", true]);
  await chat.getByRole("button", { name: "Add a person" }).click();
  await chat.getByRole("radio", { name: /Enter details manually/ }).click();
  await expect(chat.locator(".cs-am").last()).toHaveCSS("animation-name", "none");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(await chat.locator(".c-log").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  const [form, input] = [await chat.locator("form.cq").boundingBox(), await chat.locator(".c-input").boundingBox()];
  expect(form!.y).toBeLessThan(input!.y);
});
