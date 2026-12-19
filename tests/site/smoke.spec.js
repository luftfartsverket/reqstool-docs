const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;

function findOverflowing() {
  const viewport = document.documentElement.clientWidth;
  const scrolls = (element) => {
    for (let node = element.parentElement; node && node !== document.body; node = node.parentElement) {
      const overflowX = getComputedStyle(node).overflowX;
      if (overflowX === "auto" || overflowX === "scroll") return true;
    }
    return false;
  };
  const offenders = [];
  for (const element of document.body.querySelectorAll("*")) {
    const box = element.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) continue;
    if ((box.right > viewport + 1 || box.left < -1) && !scrolls(element)) {
      offenders.push(`${element.tagName.toLowerCase()}.${element.className}`.slice(0, 80));
    }
  }
  return offenders;
}

test("home renders", async ({ page }, testInfo) => {
  const response = await page.goto("/");
  expect(response.status()).toBe(200);
  await expect(page).toHaveTitle(/reqstool/i);
  await expect(page.locator("main h1, article h1").first()).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("home.png"), fullPage: true });
});

test("the overflow check flags a wide element", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  await page.evaluate(() => {
    const wide = document.createElement("div");
    wide.style.width = "2000px";
    wide.style.height = "10px";
    wide.className = "injected-wide";
    document.body.appendChild(wide);
  });
  const offenders = await page.evaluate(findOverflowing);
  expect(offenders.join()).toContain("injected-wide");
});

test("the overflow check flags an element clipped at the left edge", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  await page.evaluate(() => {
    const clipped = document.createElement("div");
    clipped.style.position = "relative";
    clipped.style.left = "-20px";
    clipped.style.width = "100px";
    clipped.style.height = "10px";
    clipped.className = "injected-left";
    document.body.appendChild(clipped);
  });
  const offenders = await page.evaluate(findOverflowing);
  expect(offenders.join()).toContain("injected-left");
});

test("home has nothing wider than the viewport at 375 px", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  expect(await page.evaluate(findOverflowing)).toEqual([]);
});

test("home stylesheets and scripts load", async ({ page, request }) => {
  await page.goto("/");
  const assets = await page.$$eval("link[rel=stylesheet], script[src]", (nodes) =>
    nodes.map((node) => node.href || node.src),
  );
  expect(assets.some((url) => url.endsWith(".css"))).toBe(true);
  expect(assets.some((url) => url.endsWith(".js"))).toBe(true);
  for (const url of assets.filter((url) => url.startsWith("http://127.0.0.1"))) {
    const response = await request.get(url);
    expect(response.status(), url).toBe(200);
  }
});

for (const scheme of ["light", "dark"]) {
  test(`home text contrast in ${scheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/");
    await page.evaluate((theme) => {
      document.documentElement.dataset.theme = theme;
    }, scheme);
    const results = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
    expect(
      results.violations.flatMap((violation) => violation.nodes.map((node) => node.target.join(" "))),
    ).toEqual([]);
  });
}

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

test("home jump links point at sections that exist", async ({ page }) => {
  await page.goto("/");
  const targets = await page.$$eval(".home .jump a[href^='#']", (anchors) => anchors.map((a) => a.getAttribute("href").slice(1)));
  expect(targets.length).toBeGreaterThanOrEqual(5);
  for (const id of targets) {
    await expect(page.locator(`.home [id="${id}"]`), id).toHaveCount(1);
  }
});

test("home hero has no GitHub button", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".home .buttons a")).toHaveText(["Get started", "See the demo"]);
});

test("home names no reqstool version and no Apache licence", async ({ page }) => {
  await page.goto("/");
  const text = await page.locator("body").innerText();
  expect(text).not.toMatch(/reqstool\s+v?\d+\.\d+/i);
  expect(text).not.toMatch(/Apache/);
});

test("home exit-code claim names the flag that makes it true", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".home")).toContainText("--check-all-reqs-met");
});

test("home explains the columns of the verbose status table", async ({ page }) => {
  await page.goto("/");
  const key = page.locator(".home").getByText(/each cell .* total, passed, failed, skipped and missing/i);
  await expect(key).toBeVisible();
});

test("home presents aviation as one of the most regulated industries", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".home h2", { hasText: /most regulated industries/i })).toHaveCount(1);
  await expect(page.locator(".home")).toContainText("LFV");
});

test("home lists code and build parts of each language group as bullets", async ({ page }) => {
  await page.goto("/");
  for (const language of ["Java", "Python", "TypeScript"]) {
    const group = page.locator(".home .sect2", { has: page.locator("h3", { hasText: new RegExp(`^${language}$`) }) });
    await expect(group.locator("ul li", { hasText: "In your code" }), language).toHaveCount(1);
    await expect(group.locator("ul li", { hasText: "In your build" }), language).toHaveCount(1);
  }
});

const ecosystemRepos = {
  "Command line client": "reqstool-client",
  "Demo project": "reqstool-demo",
  "Java annotations": "reqstool-java-annotations",
  "Maven plugin": "reqstool-java-maven-plugin",
  "Gradle plugin": "reqstool-java-gradle-plugin",
  "Python decorators": "reqstool-python-decorators",
  "Hatch plugin": "reqstool-python-hatch-plugin",
  "Poetry plugin": "reqstool-python-poetry-plugin",
  "TypeScript tags": "reqstool-typescript-tags",
  "VS Code extension": "reqstool-vscode",
  "reqstool AI": "reqstool-ai",
};

test("ecosystem cards link to their repository", async ({ page }) => {
  await page.goto("/");
  for (const [title, repo] of Object.entries(ecosystemRepos)) {
    const card = page.locator(".home .cards.tiles .card", { has: page.locator(".title", { hasText: new RegExp(`^${title}$`) }) });
    await expect(card, title).toHaveCount(1);
    await expect(card.locator("a"), title).toHaveCount(1);
    await expect(card.locator("a"), title).toHaveAttribute("href", `https://github.com/reqstool/${repo}`);
  }
});

test("clicking anywhere on an ecosystem card follows its link", async ({ page }) => {
  await page.route("https://github.com/**", (route) => route.fulfill({ body: "ok", contentType: "text/html" }));
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  const card = page.locator(".home .cards.tiles .card", { has: page.locator(".title", { hasText: /^Gradle plugin$/ }) });
  await card.click({ position: { x: 20, y: 60 } });
  await page.waitForURL(/reqstool-java-gradle-plugin/);
});

test("ecosystem card links show a focus state", async ({ page }) => {
  await page.goto("/");
  const link = page.locator(".home .cards.tiles .card a").first();
  await link.focus();
  const outline = await link.evaluate((el) => getComputedStyle(el.closest(".card")).outlineStyle);
  expect(outline).not.toBe("none");
});

test("home calls the plugin reqstool AI", async ({ page }) => {
  await page.goto("/");
  const text = await page.locator(".home").innerText();
  expect(text).toContain("reqstool AI");
  expect(text).not.toContain("reqstool-ai");
});

const viewports = { desktop: 1280, tablet: 768, phone: 375 };

for (const [name, width] of Object.entries(viewports)) {
  test(`build and check card sits below the two step cards at ${name} width`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const boxes = await page.$$eval(".home .cards.steps .card", (cards) =>
      cards.map((card) => {
        const { left, right, top, bottom } = card.getBoundingClientRect();
        return { left, right, top, bottom };
      }),
    );
    expect(boxes).toHaveLength(3);
    const [first, second, third] = boxes;
    expect(third.top).toBeGreaterThanOrEqual(Math.max(first.bottom, second.bottom));
    if (width >= 768) {
      expect(second.top).toBeCloseTo(first.top, 0);
      expect(third.right - third.left).toBeGreaterThan((first.right - first.left) * 1.9);
    }
    expect(third.left).toBeLessThanOrEqual(first.left + 1);
    expect(third.right).toBeGreaterThanOrEqual(Math.max(first.right, second.right) - 1);
  });

  test(`status output in the build and check card is readable at ${name} width`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const metrics = await page.evaluate(() => {
      const measure = (pre) => ({
        clientWidth: pre.clientWidth,
        scrollWidth: pre.scrollWidth,
        fontSize: parseFloat(getComputedStyle(pre).fontSize),
      });
      const card = [...document.querySelectorAll(".home .card")].find((c) => /Build and check/.test(c.textContent));
      const verbose = [...document.querySelectorAll(".home .listingblock")].find((b) => /verbosity verbose/.test(b.textContent));
      return { card: measure(card.querySelector("pre")), verbose: measure(verbose.querySelector("pre")) };
    });
    expect(metrics.card.scrollWidth).toBeLessThanOrEqual(metrics.card.clientWidth + 1);
    expect(metrics.card.fontSize).toBeGreaterThanOrEqual(11);
    expect(metrics.verbose.fontSize).toBeGreaterThanOrEqual(11);
    if (width >= 768) {
      expect(metrics.verbose.scrollWidth).toBeLessThanOrEqual(metrics.verbose.clientWidth + 1);
    }
  });
}
