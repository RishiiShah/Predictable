import { expect, test } from "@playwright/test";

test("shows the game introduction and play action", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "How predictable are you?" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
  await expect(page.getByText("Answers stay on this device")).toBeVisible();
});

test("fits a 320px viewport without horizontal scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/");

  const documentWidth = await page.evaluate(
    () => document.documentElement.scrollWidth,
  );
  expect(documentWidth).toBeLessThanOrEqual(320);
  await expect(page.getByRole("button", { name: "Play" })).toBeInViewport();
});

test("lets players change the machine style without crowding the start screen", async ({
  page,
}) => {
  await page.goto("/");

  const settings = page.locator(".difficulty-settings");
  await expect(settings).not.toHaveAttribute("open", "");
  await settings.locator("summary").click();
  await page.getByRole("button", { name: "Medium", exact: true }).click();

  await expect(settings.locator("summary")).toContainText("Medium");
});
