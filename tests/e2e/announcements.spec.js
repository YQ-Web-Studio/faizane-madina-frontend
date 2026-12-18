import { test, expect } from "@playwright/test";

const SAMPLE_FLYER =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='600' height='400'%3E%3Crect width='600' height='400' fill='%23047857'/%3E%3Ctext x='50%25' y='50%25' fill='%23ffffff' font-size='28' text-anchor='middle' dominant-baseline='middle'%3EAnnouncement%20Flyer%3C/text%3E%3C/svg%3E";

const MOCK_ANNOUNCEMENTS = [
  {
    id: 10,
    title: "Eid-ul-Fitr Jamaat Timings",
    publishedAt: "2026-11-12T10:00:00.000Z",
    content: [
      {
        type: "paragraph",
        children: [{ type: "text", text: "First Jamaat at 7:30 AM and second Jamaat at 8:45 AM." }],
      },
    ],
    images: [
      {
        id: 201,
        url: SAMPLE_FLYER,
        alternativeText: "Eid timings flyer",
      },
    ],
  },
  {
    id: 9,
    title: "Weekly Tafseer Circle",
    publishedAt: "2026-11-05T18:00:00.000Z",
    content: [
      {
        type: "paragraph",
        children: [{ type: "text", text: "Join us every Thursday after Maghrib." }],
      },
    ],
    images: [],
  },
  {
    id: 8,
    title: "   ",
    publishedAt: "2026-10-28T09:00:00.000Z",
    content: [
      {
        type: "paragraph",
        children: [{ type: "text", text: "   " }],
      },
    ],
    images: [],
  },
];

async function mockAnnouncements(page, items) {
  await page.route("**/api/announcements**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: items }),
    });
  });
}

test.describe("Announcements & Community Notices", () => {
  test("renders green & gold Announcements band, separate light WhatsApp band, and single #announcements ID", async ({
    page,
  }) => {
    await mockAnnouncements(page, []);
    await page.goto("/");

    const announcementsAnchors = page.locator("#announcements");
    await expect(announcementsAnchors).toHaveCount(1);

    const announcementsBand = page.locator(".announcements-section");
    await announcementsBand.scrollIntoViewIfNeeded();
    await expect(announcementsBand).toBeVisible();

    const bandBg = await announcementsBand.evaluate(
      (el) => getComputedStyle(el).backgroundColor
    );
    expect(bandBg).toBe("rgb(23, 52, 36)");

    const headingColor = await announcementsBand
      .locator("h2")
      .evaluate((el) => getComputedStyle(el).color);
    expect(headingColor).toBe("rgb(236, 194, 77)");

    const emptyMessage = announcementsBand.locator(".no-announcements-message");
    await expect(emptyMessage).toBeVisible();

    const whatsappBand = page.locator(".whatsapp-section-band");
    await whatsappBand.scrollIntoViewIfNeeded();
    await expect(whatsappBand).toBeVisible();

    const whatsappBg = await whatsappBand.evaluate(
      (el) => getComputedStyle(el).backgroundColor
    );
    expect(whatsappBg).toBe("rgb(243, 244, 246)");
  });

  test("supports desktop 2-column master-detail switching and blank/optional field fallbacks", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await mockAnnouncements(page, MOCK_ANNOUNCEMENTS);
    await page.goto("/");

    const container = page.locator(".announcements-container");
    await container.scrollIntoViewIfNeeded();
    await expect(container).toHaveClass(/has-index/);

    const detailPane = container.locator(".announcement-detail-pane");
    const indexItems = container.locator(".announcement-index-item");
    await expect(indexItems).toHaveCount(3);

    // Most recent announcement selected by default
    await expect(detailPane.locator("h3")).toHaveText("Eid-ul-Fitr Jamaat Timings");
    await expect(detailPane.locator(".announcement-content")).toContainText(
      "First Jamaat at 7:30 AM"
    );
    await expect(detailPane.locator(".announcement-image-grid")).toBeVisible();
    await expect(indexItems.nth(0)).toHaveAttribute("aria-current", "true");
    await expect(indexItems.nth(0)).toContainText("12 Nov 2026");

    // Switch to second announcement (no images)
    await indexItems.nth(1).click();
    await expect(detailPane.locator("h3")).toHaveText("Weekly Tafseer Circle");
    await expect(detailPane.locator(".announcement-content")).toContainText(
      "Thursday after Maghrib"
    );
    await expect(detailPane.locator(".announcement-image-grid")).toHaveCount(0);
    await expect(indexItems.nth(1)).toHaveAttribute("aria-current", "true");

    // Legacy blank title + blank content + no images fallback
    await expect(indexItems.nth(2)).toContainText("Masjid Announcement");
    await indexItems.nth(2).click();
    await expect(detailPane.locator("h3")).toHaveText("Masjid Announcement");
    await expect(detailPane.locator(".announcement-content")).toHaveCount(0);
    await expect(detailPane.locator(".announcement-image-grid")).toHaveCount(0);
  });

  test("omits sidebar and mobile selector for a single announcement", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await mockAnnouncements(page, [MOCK_ANNOUNCEMENTS[0]]);
    await page.goto("/");

    const container = page.locator(".announcements-container");
    await container.scrollIntoViewIfNeeded();
    await expect(container).toHaveClass(/is-single/);
    await expect(page.locator(".announcement-index-pane")).toHaveCount(0);
    await expect(page.locator(".announcement-mobile-bar")).toHaveCount(0);

    const boxWidths = await container.evaluate((el) => {
      const containerRect = el.getBoundingClientRect();
      const detailRect = el
        .querySelector(".announcement-detail-pane")
        .getBoundingClientRect();
      return {
        containerWidth: containerRect.width,
        detailWidth: detailRect.width,
      };
    });
    expect(boxWidths.detailWidth).toBeGreaterThanOrEqual(
      boxWidths.containerWidth - 2
    );
  });

  test("supports mobile selector bar, bottom-sheet drawer, and Escape/backdrop dismissal", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await mockAnnouncements(page, MOCK_ANNOUNCEMENTS);
    await page.goto("/");

    const container = page.locator(".announcements-container");
    await container.scrollIntoViewIfNeeded();
    await expect(page.locator(".announcement-index-pane")).toHaveCount(0);

    const mobileBar = container.locator(".announcement-mobile-bar");
    await expect(mobileBar).toBeVisible();

    const trigger = mobileBar.locator(".announcement-selector-trigger");
    await expect(trigger).toContainText("All Announcements (1 of 3)");

    // Quick-step next button
    await mobileBar.getByRole("button", { name: "Next announcement" }).click();
    await expect(trigger).toContainText("All Announcements (2 of 3)");
    await expect(container.locator(".announcement-detail-pane h3")).toHaveText(
      "Weekly Tafseer Circle"
    );

    // Open drawer, verify focus management, and dismiss with Escape
    await trigger.click();
    const drawer = page.getByRole("dialog", { name: "Browse all announcements" });
    await expect(drawer).toBeVisible();
    await expect(
      drawer.getByRole("button", { name: "Close announcements drawer" })
    ).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(drawer.locator(".announcement-index-item").last()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
    await expect(trigger).toBeFocused();

    // Open drawer, resize to desktop and back to mobile, ensure drawer stays closed
    await trigger.click();
    await expect(drawer).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(drawer).toHaveCount(0);
    await page.setViewportSize({ width: 375, height: 667 });
    await expect(drawer).toHaveCount(0);
    const bodyOverflow = await page.evaluate(() => document.body.style.overflow);
    expect(bodyOverflow).not.toBe("hidden");

    // Open drawer and dismiss via backdrop click
    await trigger.click();
    await expect(drawer).toBeVisible();
    await page
      .locator(".announcement-drawer-overlay")
      .click({ position: { x: 10, y: 10 } });
    await expect(drawer).toHaveCount(0);

    // Open drawer and select the first announcement
    await trigger.click();
    await expect(drawer).toBeVisible();
    await drawer
      .locator(".announcement-index-item", { hasText: "Eid-ul-Fitr Jamaat Timings" })
      .click();
    await expect(drawer).toHaveCount(0);
    await expect(trigger).toContainText("All Announcements (1 of 3)");
    await expect(container.locator(".announcement-detail-pane h3")).toHaveText(
      "Eid-ul-Fitr Jamaat Timings"
    );
  });
});
