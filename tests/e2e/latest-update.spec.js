import { test, expect } from "@playwright/test";

const LANDSCAPE_IMAGE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='800' height='500'%3E%3Crect width='800' height='500' fill='%23047857'/%3E%3Ctext x='50%25' y='50%25' fill='%23ffffff' font-size='28' text-anchor='middle' dominant-baseline='middle'%3ELandscape%20Flyer%3C/text%3E%3C/svg%3E";

const PORTRAIT_IMAGE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='500' height='800'%3E%3Crect width='500' height='800' fill='%23173424'/%3E%3Ctext x='50%25' y='50%25' fill='%23ecc24d' font-size='28' text-anchor='middle' dominant-baseline='middle'%3EPortrait%20Flyer%3C/text%3E%3C/svg%3E";

const DISMISSED_STORAGE_KEY = "fmms_latest_update_dismissed_v1";

function createAnnouncement({
  id = 101,
  title = "Eid-ul-Adha Jamaat Schedule",
  publishedAt = "2026-12-16T10:00:00.000Z",
  text = "First Jamaat starts at 7:30 AM and second Jamaat starts at 9:00 AM.",
  images = [
    {
      id: 201,
      url: LANDSCAPE_IMAGE,
      width: 800,
      height: 500,
      alternativeText: "Eid schedule flyer",
    },
  ],
} = {}) {
  return {
    id,
    title,
    publishedAt,
    content: text
      ? [
          {
            type: "paragraph",
            children: [{ type: "text", text }],
          },
        ]
      : [],
    images,
  };
}

function createGalleryImage({
  id = 301,
  url = PORTRAIT_IMAGE,
  createdAt = "2026-12-10T10:00:00.000Z",
  caption = "Community dinner",
  width = 500,
  height = 800,
  alternativeText = "",
} = {}) {
  return {
    id,
    url,
    createdAt,
    caption,
    width,
    height,
    alternativeText,
  };
}

async function setupApiMocks(page, getState) {
  const counts = { announcements: 0, gallery: 0 };

  await page.route("**/api/announcements**", async (route) => {
    counts.announcements += 1;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: getState().announcements }),
    });
  });

  await page.route("**/api/gallery**", async (route) => {
    counts.gallery += 1;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: { images: getState().gallery } }),
    });
  });

  return counts;
}

test.describe("Latest Update Popup (FMMS-6)", () => {
  test("desktop reveals non-blocking preview, deduplicates fetches, and scrolls to #announcements", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });

    const state = {
      announcements: [createAnnouncement()],
      gallery: [createGalleryImage()],
    };
    const counts = await setupApiMocks(page, () => state);

    await page.goto("/");

    const card = page.getByRole("region", { name: "Latest Masjid update" });
    await expect(card).toHaveCount(0);

    // Wait for delayed reveal (~3.2s)
    await expect(card).toBeVisible({ timeout: 6000 });
    await expect(card).toContainText("Latest Announcement");
    await expect(card).toContainText("Eid-ul-Adha Jamaat Schedule");
    await expect(card).toContainText("First Jamaat starts at 7:30 AM");

    // Non-blocking: no body scroll lock and page remains interactive
    const bodyOverflow = await page.evaluate(() => document.body.style.overflow);
    expect(bodyOverflow).not.toBe("hidden");
    await expect(page.locator("section#prayer-times")).toBeVisible();

    // Zero horizontal overflow on desktop
    const desktopOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth
    );
    expect(desktopOverflow).toBe(false);

    // Clicking View More dismisses card and scrolls to #announcements
    const viewMoreBtn = card.getByRole("button", { name: "View More" });
    await expect(viewMoreBtn).toBeVisible();
    await viewMoreBtn.click();

    await expect(card).toHaveCount(0);
    await expect(page.locator("#announcements")).toBeInViewport({
      timeout: 5000,
    });

    // Ensure Gallery section mounts too and both endpoints were only fetched once
    await page.locator("#gallery").scrollIntoViewIfNeeded();
    await expect(page.locator(".gallery-section")).toBeVisible();
    expect(counts.announcements).toBe(1);
    expect(counts.gallery).toBe(1);
  });

  test("mobile uses compact card and navigates directly to #announcements on tap", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 667 });

    let state = {
      announcements: [createAnnouncement()],
      gallery: [createGalleryImage()],
    };
    await setupApiMocks(page, () => state);

    await page.goto("/");

    const card = page.getByRole("region", { name: "Latest Masjid update" });
    await expect(card).toBeVisible({ timeout: 6000 });

    // Compact initial state: <= 180px tall, no View More button, no Minimize button
    const compactBox = await card.boundingBox();
    expect(compactBox).not.toBeNull();
    expect(compactBox.height).toBeLessThanOrEqual(180);
    await expect(
      card.getByRole("button", { name: "View More" })
    ).toHaveCount(0);
    await expect(
      card.getByRole("button", { name: "Minimize latest update" })
    ).toHaveCount(0);
    await expect(card).toContainText("Tap to read full post →");

    const compactOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth
    );
    expect(compactOverflow).toBe(false);

    // Tapping compact card directly dismisses, persists, and scrolls to #announcements
    await card.locator(".latest-update-compact-trigger").click();
    await expect(card).toHaveCount(0);

    const storedKey = await page.evaluate(
      (key) => window.localStorage.getItem(key),
      DISMISSED_STORAGE_KEY
    );
    expect(storedKey).toBe("announcement-101");
    await expect(page.locator("#announcements")).toBeInViewport({
      timeout: 5000,
    });

    // Reloading with a newer announcement re-triggers on mobile, close button dismisses cleanly
    state = {
      announcements: [
        createAnnouncement({
          id: 102,
          title: "Newer Mobile Announcement",
          publishedAt: "2026-12-18T12:00:00.000Z",
        }),
      ],
      gallery: [],
    };
    // Navigate back to top (reload preserves scrolled #announcements position, which suppresses popup by design)
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.reload();
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(card).toBeVisible({ timeout: 6000 });
    await expect(card).toContainText("Newer Mobile Announcement");
    await card.getByRole("button", { name: "Dismiss latest update" }).click();
    await expect(card).toHaveCount(0);
  });

  test("shows New in Gallery with blank caption fallback and scrolls to #gallery", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });

    const state = {
      announcements: [
        createAnnouncement({ publishedAt: "2026-12-10T10:00:00.000Z" }),
      ],
      gallery: [
        createGalleryImage({
          id: 404,
          createdAt: "2026-12-17T12:00:00.000Z",
          caption: "   ",
        }),
      ],
    };
    await setupApiMocks(page, () => state);

    await page.goto("/");

    const card = page.getByRole("region", { name: "Latest Masjid update" });
    await expect(card).toBeVisible({ timeout: 6000 });
    await expect(card).toContainText("New in Gallery");
    await expect(card).toContainText(
      "A new photo was recently added to our gallery."
    );

    const viewMoreBtn = card.getByRole("button", { name: "View More" });
    await expect(viewMoreBtn).toBeVisible();
    await viewMoreBtn.click();

    await expect(card).toHaveCount(0);
    await expect(page.locator("#gallery")).toBeInViewport({ timeout: 5000 });
  });

  test("handles image-only and text-only announcements without empty containers", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });

    let state = {
      announcements: [
        createAnnouncement({
          id: 501,
          title: "   ",
          text: "",
          images: [
            {
              id: 502,
              url: PORTRAIT_IMAGE,
              width: 500,
              height: 800,
            },
          ],
        }),
      ],
      gallery: [],
    };
    await setupApiMocks(page, () => state);

    // Image-only flyer with blank title and blank content
    await page.goto("/");
    const card = page.getByRole("region", { name: "Latest Masjid update" });
    await expect(card).toBeVisible({ timeout: 6000 });
    await expect(card).toContainText("Masjid Announcement");
    await expect(card.locator(".latest-update-media")).toHaveCount(1);
    await expect(card.locator(".latest-update-markdown")).toHaveCount(0);

    // Text-only announcement with no images
    state = {
      announcements: [
        createAnnouncement({
          id: 503,
          title: "Text Only Notice",
          text: "No flyer attached for this notice.",
          images: [],
        }),
      ],
      gallery: [],
    };
    // Navigate back to top (reload preserves scrolled #announcements position, which suppresses popup by design)
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.reload();
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(card).toBeVisible({ timeout: 6000 });
    await expect(card).toContainText("Text Only Notice");
    await expect(card).toContainText("No flyer attached for this notice.");
    await expect(card.locator(".latest-update-media")).toHaveCount(0);
    await expect(card.locator("img")).toHaveCount(0);
  });

  test("persists Escape dismissal in localStorage and re-triggers for newer items", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });

    let state = {
      announcements: [createAnnouncement({ id: 601 })],
      gallery: [],
    };
    await setupApiMocks(page, () => state);

    await page.goto("/");
    const card = page.getByRole("region", { name: "Latest Masjid update" });
    await expect(card).toBeVisible({ timeout: 6000 });

    // Dismiss via Escape key and verify localStorage persistence
    await page.keyboard.press("Escape");
    await expect(card).toHaveCount(0);

    const storedKey = await page.evaluate(
      (key) => window.localStorage.getItem(key),
      DISMISSED_STORAGE_KEY
    );
    expect(storedKey).toBe("announcement-601");

    // Reloading with the same announcement keeps card hidden past 4s
    await page.reload();
    await page.waitForTimeout(4200);
    await expect(card).toHaveCount(0);

    // Reloading with a newer announcement re-triggers the card
    state = {
      announcements: [
        createAnnouncement({
          id: 602,
          title: "Newer Community Notice",
          publishedAt: "2026-12-18T12:00:00.000Z",
        }),
      ],
      gallery: [],
    };
    // Navigate back to top (reload preserves scrolled #announcements position, which suppresses popup by design)
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.reload();
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(card).toBeVisible({ timeout: 6000 });
    await expect(card).toContainText("Newer Community Notice");
  });

  test("suppresses popup when rendered inside an iframe", async ({ page }) => {
    const state = {
      announcements: [createAnnouncement({ id: 701 })],
      gallery: [],
    };
    const counts = await setupApiMocks(page, () => state);

    await page.setContent(
      '<iframe src="http://localhost:5173/" width="1280" height="800"></iframe>'
    );
    await page.waitForTimeout(4200);

    const iframeCard = page
      .frameLocator("iframe")
      .getByRole("region", { name: "Latest Masjid update" });
    await expect(iframeCard).toHaveCount(0);
    expect(counts.announcements).toBeLessThanOrEqual(1);
  });

  test("defers popup while a cookie consent banner is visible and reveals once closed", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const state = {
      announcements: [createAnnouncement({ id: 801 })],
      gallery: [],
    };
    await setupApiMocks(page, () => state);

    await page.goto("/");
    await page.evaluate(() => {
      const banner = document.createElement("div");
      banner.className = "cookie-consent-banner";
      banner.style.cssText =
        "position:fixed;bottom:0;left:0;right:0;height:80px;background:#111;color:#fff;z-index:2000;";
      banner.textContent = "We use cookies";
      document.body.appendChild(banner);
    });

    const card = page.getByRole("region", { name: "Latest Masjid update" });
    await page.waitForTimeout(4000);
    await expect(card).toHaveCount(0);

    await page.evaluate(() => {
      document.querySelector(".cookie-consent-banner")?.remove();
    });
    await expect(card).toBeVisible({ timeout: 3000 });
  });
});
