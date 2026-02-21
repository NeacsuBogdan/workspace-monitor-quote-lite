import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.clear();
  });
});

test("loads stream, adds symbol, opens quote, creates alert, and receives trigger", async ({ page }) => {
  await page.goto("/monitor");

  await expect(page.getByTestId("monitor-page")).toBeVisible();
  await expect(page.getByTestId("visible-rows-banner")).toContainText("Visible rows:");

  await expect
    .poll(async () => page.getByTestId("connection-status").innerText(), {
      timeout: 25_000
    })
    .toBe("Live");

  await page.getByTestId("search-input").fill("IBM");
  await page.getByTestId("add-symbol-button").click();

  const ibmRow = page.getByTestId("monitor-row-IBM").first();
  await expect(ibmRow).toBeVisible();
  await ibmRow.click();

  await expect(page.getByTestId("quote-symbol")).toHaveText("IBM");

  await page.getByTestId("alerts-symbol-select").selectOption("IBM");
  await page.getByTestId("alerts-condition-select").selectOption("last_gt");
  await page.getByTestId("alerts-threshold-input").fill("0");
  await page.getByTestId("alerts-add-button").click();

  await expect(page.getByTestId("alerts-rules-list")).toContainText("IBM");
  await expect(page.getByTestId("alert-toast-message").first()).toContainText("IBM", {
    timeout: 25_000
  });
  await expect(page.getByTestId("alerts-history-list")).toContainText("IBM");
});

test("shows monitor empty state when filter excludes all rows", async ({ page }) => {
  await page.goto("/monitor");

  await expect(page.getByTestId("monitor-page")).toBeVisible();
  await page.getByTestId("filter-input").fill("no-match-symbol-xyz");
  await expect(page.getByTestId("monitor-empty-state")).toContainText("No rows match");
});

test("shows symbols error state when symbols endpoint fails", async ({ page }) => {
  await page.route("**/api/symbols", async (route) => {
    await route.fulfill({
      status: 503,
      body: "backend unavailable"
    });
  });

  await page.goto("/monitor");
  await expect(page.getByTestId("symbols-error-state")).toBeVisible();
  await expect(page.getByTestId("symbols-error-state")).toContainText("Request failed");
});
