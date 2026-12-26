const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
const { chromium, firefox, webkit } = require("playwright");
const engine = process.env.BROWSER || "chrome";

// macOS WebKit uses Option-Tab to include links in keyboard traversal.
const tab = engine === "webkit" ? "Alt+Tab" : "Tab";

const demos = [
  "https://riskfit-liard.vercel.app/",
  "https://zlx0071.github.io/living-prd/",
];

async function checkProfile(page) {
  const intro = await page.innerText("#hero");
  assert.match(intro, /大数据公司/);
  assert.match(intro, /AI PoC/);
  assert.match(intro, /智能体/);
  assert.match(intro, /售前工程师/);
  assert.match(intro, /解决方案架构师/);
  assert.match(await page.innerText("#contact"), /技术型销售/);
  assert.doesNotMatch(
    await page.innerText("main"),
    /AI\s*产品经理|产品经理实习/,
  );
  assert.equal(await page.locator("#hero a[href^=http]").count(), 0);
  assert.equal(
    await page.locator("main section").nth(1).getAttribute("id"),
    "about",
  );
  assert(await page.locator("#about").isVisible());
  assert.equal(await page.getByRole("region").count(), 5);
  assert.equal(
    await page
      .locator('a[target="_blank"]:not([aria-label*="新标签页"])')
      .count(),
    0,
  );
  assert.equal(await page.getByRole("link", { name: /Living PRD/ }).count(), 2);
  assert.equal(
    await page.locator('[role="status"][aria-live="polite"]').count(),
    1,
  );
  const actions = page.locator(".actions a");
  assert.deepEqual(
    await actions.evaluateAll((links) => links.map((link) => link.hash)),
    ["#about", "#projects"],
  );
  for (const link of await actions.all()) {
    const box = await link.boundingBox();
    assert(box.y >= 0 && box.y + box.height <= page.viewportSize().height);
  }
  assert.equal(await page.locator('a[href*="interview"]').count(), 0);
  await actions.first().click();
  await page.waitForURL((url) => url.hash === "#about");
  const study = page.locator("#case-study");
  assert(await study.isVisible());
  assert.match(await study.innerText(), /已脱敏/);
  assert.equal(await study.locator("dt").count(), 2);
  assert.match(await study.innerText(), /已知作者/);
  assert.match(await study.innerText(), /下一轮/);
  assert.equal(await study.locator("a, img").count(), 0);
  await page.click(".brand");
  await page.waitForURL((url) => url.hash === "#hero");
  await actions.last().click();
  await page.waitForURL((url) => url.hash === "#projects");
}

async function checkDemos(page) {
  // Intercept new tabs at context level before the first navigation.
  await page.context().route(/^https?:/, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<title>Test demo</title>",
    }),
  );
  const actions = page.locator("article .links a:not([href*='github.com/'])");
  assert.equal(await actions.count(), demos.length);
  for (const [index, expected] of demos.entries()) {
    const link = actions.nth(index);
    assert((await link.boundingBox()).height >= 44);
    const popup = page.waitForEvent("popup");
    if (page.viewportSize().width === 390) await link.tap();
    else await link.press("Enter");
    const demo = await popup;
    await demo.waitForURL(expected);
    assert.equal(await demo.title(), "Test demo");
    assert(await demo.evaluate(() => window.opener === null));
    await demo.close();
  }
}

async function checkLargeText(page) {
  const paragraph = page.locator("#about p").first();
  const size = () =>
    paragraph.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const initial = await size();
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  assert.equal(await size(), initial * 2);
  await page.waitForFunction(
    () => !document.querySelector("header").classList.contains("pinned"),
  );
  assert(
    await page.evaluate(() => {
      const root = document.documentElement;
      return (
        root.scrollWidth <= innerWidth &&
        matchMedia("(prefers-reduced-motion: reduce)").matches &&
        getComputedStyle(root).scrollBehavior === "auto" &&
        document.getAnimations().length === 0
      );
    }),
  );
  const about = page.locator('nav a[href="#about"]');
  await about.press("Enter");
  await page.waitForURL((url) => url.hash === "#about");
  assert(await page.locator("#about:focus").count());
  const title = await page.locator("#about h2").boundingBox();
  const header = await page.locator("header").boundingBox();
  assert(
    title.y >= Math.max(0, header.y + header.height) &&
      title.y < page.viewportSize().height,
  );
  const email = page.locator('[href^="mailto:"]');
  await email.focus();
  const rect = await email.boundingBox();
  assert(rect.x >= 0 && rect.x + rect.width <= page.viewportSize().width);
  await page.keyboard.press(tab);
  assert(await page.locator("#copy:focus-visible").count());
}

async function run() {
  const browser =
    engine === "chrome"
      ? await chromium.launch({ channel: "chrome" })
      : await { webkit, firefox }[engine].launch();
  console.log(engine, browser.version());
  const url = pathToFileURL(
    process.argv[2] || path.resolve(__dirname, "../index.html"),
  ).href;
  try {
    for (const width of [320, 390, 768, 1024, 1440]) {
      const page = await browser.newPage({
        viewport: {
          width,
          height: width === 320 ? 568 : width === 390 ? 844 : 900,
        },
        hasTouch: width === 390,
        reducedMotion: "reduce",
      });
      page.setDefaultTimeout(3500);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("requestfailed", (r) => errors.push(r.url()));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      await page.route(/^https?:/, (route) => route.abort());
      await page.addInitScript(() =>
        Object.defineProperty(navigator, "clipboard", {
          value: {
            writeText: async (text) => {
              if (window.deny) throw Error("denied");
              window.copied = text;
            },
          },
        }),
      );
      await page.goto(url);
      if (process.env.SHOTS && width <= 390)
        await page.screenshot({
          path: path.join(process.env.SHOTS, engine + width + ".png"),
        });
      const fits = async () =>
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
      await fits();
      assert.equal(await page.locator("article").count(), 5);
      const repos = [
        "riskfit",
        "living-prd",
        "yuanyuan-pet",
        "CreditLife-Agent",
        "immune-cell-classifier",
        "?tab=repositories",
      ];
      for (const repo of repos)
        assert.equal(
          await page
            .locator(
              'a[href="https://github.com/ZLX0071' +
                (repo.startsWith("?") ? "" : "/") +
                repo +
                '"]',
            )
            .count(),
          1,
        );
      await page.keyboard.press(tab);
      assert(await page.locator(".skip:focus").count());
      await page.keyboard.press("Enter");
      assert(await page.locator("#main:focus").count());
      await page.keyboard.press(tab);
      assert(
        await page.locator('.actions [href="#about"]:focus-visible').count(),
      );
      await page.keyboard.press(tab);
      assert(
        await page.locator('.actions [href="#projects"]:focus-visible').count(),
      );
      await page.keyboard.press(tab);
      assert(await page.locator("#pixelSun:focus-visible").count());
      assert.match(
        await page
          .locator("#pixelSun")
          .evaluate((button) => getComputedStyle(button, "::after").content),
        /切换配色/,
      );
      for (const expected of ["true", "false"]) {
        await page.keyboard.press("Enter");
        assert.equal(
          await page.getAttribute("#pixelSun", "aria-pressed"),
          expected,
        );
      }
      await page.locator("#pixelSun").click({ clickCount: 5 });
      assert.equal(
        await page.locator("#pixelSun").getAttribute("aria-pressed"),
        "true",
      );
      for (const key of "ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a".split(
        " ",
      ))
        await page.keyboard.press(key);
      assert.equal(
        await page.locator("#pixelSun").getAttribute("aria-pressed"),
        "false",
      );
      await checkProfile(page);
      await checkDemos(page);
      const disclosures = page.getByRole("button", { name: /项目细节/ });
      assert.equal(await disclosures.count(), 5);
      for (const item of await disclosures.all()) {
        assert.equal(await item.getAttribute("aria-expanded"), "false");
        await item.press("Enter");
        assert.equal(await page.locator("details[open]").count(), 1);
        await page.waitForSelector('summary[aria-expanded="true"]');
        assert.equal(await item.getAttribute("aria-expanded"), "true");
        await fits();
        await item.click();
        await page.waitForSelector('summary[aria-expanded="true"]', {
          state: "detached",
        });
      }
      for (const id of [
        "about",
        "projects",
        "experience",
        "skills",
        "contact",
      ]) {
        await page.click('nav [href="#' + id + '"]');
        await page.waitForSelector('nav [aria-current][href="#' + id + '"]');
        const rect = await page.locator("#" + id).boundingBox();
        assert(
          rect.y >= (await page.locator("header").boundingBox()).height - 1 &&
            rect.y < page.viewportSize().height,
        );
      }
      await page.click("#copy");
      assert.equal(
        await page.evaluate(() => window.copied),
        "Michaelxue00711@gmail.com",
      );
      await page.evaluate(() => (window.deny = true));
      await page.click("#copy");
      assert.match(await page.innerText("[role=status]"), /手动复制/);
      assert.equal(
        await page.evaluate(() => window.getSelection().toString()),
        await page.innerText('[href^="mailto:"]'),
      );
      await page.click("footer a");
      assert(page.url().endsWith("#hero"));
      if (width === 320 || width === 390) await checkLargeText(page);
      assert.deepEqual(errors, []);
      await page.close();
      console.log(width, "passed");
    }
    const plain = await browser.newPage({
      javaScriptEnabled: false,
      viewport: { width: 320, height: 568 },
    });
    await plain.goto(url);
    assert(await plain.locator("#projects noscript").isVisible());
    assert(
      await plain.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await checkProfile(plain);
    await checkDemos(plain);
    await plain.locator("summary").first().click();
    assert(await plain.locator("details p").first().isVisible());
    assert(await plain.locator("#copy").isHidden());
    console.log("no JS passed");
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
