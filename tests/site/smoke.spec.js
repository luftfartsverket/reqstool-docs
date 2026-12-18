const { test, expect } = require("@playwright/test");

test("home renders", async ({ page }, testInfo) => {
  const response = await page.goto("/");
  expect(response.status()).toBe(200);
  await expect(page).toHaveTitle(/reqstool/i);
  await expect(page.locator("main h1, article h1").first()).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("home.png"), fullPage: true });
});

test("home has no horizontal scroll at 375 px", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("every internal link on home resolves", async ({ page, request, baseURL }) => {
  await page.goto("/");
  const hrefs = await page.$$eval("a[href]", (anchors) => anchors.map((a) => a.href));
  const internal = [...new Set(hrefs.filter((href) => href.startsWith(baseURL)).map((href) => href.split("#")[0]))];
  expect(internal.length).toBeGreaterThan(0);
  for (const href of internal) {
    const response = await request.get(href);
    expect(response.status(), href).toBeLessThan(400);
  }
});
