import { test, expect } from "@playwright/test";

function makeSvgDataUri(width, height, bg, label) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" fill="${bg}"/><text x="50%" y="50%" fill="#ffffff" font-family="Arial, sans-serif" font-size="${Math.round(
    Math.min(width, height) * 0.08
  )}" text-anchor="middle" dominant-baseline="middle">${label}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const PORTRAIT_FLYER = makeSvgDataUri(800, 1200, "#065f46", "Portrait Flyer");
const LANDSCAPE_BANNER = makeSvgDataUri(
  1200,
  675,
  "#1e40af",
  "Landscape Banner"
);
const SQUARE_POSTER = makeSvgDataUri(900, 900, "#7c2d12", "Square Poster");
const PORTRAIT_ALT = makeSvgDataUri(800, 1200, "#0f766e", "Portrait Pair 2");
const MIXED_5 = makeSvgDataUri(1200, 800, "#4c1d95", "Photo 5");

const MOCK_ANNOUNCEMENTS = [
  {
    id: 101,
    title: "Single Portrait Flyer",
    publishedAt: "2026-12-10T10:00:00.000Z",
    content: [],
    images: [
      {
        id: 1001,
        url: PORTRAIT_FLYER,
        width: 800,
        height: 1200,
        alternativeText: "Annual Seerah conference flyer",
        caption: "Seerah Conference - Main Hall",
      },
    ],
  },
  {
    id: 102,
    title: "Single Landscape Banner",
    publishedAt: "2026-12-09T10:00:00.000Z",
    content: [],
    images: [
      {
        id: 1002,
        url: LANDSCAPE_BANNER,
        width: 1200,
        height: 675,
        alternativeText: "Masjid exterior panoramic banner",
        caption: "Masjid Courtyard Banner",
      },
    ],
  },
  {
    id: 103,
    title: "Single Square Poster",
    publishedAt: "2026-12-08T10:00:00.000Z",
    content: [],
    images: [
      {
        id: 1003,
        url: SQUARE_POSTER,
        width: 900,
        height: 900,
        alternativeText: "Community fundraiser poster",
        caption: "Winter Appeal Poster",
      },
    ],
  },
  {
    id: 104,
    title: "Portrait Pair Notice",
    publishedAt: "2026-12-07T10:00:00.000Z",
    content: [],
    images: [
      {
        id: 1004,
        url: PORTRAIT_FLYER,
        width: 800,
        height: 1200,
        alternativeText: "First portrait schedule",
        caption: "Schedule Part 1",
      },
      {
        id: 1005,
        url: PORTRAIT_ALT,
        width: 800,
        height: 1200,
        alternativeText: "Second portrait schedule",
        caption: "Schedule Part 2",
      },
    ],
  },
  {
    id: 105,
    title: "Five Image Mixed Gallery",
    publishedAt: "2026-12-06T10:00:00.000Z",
    content: [],
    images: [
      {
        id: 1006,
        url: LANDSCAPE_BANNER,
        width: 1200,
        height: 675,
        alternativeText: "Mixed item 1",
        caption: "Mixed Slide 1",
      },
      {
        id: 1007,
        url: PORTRAIT_FLYER,
        width: 800,
        height: 1200,
        alternativeText: "Mixed item 2",
        caption: "Mixed Slide 2",
      },
      {
        id: 1008,
        url: SQUARE_POSTER,
        width: 900,
        height: 900,
        alternativeText: "Mixed item 3",
        caption: "Mixed Slide 3",
      },
      {
        id: 1009,
        url: PORTRAIT_ALT,
        width: 800,
        height: 1200,
        alternativeText: "Mixed item 4",
        caption: "Mixed Slide 4",
      },
      {
        id: 1010,
        url: MIXED_5,
        width: 1200,
        height: 800,
        alternativeText: "Mixed item 5",
        caption: "Mixed Slide 5",
      },
    ],
  },
  {
    id: 106,
    title: "Portrait Without Metadata",
    publishedAt: "2026-12-05T10:00:00.000Z",
    content: [],
    images: [
      {
        id: 1011,
        url: PORTRAIT_FLYER,
        alternativeText: "Metadata-free portrait flyer",
        caption: "Fallback Orientation Flyer",
      },
    ],
  },
];

async function mockApis(page, announcements = MOCK_ANNOUNCEMENTS) {
  await page.route("**/api/announcements**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: announcements }),
    });
  });

  await page.route("**/api/gallery**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: null }),
    });
  });
}

async function selectAnnouncement(page, title, isMobile) {
  if (isMobile) {
    const trigger = page.locator(".announcement-selector-trigger");
    await trigger.click();
    const drawer = page.getByRole("dialog", {
      name: "Browse all announcements",
    });
    await expect(drawer).toBeVisible();
    await drawer.locator(".announcement-index-item", { hasText: title }).click();
    await expect(drawer).toHaveCount(0);
  } else {
    await page
      .locator(".announcement-index-pane .announcement-index-item", {
        hasText: title,
      })
      .click();
  }

  await expect(page.locator(".announcement-detail-pane h3")).toHaveText(title);
}

async function assertNoHorizontalOverflow(page) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 2);
}

async function waitForImageLoaded(imgLocator) {
  await imgLocator.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      imgLocator.evaluate((el) => el.complete && el.naturalWidth > 0)
    )
    .toBe(true);
}

const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 900, isMobile: false, maxSinglePortraitHeight: 520 },
  { name: "mobile", width: 375, height: 667, isMobile: true, maxSinglePortraitHeight: 440 },
];

for (const vp of VIEWPORTS) {
  test.describe(`Adaptive announcement images (${vp.name} ${vp.width}x${vp.height})`, () => {
    test("renders portrait, landscape, square, pair, mixed +N, lightbox, and onLoad fallback", async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await mockApis(page);
      await page.goto("/");

      const container = page.locator(".announcements-container");
      await container.scrollIntoViewIfNeeded();
      await assertNoHorizontalOverflow(page);

      // 1. Single portrait flyer
      const portraitGrid = container.locator(".announcement-image-grid");
      await expect(portraitGrid).toHaveClass(/count-1/);
      await expect(portraitGrid).toHaveClass(/orientation-portrait/);
      const portraitBackdrop = portraitGrid.locator(".announcement-img-backdrop");
      await expect(portraitBackdrop).toHaveAttribute("aria-hidden", "true");
      const portraitFg = portraitGrid.locator(".announcement-img-foreground");
      await waitForImageLoaded(portraitFg);

      const portraitObjectFit = await portraitFg.evaluate(
        (el) => getComputedStyle(el).objectFit
      );
      expect(portraitObjectFit).toBe("contain");

      const portraitBox = await portraitFg.boundingBox();
      expect(portraitBox).not.toBeNull();
      expect(portraitBox.height).toBeLessThanOrEqual(
        vp.maxSinglePortraitHeight + 1
      );
      const renderedRatio = portraitBox.width / portraitBox.height;
      expect(Math.abs(renderedRatio - 800 / 1200)).toBeLessThanOrEqual(0.08);
      await assertNoHorizontalOverflow(page);

      // 2. Single landscape banner
      await selectAnnouncement(page, "Single Landscape Banner", vp.isMobile);
      const landscapeGrid = container.locator(".announcement-image-grid");
      await expect(landscapeGrid).toHaveClass(/count-1/);
      await expect(landscapeGrid).toHaveClass(/orientation-landscape/);
      await expect(
        landscapeGrid.locator(".announcement-img-backdrop")
      ).toHaveCount(0);
      const landscapeFg = landscapeGrid.locator(".announcement-img-foreground");
      await waitForImageLoaded(landscapeFg);

      const landscapeStyle = await landscapeFg.evaluate((el) => ({
        objectFit: getComputedStyle(el).objectFit,
        width: el.getBoundingClientRect().width,
        gridWidth: el
          .closest(".announcement-image-grid")
          .getBoundingClientRect().width,
      }));
      expect(landscapeStyle.objectFit).toBe("cover");
      expect(landscapeStyle.width).toBeGreaterThanOrEqual(
        landscapeStyle.gridWidth - 2
      );
      await assertNoHorizontalOverflow(page);

      // 3. Single square poster
      await selectAnnouncement(page, "Single Square Poster", vp.isMobile);
      const squareGrid = container.locator(".announcement-image-grid");
      await expect(squareGrid).toHaveClass(/count-1/);
      await expect(squareGrid).toHaveClass(/orientation-square/);
      await expect(
        squareGrid.locator(".announcement-img-backdrop")
      ).toHaveAttribute("aria-hidden", "true");
      await waitForImageLoaded(
        squareGrid.locator(".announcement-img-foreground")
      );
      await assertNoHorizontalOverflow(page);

      // 4. Two-image portrait pair
      await selectAnnouncement(page, "Portrait Pair Notice", vp.isMobile);
      const pairGrid = container.locator(".announcement-image-grid");
      await expect(pairGrid).toHaveClass(/count-2/);
      await expect(pairGrid).toHaveClass(/has-portrait/);
      const pairCells = pairGrid.locator(".announcement-img-cell");
      await expect(pairCells).toHaveCount(2);
      await expect(pairCells.nth(0)).toHaveClass(/is-portrait-cell/);
      await expect(pairCells.nth(1)).toHaveClass(/is-portrait-cell/);
      const firstPairObjPos = await pairCells
        .nth(0)
        .locator("img")
        .evaluate((el) => getComputedStyle(el).objectPosition);
      expect(firstPairObjPos).toBe("50% 20%");
      await assertNoHorizontalOverflow(page);

      // 5. Five-image mixed set (+1 overlay + lightbox caption at clicked slide)
      await selectAnnouncement(page, "Five Image Mixed Gallery", vp.isMobile);
      const mixedGrid = container.locator(".announcement-image-grid");
      await expect(mixedGrid).toHaveClass(/count-4/);
      const mixedCells = mixedGrid.locator(".announcement-img-cell");
      await expect(mixedCells).toHaveCount(4);
      await expect(
        mixedCells.nth(3).locator(".announcement-img-more-overlay")
      ).toContainText("+1");

      await mixedCells.nth(3).click();
      const lightbox = page.locator(".yarl__root");
      await expect(lightbox).toBeVisible();
      await expect(lightbox).toContainText("Mixed Slide 4");
      await page.keyboard.press("Escape");
      await expect(lightbox).toHaveCount(0);
      await assertNoHorizontalOverflow(page);

      // 6. Missing width/height metadata falls back via onLoad
      await selectAnnouncement(page, "Portrait Without Metadata", vp.isMobile);
      const fallbackGrid = container.locator(".announcement-image-grid");
      const fallbackFg = fallbackGrid.locator(".announcement-img-foreground");
      await waitForImageLoaded(fallbackFg);
      await expect(fallbackGrid).toHaveClass(/orientation-portrait/);
      await expect(
        fallbackGrid.locator(".announcement-img-backdrop")
      ).toHaveAttribute("aria-hidden", "true");
      const fallbackObjectFit = await fallbackFg.evaluate(
        (el) => getComputedStyle(el).objectFit
      );
      expect(fallbackObjectFit).toBe("contain");
      await assertNoHorizontalOverflow(page);
    });
  });
}
