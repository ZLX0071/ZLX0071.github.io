const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
const { chromium } = require("playwright");

async function run() {
  const browser = await chromium.launch({ channel: "chrome" });
  const url = pathToFileURL(path.resolve(__dirname, "../index.html")).href;
  try {
    for (const width of [320, 390, 768, 1024, 1440]) {
      const page = await browser.newPage({
        viewport: { width, height: 900 },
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
      await page.keyboard.press("Tab");
      assert(await page.locator(".skip:focus").count());
      await page.keyboard.press("Enter");
      assert(await page.locator("#main:focus").count());
      await page.keyboard.press("Tab");
      assert(await page.locator("#pixelSun:focus-visible").count());
      assert.match(await page.locator("#pixelSun").evaluate(
        (button) => getComputedStyle(button, "::after").content,
      ), /切换配色/);
      for (const expected of ["true", "false"]) {
        await page.keyboard.press("Enter");
        assert.equal(await page.getAttribute("#pixelSun", "aria-pressed"), expected);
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
      await page.click(".primary");
      assert(page.url().endsWith("#projects"));
      for (const item of await page.locator("summary").all()) {
        await item.press("Enter");
        assert.equal(await page.locator("details[open]").count(), 1);
        await fits();
        await item.click();
      }
      for (const id of [
        "projects",
        "about",
        "experience",
        "skills",
        "contact",
      ]) {
        await page.click('nav [href="#' + id + '"]');
        await page.waitForSelector('nav [aria-current][href="#' + id + '"]');
        const rect = await page.locator("#" + id).boundingBox();
        assert(
          rect.y >= (await page.locator("header").boundingBox()).height - 1 &&
            rect.y < 900,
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
      assert.deepEqual(errors, []);
      await page.close();
      console.log(width, "passed");
    }
    const plain = await browser.newPage({ javaScriptEnabled: false });
    await plain.goto(url);
    await plain.click(".primary");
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
