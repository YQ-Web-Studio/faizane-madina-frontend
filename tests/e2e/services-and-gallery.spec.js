import { test, expect } from '@playwright/test';

const MOCK_SERVICES = [
  {
    id: 1,
    title: 'Daily Prayers',
    description: 'Five daily congregational prayers held in the main prayer hall.',
  },
  {
    id: 2,
    title: 'Jummah',
    description: 'Weekly Friday congregation with English bayyan and Arabic khutbah.',
  },
  {
    id: 3,
    title: 'Madrassa',
    description: 'Structured Quran and Islamic studies classes for children.',
  },
  {
    id: 4,
    title: 'Weekly Ijtimah',
    description: 'Community gathering for remembrance, learning, and reflection.',
  },
  {
    id: 5,
    title: 'Private Gatherings',
    description: 'Booking support for nikah, doa selamat, and family gatherings.',
  },
];

const MOCK_WEEKLY_EVENTS = [
  {
    id: 101,
    title: 'Madrassa (Ages 6-10)',
    time: '16:30 - 18:00',
    day: 'Monday',
    category: 'madrasa-younger',
  },
  {
    id: 102,
    title: 'Madrassa (Ages 11-16)',
    time: '17:00 - 18:30',
    day: 'Tuesday',
    category: 'madrasa-older',
  },
  {
    id: 103,
    title: 'Quran Circle',
    time: 'After Maghrib',
    day: 'Wednesday',
    category: 'other',
  },
  {
    id: 104,
    title: 'Weekly Ijtimah',
    time: 'After Isha',
    day: 'Thursday',
    category: 'ijtimah',
  },
  {
    id: 105,
    title: 'Jummah Prayer',
    time: '13:00 - 14:00',
    day: 'Friday',
    category: 'jummah',
  },
];

async function mockServicesApis(page) {
  await page.route('**/api/services**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: MOCK_SERVICES }),
    });
  });

  await page.route('**/api/weekly-events**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: MOCK_WEEKLY_EVENTS }),
    });
  });
}

test.describe('Services & Gallery', () => {
  test('renders services and community gallery sections', async ({ page }) => {
    await page.goto('/');

    const servicesSection = page.locator('section#services');
    await expect(servicesSection).toBeVisible();

    const gallerySection = page.locator('section#gallery');
    await expect(gallerySection).toBeVisible();
  });

  test('renders unified services backdrop spanning services and weekly events on desktop', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await mockServicesApis(page);
    await page.goto('/');

    await expect(page.locator('#services')).toHaveCount(1);

    const servicesAnchor = page.locator('section#services');
    await servicesAnchor.scrollIntoViewIfNeeded();

    const servicesHeading = servicesAnchor.getByRole('heading', {
      name: 'Our Services',
    });
    const weeklyHeading = servicesAnchor.getByRole('heading', {
      name: 'Our Weekly Events',
    });
    await expect(servicesHeading).toBeVisible();
    await expect(weeklyHeading).toBeVisible();

    const bgImages = servicesAnchor.locator('.services-bg-image');
    await expect(bgImages).toHaveCount(1);

    const servicesSection = servicesAnchor.locator('.services-section');
    const bgColor = await servicesSection.evaluate(
      (el) => getComputedStyle(el).backgroundColor
    );
    expect(bgColor).not.toBe('rgb(0, 24, 8)');

    const heroContainer = servicesAnchor.locator('.services-hero-container');
    const calendarWrapper = servicesAnchor.locator('.calendar-wrapper');

    const sectionBox = await servicesSection.boundingBox();
    const bgImageBox = await bgImages.boundingBox();
    const heroBox = await heroContainer.boundingBox();
    const calendarBox = await calendarWrapper.boundingBox();

    expect(sectionBox).not.toBeNull();
    expect(bgImageBox).not.toBeNull();
    expect(heroBox).not.toBeNull();
    expect(calendarBox).not.toBeNull();

    expect(bgImageBox.y).toBeLessThanOrEqual(sectionBox.y + 2);
    expect(bgImageBox.y + bgImageBox.height).toBeGreaterThanOrEqual(
      sectionBox.y + sectionBox.height - 2
    );
    expect(bgImageBox.y).toBeLessThanOrEqual(heroBox.y + 2);
    expect(bgImageBox.y + bgImageBox.height).toBeGreaterThanOrEqual(
      calendarBox.y + calendarBox.height - 2
    );

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 2);
  });

  test('renders unified services backdrop without horizontal overflow on mobile', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await mockServicesApis(page);
    await page.goto('/');

    const servicesAnchor = page.locator('section#services');
    await servicesAnchor.scrollIntoViewIfNeeded();

    await expect(
      servicesAnchor.getByRole('heading', { name: 'Our Services' })
    ).toBeVisible();
    await expect(
      servicesAnchor.getByRole('heading', { name: 'Our Weekly Events' })
    ).toBeVisible();

    const bgImages = servicesAnchor.locator('.services-bg-image');
    await expect(bgImages).toHaveCount(1);

    const servicesSection = servicesAnchor.locator('.services-section');
    const heroContainer = servicesAnchor.locator('.services-hero-container');
    const calendarWrapper = servicesAnchor.locator('.calendar-wrapper');

    const sectionBox = await servicesSection.boundingBox();
    const bgImageBox = await bgImages.boundingBox();
    const heroBox = await heroContainer.boundingBox();
    const calendarBox = await calendarWrapper.boundingBox();

    expect(sectionBox).not.toBeNull();
    expect(bgImageBox).not.toBeNull();
    expect(heroBox).not.toBeNull();
    expect(calendarBox).not.toBeNull();

    expect(bgImageBox.y).toBeLessThanOrEqual(sectionBox.y + 2);
    expect(bgImageBox.y + bgImageBox.height).toBeGreaterThanOrEqual(
      sectionBox.y + sectionBox.height - 2
    );
    expect(bgImageBox.y).toBeLessThanOrEqual(heroBox.y + 2);
    expect(bgImageBox.y + bgImageBox.height).toBeGreaterThanOrEqual(
      calendarBox.y + calendarBox.height - 2
    );

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 2);
  });
});
