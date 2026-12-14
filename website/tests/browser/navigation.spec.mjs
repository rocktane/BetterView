import { test, expect } from "@playwright/test";

test("both trial links lead to the embedded viewer", async ({ page }) => {
  await page.goto("");
  const base = new URL(test.info().project.use.baseURL).pathname;
  const trialLink = page
    .locator(".nav")
    .getByRole("link", { name: "Essayer", exact: true });
  await expect(trialLink).toHaveAttribute("href", base + "#essayer");
  await trialLink.click();
  await expect(page.locator("#essayer")).toBeInViewport();
  await page
    .locator(".hero")
    .getByRole("link", { name: "Essayer la démo" })
    .click();
  expect(new URL(page.url()).hash).toBe("#essayer");
  await expect(page.locator("[data-stage]")).toBeInViewport();
  await expect(page.getByText("Pellicule", { exact: true })).toHaveCount(0);
});

test("gallery, metadata and enlarged view stay in sync without changing the demo", async ({
  page,
}) => {
  await page.goto("");
  const gallery = page.getByRole("group", { name: "Galerie photo" });
  const cover = page.locator(".cover");
  await expect(gallery).toBeVisible();
  await expect(cover).toHaveAttribute("alt", /Renard/);
  await page.keyboard.press("ArrowRight");
  await expect(cover).toHaveAttribute("alt", /Refuge/);
  await expect(gallery).toContainText("DSC_0485.ARW");
  await gallery.getByRole("button", { name: /Agrandir/ }).click();
  const dialog = page.getByRole("dialog", { name: "Photo agrandie" });
  await expect(dialog.getByRole("img")).toHaveAttribute("alt", /Refuge/);
  await page.keyboard.press("ArrowLeft");
  await expect(dialog.getByRole("img")).toHaveAttribute("alt", /Renard/);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(gallery.getByRole("button", { name: /Agrandir/ })).toBeFocused();
  await gallery.getByRole("button", { name: /Lumière/ }).click();
  await gallery.getByRole("button", { name: "Image suivante" }).click();
  await expect(gallery.getByRole("button", { name: /Nuages/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator(".slot")).toHaveAttribute("data-id", "1");
});

test("mobile menu, FAQ and shared navigation work at narrow widths", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("");
  const toggle = page.getByRole("button", { name: "Menu" });
  await toggle.click();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Essayer", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await toggle.click();
  await page.getByRole("link", { name: "FAQ", exact: true }).click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await page.getByText("Mon Mac est-il compatible ?").click();
  await expect(page.getByText(/BetterView fonctionne/)).toBeVisible();
  await page.getByRole("link", { name: "Confidentialité" }).click();
  await expect(
    page.getByRole("heading", { name: "Confidentialité" }),
  ).toBeVisible();
  await toggle.click();
  await page.getByRole("link", { name: "Fonctionnalités" }).click();
  await expect(page.locator("#fonctionnalites")).toBeInViewport();
});
test("thumbnail ratios and compact padding survive resizing without minimum widths", async ({
  page,
}) => {
  await page.goto("");
  await expect(page.locator(".thumb")).toHaveCount(8);
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    const dimensions = await page.locator(".thumb").evaluateAll((thumbs) =>
      thumbs.map((thumb) => {
        const photo = thumb.querySelector(".thumb-photo"),
          image = photo.querySelector("img");
        const outer = thumb.getBoundingClientRect(),
          inner = image.getBoundingClientRect();
        return {
          padding: outer.width - inner.width,
          height: inner.height,
          ratio: inner.width / inner.height,
          expected:
            Number(image.getAttribute("width")) /
            Number(image.getAttribute("height")),
          min: getComputedStyle(thumb).minWidth,
          photoMin: getComputedStyle(photo).minWidth,
        };
      }),
    );
    for (const dimension of dimensions) {
      expect(dimension.min).toBe("0px");
      expect(dimension.photoMin).toBe("0px");
      expect(Math.abs(dimension.ratio - dimension.expected)).toBeLessThan(0.02);
      expect(dimension.padding).toBeCloseTo(8, 0);
      expect(dimension.height).toBe(width <= 650 ? 45 : 54);
    }
    const check = page.locator(".selection-toggle").first();
    expect((await check.boundingBox()).width).toBeGreaterThanOrEqual(32);
    expect(
      await check.evaluate((node) =>
        parseFloat(getComputedStyle(node, "::before").width),
      ),
    ).toBeLessThanOrEqual(14);
  }
});

test("portrait gallery keeps its controls aligned and only responds to horizontal swipes", async ({
  page,
}) => {
  await page.goto("");
  const gallery = page.getByRole("group", { name: "Galerie photo" });
  for (const [width, height] of [
    [1024, 1366],
    [390, 844],
    [320, 700],
  ]) {
    await page.setViewportSize({ width, height });
    const reel = await gallery.locator(".reel").boundingBox();
    const settings = await gallery.locator(".metadata").boundingBox();
    expect(reel.y).toBeGreaterThan(settings.y + settings.height);
    expect(reel.x + reel.width).toBeLessThanOrEqual(width);
  }
  async function swipe(x, y) {
    await page.locator(".hero").evaluate(
      (hero, [x, y]) => {
        const touch = (clientX, clientY) =>
          new Touch({ identifier: 1, target: hero, clientX, clientY });
        hero.dispatchEvent(
          new TouchEvent("touchstart", { touches: [touch(220, 160)] }),
        );
        hero.dispatchEvent(
          new TouchEvent("touchend", { changedTouches: [touch(x, y)] }),
        );
      },
      [x, y],
    );
  }
  await swipe(150, 300);
  await expect(page.locator(".cover")).toHaveAttribute("alt", /Renard/);
  await swipe(80, 165);
  await expect(page.locator(".cover")).toHaveAttribute("alt", /Refuge/);
});

test("the focus frame waits for the fox on first load and on return", async ({
  page,
}) => {
  const gate = Promise.withResolvers();
  await page.route("**/images/fox.webp", async (route) => {
    await gate.promise;
    await route.continue();
  });
  await page.goto("", { waitUntil: "domcontentloaded" });
  const reticle = page.locator(".reticle");
  await expect(page.locator(".gallery")).toBeVisible();
  await expect(reticle).toBeHidden();
  await page.getByRole("button", { name: "Image suivante" }).click();
  await expect(page.locator(".cover")).toHaveAttribute("alt", /Refuge/);
  await page.getByRole("button", { name: "Image précédente" }).click();
  await expect(reticle).toBeHidden();
  await expect(page.locator(".cover")).toHaveAttribute("alt", /Refuge/);
  await expect(page.locator(".metadata")).toContainText("0485");
  gate.resolve();
  await expect(reticle).toBeVisible();
  await expect(page.locator(".cover")).toHaveAttribute("alt", /Renard/);
  await expect(page.locator(".outgoing")).toHaveCount(0);
  expect(
    await page
      .locator(".cover")
      .evaluate((img) => img.complete && img.naturalWidth > 0),
  ).toBe(true);
});

test("neighbor preloading and quick clicks keep the last requested image", async ({
  page,
}) => {
  const gate = Promise.withResolvers();
  const lake = page.waitForRequest("**/lake-1400.webp");
  const road = page.waitForRequest("**/portrait-4-1400.webp");
  await page.route("**/lake-1400.webp", async (route) => {
    await gate.promise;
    await route.continue();
  });
  await page.goto("", { waitUntil: "domcontentloaded" });
  await Promise.all([lake, road]);
  const next = page.getByRole("button", { name: "Image suivante" });
  await next.click();
  await next.click();
  const cover = page.locator(".cover");
  await expect(cover).toHaveAttribute("alt", /Vallée/);
  const loaded = page.waitForResponse("**/lake-1400.webp");
  gate.resolve();
  await (await loaded).finished();
  await expect(page.locator(".outgoing")).toHaveCount(0);
  await expect(cover).toHaveAttribute("alt", /Vallée/);
  await expect(page.locator(".metadata")).toContainText("0486");
  await expect(page.locator(".reticle")).toBeHidden();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator(".reticle")).toBeVisible();
  await expect(cover).toHaveAttribute("alt", /Renard/);
});

test("hero and header anchors scroll progressively unless motion is reduced", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  for (const selector of [
    ".trial",
    "#sections a[href$='#essayer']",
    "#sections a[href$='#fonctionnalites']",
    "#sections a[href$='#faq']",
  ]) {
    await page.goto("");
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    const link = page.locator(selector);
    const target = page.locator(
      new URL(await link.getAttribute("href"), page.url()).hash,
    );
    const destination = await target.evaluate(
      (el) =>
        el.getBoundingClientRect().top -
        parseFloat(getComputedStyle(el).scrollMarginTop),
    );
    await link.click();
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
    expect(await page.evaluate(() => scrollY)).toBeLessThan(destination - 1);
    await expect
      .poll(() => page.evaluate((y) => Math.abs(scrollY - y), destination))
      .toBeLessThan(2);
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("html")).toHaveCSS("scroll-behavior", "auto");
});
