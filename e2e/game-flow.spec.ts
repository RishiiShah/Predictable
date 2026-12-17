import { expect, test } from "@playwright/test";

test("plays a full 18-choice run from start to report, card preview, and rematch", async ({
  page,
}) => {
  await page.goto("/");

  await page.getByRole("button", { name: "Play" }).click();

  // 6 warm-up choices
  for (let i = 1; i <= 6; i += 1) {
    await expect(page.getByText(`WARM-UP ${i}/6`)).toBeVisible();
    await page.locator(".choice-card").first().click();
  }

  // 12 scored rounds
  for (let r = 1; r <= 12; r += 1) {
    await expect(page.getByText(`ROUND ${r}/12`)).toBeVisible();
    await expect(
      page.getByText(`SEALED PREDICTION · ROUND ${r}`),
    ).toBeVisible();
    await page.locator(".choice-card").first().click();
    await expect(page.locator(".prediction-seal--opened")).toBeVisible();
    await page.locator('[data-action="next-round"]').click();
  }

  // Report screen
  await expect(page.getByText("Final Scorecard · 12 Scored Rounds")).toBeVisible();
  await page.locator('[data-action="toggle-title-evidence"]').click();
  await expect(page.locator(".title-evidence")).toBeVisible();

  // Self-report
  await page.locator('[data-fool="yes"]').click();
  await expect(page.locator(".self-report-joke")).toBeVisible();

  // Card preview
  await page.locator('[data-action="preview-card"]').click();
  await expect(page.locator(".card-preview-panel")).toBeVisible();
  await expect(page.locator(".card-preview-img")).toHaveAttribute(
    "src",
    /^data:image\/png;base64,/,
  );

  // Rematch with same questions
  await page.locator('[data-action="same-questions"]').click();
  await expect(page.getByText("WARM-UP 1/6")).toBeVisible();
});

test("resumes progress on reload and handles invalid challenge links", async ({
  page,
}) => {
  await page.goto("/#v=99&s=oldseed");
  await expect(page.locator(".notice-banner--warning")).toBeVisible();

  await page.getByRole("button", { name: "Play" }).click();
  await page.locator(".choice-card").first().click();
  await expect(page.getByText("WARM-UP 2/6")).toBeVisible();

  await page.reload();
  await expect(page.getByText("WARM-UP 2/6")).toBeVisible();
});

test("plays a 20-round Mind-Read Blitz run", async ({ page }) => {
  await page.goto("/");
  await page.locator('[data-mode="blitz"]').click();

  for (let i = 0; i < 20; i += 1) {
    await page.locator(".blitz-btn").first().click();
  }

  await expect(page.getByText("Run complete. Want a rematch?")).toBeVisible();
  await expect(page.getByText("20/20")).toBeVisible();
});

test("plays a 15-round Rock Paper Scissors AI match", async ({ page }) => {
  await page.goto("/");
  await page.locator('[data-mode="rps"]').click();

  for (let i = 0; i < 15; i += 1) {
    await page.locator(".rps-btn").first().click();
  }

  await expect(page.getByText("Match complete. Want another round?")).toBeVisible();
  await expect(page.getByText("EXACT READS")).toBeVisible();
});

test("plays Space Heist story campaign and 1-or-2 Bluff", async ({ page }) => {
  await page.goto("/");
  await page.locator('[data-story="heist"]').click();

  for (let i = 0; i < 10; i += 1) {
    await page.locator(".story-btn").first().click();
  }
  await expect(page.getByText("Epilogue")).toBeVisible();

  await page.locator('[data-action="exit-story"]').first().click();
  await page.locator('[data-mode="oddeven"]').click();

  for (let i = 0; i < 15; i += 1) {
    await page.locator(".oe-btn").first().click();
  }
  await expect(page.getByText("Bluff duel complete. Rematch?")).toBeVisible();
});
