import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";

import { PNG } from "pngjs";
import puppeteer from "puppeteer";

import { browserActualRoot, browserBaselineRoot, browserDiffRoot, captureBrowserScreenshots, startSiteServer } from "./helpers/browser.mjs";
import { compareScreenshotPixels, maximumVisualDifferenceRatio } from "./helpers/visual-comparison.mjs";

test("visual comparison ignores color-level raster variation and detects icon or text changes", () => {
  const expected = new PNG({ width: 64, height: 32 });
  expected.data.fill(255);
  for (let x = 12; x < 28; x++) {
    const offset = (12 * expected.width + x) * 4;
    expected.data.fill(0, offset, offset + 3);
  }
  for (let y = 8; y < 17; y++) {
    const offset = (y * expected.width + 44) * 4;
    expected.data.fill(0, offset, offset + 3);
  }

  const rasterVariation = new PNG({ width: expected.width, height: expected.height });
  rasterVariation.data.set(expected.data);
  for (let x = 12; x < 28; x++) {
    const offset = (11 * expected.width + x) * 4;
    rasterVariation.data.fill(235, offset, offset + 3);
  }
  const toleratedVariation = compareScreenshotPixels(expected.data, rasterVariation.data, expected.width, expected.height);
  assert.ok(toleratedVariation.differentPixels <= toleratedVariation.allowedDifferentPixels);

  const missingIcon = new PNG({ width: expected.width, height: expected.height });
  missingIcon.data.set(expected.data);
  for (let y = 8; y < 17; y++) {
    const offset = (y * expected.width + 44) * 4;
    missingIcon.data.fill(255, offset, offset + 4);
  }
  assert.ok(
    compareScreenshotPixels(expected.data, missingIcon.data, expected.width, expected.height).differentPixels >
      Math.floor(expected.width * expected.height * maximumVisualDifferenceRatio),
    "a missing icon must remain visible to the comparison"
  );

  const shiftedText = new PNG({ width: expected.width, height: expected.height });
  shiftedText.data.set(expected.data);
  for (let x = 11; x < 27; x++) {
    const offset = (12 * expected.width + x) * 4;
    shiftedText.data.fill(255, offset, offset + 4);
  }
  for (let x = 13; x < 29; x++) {
    const offset = (12 * expected.width + x) * 4;
    shiftedText.data.fill(0, offset, offset + 3);
  }
  assert.ok(
    compareScreenshotPixels(expected.data, shiftedText.data, expected.width, expected.height).differentPixels >
      Math.floor(expected.width * expected.height * maximumVisualDifferenceRatio),
    "a one-pixel text shift must remain visible to the comparison"
  );
});

test("a mobile CV visitor keeps light mode through home, Back and reload, and dark mode on publications", async () => {
  const server = await startSiteServer();
  let browser;
  try {
    browser = await puppeteer.launch({ headless: true, args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-gpu"] });
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await page.setRequestInterception(true);
    page.on("request", (request) => {
      if (new URL(request.url()).origin === server.origin) request.continue();
      else request.abort();
    });

    // The offline renderer blocks Bootstrap's CDN-hosted jQuery dependency.
    // Start with its expanded menu, then tap the actual theme button.
    const tapTheme = async () => {
      await page.$eval("#navbarNav", (nav) => nav.classList.add("show"));
      await page.tap("#light-toggle");
    };
    const checkTheme = async (dark) => {
      await page.waitForFunction(
        () => !document.getAnimations().some((animation) => animation instanceof CSSTransition && animation.playState === "running")
      );
      const colors = await page.evaluate(() => {
        const style = (selector) => getComputedStyle(document.querySelector(selector));
        return [style("body").backgroundColor, style(".active .nav-link").color, style("footer").backgroundColor, style("footer .container").color];
      });
      const charcoal = "rgb(28, 28, 29)";
      assert.deepEqual(colors, [
        dark ? charcoal : "rgb(255, 255, 255)",
        dark ? "rgb(76, 201, 240)" : "rgb(136, 0, 0)",
        charcoal,
        "rgb(232, 232, 232)",
      ]);
      assert.equal(await page.$eval("#light-toggle", (button) => button.getAttribute("aria-pressed")), String(dark));
    };

    const checkHomeAccents = async (dark) => {
      const accent = dark ? [76, 201, 240] : [136, 0, 0];
      for (const selector of ['.desc a[href*="nvidia.com"]', 'article a[href*="palmer-lab"]', "#progress"]) {
        const color = await page.$eval(selector, (element) => getComputedStyle(element).color);
        assert.equal(color, "rgb(" + accent.join(", ") + ")", selector);
      }

      // The offline renderer blocks the scroll script's CDN dependency. Fill the
      // native control halfway and sample its painted value, not just its CSS.
      const progress = await page.$("#progress");
      await progress.evaluate((bar) => (bar.value = bar.max / 2));
      const image = PNG.sync.read(Buffer.from(await progress.screenshot()));
      const pixel = 4 * Math.floor(image.width / 4);
      assert.deepEqual([...image.data.subarray(pixel, pixel + 3)], accent, "Reading progress fill");
    };

    await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "dark" }]);
    await page.goto(server.origin + "/cv/");
    await checkTheme(true);
    await tapTheme();
    await checkTheme(false);
    await Promise.all([page.waitForNavigation(), page.tap('#navbarNav a[href="/"]')]);
    assert.equal(page.url(), server.origin + "/");
    await checkTheme(false);
    await checkHomeAccents(false);
    await page.goBack();
    assert.equal(page.url(), server.origin + "/cv/");
    await checkTheme(false);
    await page.reload();
    assert.equal(page.url(), server.origin + "/cv/");
    await checkTheme(false);
    await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await tapTheme();
    await checkTheme(true);
    await page.goto(server.origin + "/publications/");
    await checkTheme(true);
    await page.goto(server.origin + "/");
    await checkTheme(true);
    await checkHomeAccents(true);
  } finally {
    await browser?.close();
    await server.close();
  }
});

test("scrolled mobile content stays hidden above the fixed header and below the footer", async () => {
  const server = await startSiteServer();
  let browser;
  try {
    browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-gpu"],
    });
    for (const theme of ["light", "dark"]) {
      const page = await browser.newPage();
      await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
      await page.setRequestInterception(true);
      page.on("request", (request) => {
        if (new URL(request.url()).origin === server.origin) request.continue();
        else request.abort();
      });

      await page.evaluateOnNewDocument((selectedTheme) => localStorage.setItem("theme", selectedTheme), theme);
      await page.goto(server.origin, { waitUntil: "domcontentloaded" });
      await page.waitForFunction((selectedTheme) => document.documentElement.dataset.theme === selectedTheme, {}, theme);
      await page.addStyleTag({ content: "body { background: magenta !important; min-height: 200vh; }" });
      await page.evaluate(() => document.fonts.ready);
      const geometry = () =>
        page.evaluate(() => {
          const nav = document.querySelector("#navbar").getBoundingClientRect();
          const footer = document.querySelector("footer.fixed-bottom").getBoundingClientRect();
          return { top: nav.top, bottom: footer.bottom, navHeight: nav.height, footerHeight: footer.height };
        });
      const headerColor = theme === "light" ? [255, 255, 255] : [28, 28, 29];
      const footerColor = [28, 28, 29];
      const pixel = (image, x, y) => {
        const i = (y * image.width + x) * 4;
        return [...image.data.subarray(i, i + 3)];
      };

      const displace = (offset) =>
        page.evaluate((amount) => {
          window.scrollTo(0, 300 + amount);
          document.querySelector("header.fixed-top").style.transform = `translateY(${amount}px)`;
          document.querySelector("footer.fixed-bottom").style.transform = `translateY(-${amount}px)`;
        }, offset);
      for (const expanded of [false, true]) {
        // Bootstrap's CDN dependency is blocked in the offline renderer.
        await page.$eval("#navbarNav", (menu, open) => menu.classList.toggle("show", open), expanded);
        await displace(0);
        const baseline = await geometry();
        assert.equal(baseline.top, 0);
        assert.equal(baseline.bottom, 844);

        // Displace the fixed layers over scrolled content. This simulates the
        // exposed strips, not the native Safari toolbar animation.
        for (const offset of expanded ? [48] : [0.5, 2, 6, 20, 48]) {
          await displace(offset);
          assert.deepEqual(await geometry(), { ...baseline, top: offset, bottom: 844 - offset });
          const image = PNG.sync.read(Buffer.from(await page.screenshot()));
          for (const x of [3, image.width / 2, image.width - 4]) {
            for (let y = 0; y < Math.floor(offset * 3); y++) {
              const label = `${theme}, expanded=${expanded}, gap=${offset}px, pixel ${x},${y}`;
              assert.deepEqual(pixel(image, x, y), headerColor, "Above header: " + label);
              assert.deepEqual(pixel(image, x, image.height - 1 - y), footerColor, "Below footer: " + label);
            }
          }
        }
      }

      // Confirm both edges really expose the page without the extensions.
      await page.addStyleTag({
        content: "header.fixed-top::before, footer.fixed-bottom::after { content: none; }",
      });
      const exposed = PNG.sync.read(Buffer.from(await page.screenshot()));
      assert.deepEqual(pixel(exposed, 3, 0), [255, 0, 255]);
      assert.deepEqual(pixel(exposed, 3, exposed.height - 1), [255, 0, 255]);
      await page.close();
    }
  } finally {
    await browser?.close();
    await server.close();
  }
});

test("representative website views match reviewed browser baselines", async (t) => {
  fs.rmSync(browserDiffRoot, { recursive: true, force: true });
  const actualFiles = await captureBrowserScreenshots(browserActualRoot);
  assert.equal(actualFiles.length, 24, "Expected 20 page captures and four social icon captures");

  for (const actualFile of actualFiles) {
    await t.test(path.basename(actualFile, ".png"), () => {
      const baselineFile = path.join(browserBaselineRoot, path.basename(actualFile));
      assert.ok(fs.existsSync(baselineFile), `Missing browser baseline ${baselineFile}`);
      compareScreenshot(baselineFile, actualFile);
    });
  }
});

function compareScreenshot(expectedFile, actualFile) {
  const expected = PNG.sync.read(fs.readFileSync(expectedFile));
  const actual = PNG.sync.read(fs.readFileSync(actualFile));

  assert.equal(actual.width, expected.width, `${path.basename(actualFile)} width changed`);
  assert.equal(actual.height, expected.height, `${path.basename(actualFile)} height changed`);

  const { differentPixels, allowedDifferentPixels, diff } = compareScreenshotPixels(expected.data, actual.data, expected.width, expected.height);
  if (diff) {
    fs.mkdirSync(browserDiffRoot, { recursive: true });
    const baseName = path.basename(actualFile, ".png");
    fs.copyFileSync(expectedFile, path.join(browserDiffRoot, `${baseName}-expected.png`));
    fs.copyFileSync(actualFile, path.join(browserDiffRoot, `${baseName}-actual.png`));
    fs.writeFileSync(path.join(browserDiffRoot, `${baseName}-diff.png`), PNG.sync.write(diff));
  }

  assert.ok(
    differentPixels <= allowedDifferentPixels,
    `${path.basename(
      actualFile
    )} differs from its baseline by ${differentPixels} pixels (maximum ${allowedDifferentPixels}); visual artifacts are in ${browserDiffRoot}`
  );
}
