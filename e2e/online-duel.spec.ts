import { expect, test, type Browser, type Page } from "@playwright/test";

async function createRoom(page: Page, name: string): Promise<string> {
  await page.goto("/");
  await page.locator('input[name="name"]').fill(name);
  await page.getByRole("button", { name: "Create room" }).click();
  await expect(
    page.getByRole("heading", { name: "Invite a friend to play live" }),
  ).toBeVisible();
  const link = await page.locator(".room-share-link").textContent();
  const code = new URL(link ?? "").searchParams.get("room");
  expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  expect(new URL(page.url()).searchParams.get("room")).toBe(code);
  return code!;
}

async function joinRoomFromLink(
  page: Page,
  code: string,
  name: string,
): Promise<void> {
  await page.goto(`/?room=${code}`);
  await expect(
    page.getByRole("heading", { name: "Join a friend live" }),
  ).toBeVisible();
  await page.locator('input[name="name"]').fill(name);
  await page.getByRole("button", { name: "Join room" }).click();
}

async function clickEnabledChoice(pages: Page[]): Promise<Page> {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    for (const page of pages) {
      const button = page.locator(".choice-card:not([disabled])").first();
      if ((await button.count()) > 0) {
        try {
          await button.click({ timeout: 1_000 });
          return page;
        } catch {
          // The screen re-rendered between the check and the click.
        }
      }
    }
    await pages[0].waitForTimeout(50);
  }
  throw new Error("No enabled choice button appeared for either player.");
}

async function startTwoPlayerRoom(
  browser: Browser,
): Promise<{ alex: Page; sam: Page; code: string }> {
  const contextA = await browser.newContext();
  const contextB = await browser.newContext();
  const alex = await contextA.newPage();
  const sam = await contextB.newPage();
  const code = await createRoom(alex, "Alex");
  await joinRoomFromLink(sam, code, "Sam");
  await expect(alex.locator(".arena")).toBeVisible();
  await expect(sam.locator(".arena")).toBeVisible();
  await expect(alex.getByText("ROUND 1/12")).toBeVisible();
  await expect(sam.getByText("ROUND 1/12")).toBeVisible();
  return { alex, sam, code };
}

test("two players finish a live duel, reconnect, rematch, and leave", async ({
  browser,
}) => {
  const { alex, sam } = await startTwoPlayerRoom(browser);
  const players = [alex, sam];

  // Round 1: Alex predicts, Sam chooses. Sam must not see the sealed guess.
  await expect(alex.getByText("LOCK IN YOUR READ")).toBeVisible();
  await expect(sam.getByText("ALEX IS THINKING")).toBeVisible();
  expect(await clickEnabledChoice(players)).toBe(alex);
  await expect(alex.locator(".seal-title")).toHaveText("GUESS SEALED");
  await expect(sam.locator(".seal-title")).toHaveText(
    "GUESS SEALED · YOUR TURN",
  );
  await expect(sam.locator(".choice-card--machine")).toHaveCount(0);
  expect(await clickEnabledChoice(players)).toBe(sam);
  for (const page of players) {
    await expect(page.locator(".prediction-seal--opened")).toBeVisible();
    await expect(page.locator(".outcome-badge--hit")).toBeVisible();
  }
  await alex.locator('[data-action="next-round"]').click();
  for (const page of players) {
    await expect(page.getByText("ROUND 2/12")).toBeVisible();
  }

  // Reloading Sam's tab reconnects the same seat from stored session data.
  await sam.reload();
  await expect(sam.getByText("ROUND 2/12")).toBeVisible();
  await expect(sam.locator(".choice-card:not([disabled])")).toHaveCount(2);
  await expect(alex.locator(".room-banner")).toHaveCount(0);

  // Finish rounds 2 through 12. Both players always pick left, so every
  // prediction lands and the predictors split the rounds 6-6.
  for (let round = 2; round <= 12; round += 1) {
    await expect(alex.getByText(`ROUND ${round}/12`)).toBeVisible();
    await expect(sam.getByText(`ROUND ${round}/12`)).toBeVisible();
    await clickEnabledChoice(players);
    await clickEnabledChoice(players);
    for (const page of players) {
      await expect(page.locator(".prediction-seal--opened")).toBeVisible();
    }
    await alex.locator('[data-action="next-round"]').click();
  }

  for (const page of players) {
    await expect(page.locator(".report-hero")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "It's a draw." }),
    ).toBeVisible();
    await expect(page.locator(".habit-stats")).toHaveCount(2);
    await expect(
      page.locator(".habit-stats").first().getByText("Guessed right:"),
    ).toBeVisible();
  }
  await alex.locator('.history-details summary').click();
  await expect(alex.locator(".history-item")).toHaveCount(12);

  // Both players must accept the rematch before a fresh match starts.
  await alex.locator('[data-action="rematch"]').click();
  await expect(
    alex.getByRole("button", { name: "Waiting for opponent…" }),
  ).toBeDisabled();
  await expect(
    sam.getByRole("button", { name: "Rematch" }),
  ).toBeEnabled();
  await sam.locator('[data-action="rematch"]').click();
  for (const page of players) {
    await expect(page.getByText("ROUND 1/12")).toBeVisible();
    await expect(page.locator(".arena")).toBeVisible();
  }

  // Alex leaves mid-match; Sam returns to the room lobby.
  await alex.locator('[data-action="request-leave"]').click();
  await alex.locator('[data-action="confirm-leave"]').click();
  await expect(
    alex.getByRole("heading", { name: "How predictable are you?" }),
  ).toBeVisible();
  expect(new URL(alex.url()).searchParams.has("room")).toBe(false);
  await expect(
    sam.getByRole("heading", { name: "Invite a friend to play live" }),
  ).toBeVisible();
  await sam.locator('[data-action="leave-room"]').click();
  await expect(
    sam.getByRole("heading", { name: "How predictable are you?" }),
  ).toBeVisible();
  expect(new URL(sam.url()).searchParams.has("room")).toBe(false);
});

test("a third player sees a room-full error and returns to start", async ({
  browser,
}) => {
  const { alex, sam, code } = await startTwoPlayerRoom(browser);
  const contextC = await browser.newContext();
  const casey = await contextC.newPage();

  await joinRoomFromLink(casey, code, "Casey");
  await expect(
    casey.getByRole("heading", { name: "Can't join this room" }),
  ).toBeVisible();
  await expect(
    casey.getByText(/already has two players/i),
  ).toBeVisible();

  await casey.getByRole("button", { name: "Back to start" }).click();
  await expect(
    casey.getByRole("heading", { name: "How predictable are you?" }),
  ).toBeVisible();
  expect(new URL(casey.url()).searchParams.has("room")).toBe(false);

  // The original players keep playing.
  await expect(alex.getByText("ROUND 1/12")).toBeVisible();
  await expect(sam.getByText("ROUND 1/12")).toBeVisible();
  await expect(alex.locator(".arena")).toBeVisible();
});
