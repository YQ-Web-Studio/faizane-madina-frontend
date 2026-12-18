import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  DISMISSED_STORAGE_KEY,
  extractBlocksText,
  createExcerpt,
  normalizeMediaItem,
  getLatestUpdate,
  getDismissedUpdateKey,
  setDismissedUpdateKey,
  isUpdateDismissed,
} from "../../src/utils/latestUpdate";
import {
  fetchAnnouncements,
  fetchGalleryImages,
  resetStrapiContentCache,
} from "../../src/services/strapiContent";

function createMockStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: vi.fn((key) => (store.has(key) ? store.get(key) : null)),
    setItem: vi.fn((key, value) => {
      store.set(key, String(value));
    }),
  };
}

describe("latestUpdate helpers", () => {
  describe("extractBlocksText", () => {
    it("extracts and joins Strapi rich-text blocks into paragraphs", () => {
      const blocks = [
        {
          type: "paragraph",
          children: [
            { type: "text", text: "Join us " },
            { type: "text", text: "this Friday." },
          ],
        },
        {
          type: "paragraph",
          children: [{ type: "text", text: "   " }],
        },
        {
          type: "paragraph",
          children: [{ type: "text", text: "Refreshments will be served." }],
        },
      ];

      expect(extractBlocksText(blocks)).toBe(
        "Join us this Friday.\n\nRefreshments will be served."
      );
    });

    it("handles plain strings and normalizes blank whitespace to empty string", () => {
      expect(extractBlocksText("  Community meeting at 7 PM.  ")).toBe(
        "Community meeting at 7 PM."
      );
      expect(extractBlocksText("   \n\t  ")).toBe("");
      expect(extractBlocksText(null)).toBe("");
      expect(
        extractBlocksText([{ type: "paragraph", children: [{ text: "   " }] }])
      ).toBe("");
    });
  });

  describe("createExcerpt", () => {
    it("returns empty string for blank input and unchanged trimmed text within limit", () => {
      expect(createExcerpt("   ")).toBe("");
      expect(createExcerpt("  Short notice  ", 150)).toBe("Short notice");
    });

    it("truncates on a word boundary and appends an ellipsis character", () => {
      const text = "Annual general meeting starts promptly after Maghrib prayer";
      const excerpt = createExcerpt(text, 30);

      expect(excerpt.endsWith("…")).toBe(true);
      expect(excerpt.length).toBeLessThanOrEqual(31);
      expect(excerpt).toBe("Annual general meeting starts…");
    });

    it("hard-truncates a single unbroken word longer than maxLength", () => {
      expect(createExcerpt("supercalifragilisticexpialidocious", 10)).toBe(
        "supercalif…"
      );
    });
  });

  describe("normalizeMediaItem", () => {
    it("classifies portrait, square, landscape, and unknown orientations", () => {
      expect(
        normalizeMediaItem({
          id: 1,
          url: "https://cdn.example/p.jpg",
          width: 800,
          height: 1200,
        }).orientation
      ).toBe("portrait");

      expect(
        normalizeMediaItem({
          id: 2,
          url: "https://cdn.example/s.jpg",
          width: 1000,
          height: 1000,
        }).orientation
      ).toBe("square");

      expect(
        normalizeMediaItem({
          id: 3,
          url: "https://cdn.example/l.jpg",
          width: 1600,
          height: 900,
        }).orientation
      ).toBe("landscape");

      expect(
        normalizeMediaItem({
          id: 4,
          url: "https://cdn.example/u.jpg",
        }).orientation
      ).toBeNull();
    });

    it("supports Strapi v4 attributes shape and format dimension fallbacks", () => {
      const item = normalizeMediaItem({
        id: 42,
        attributes: {
          url: "https://cdn.example/original.jpg",
          caption: "  Friday gathering  ",
          alternativeText: "   ",
          createdAt: "2026-12-01T10:00:00.000Z",
          formats: {
            medium: {
              url: "https://cdn.example/medium.jpg",
              width: 600,
              height: 900,
            },
          },
        },
      });

      expect(item).toEqual({
        id: 42,
        url: "https://cdn.example/medium.jpg",
        fullUrl: "https://cdn.example/original.jpg",
        width: 600,
        height: 900,
        orientation: "portrait",
        caption: "Friday gathering",
        alt: "Friday gathering",
        createdAt: "2026-12-01T10:00:00.000Z",
        updatedAt: null,
      });
    });

    it("falls back alt to empty string when both alternativeText and caption are blank", () => {
      const item = normalizeMediaItem({
        id: 7,
        url: "https://cdn.example/no-alt.jpg",
        caption: "  ",
        alternativeText: null,
      });

      expect(item.caption).toBe("");
      expect(item.alt).toBe("");
    });

    it("returns null when no valid image url exists", () => {
      expect(normalizeMediaItem(null)).toBeNull();
      expect(normalizeMediaItem({ id: 9, caption: "Missing URL" })).toBeNull();
      expect(normalizeMediaItem({ id: 10, attributes: { url: "   " } })).toBeNull();
    });
  });

  describe("getLatestUpdate", () => {
    it("returns null for empty, null, or invalid-timestamp inputs", () => {
      expect(getLatestUpdate([], [])).toBeNull();
      expect(getLatestUpdate(null, undefined)).toBeNull();
      expect(
        getLatestUpdate(
          [{ id: 1, title: "Bad date", publishedAt: "not-a-date" }],
          [{ id: 2, url: "https://cdn.example/a.jpg", createdAt: "nope" }]
        )
      ).toBeNull();
    });

    it("picks the announcement when it is newer than the gallery image", () => {
      const latest = getLatestUpdate(
        [
          {
            id: 11,
            title: "  Eid Jamaat Timings  ",
            publishedAt: "2026-12-15T12:00:00.000Z",
            content: [
              {
                type: "paragraph",
                children: [{ type: "text", text: "First Jamaat at 7:30 AM." }],
              },
            ],
            images: [
              {
                id: 501,
                url: "https://cdn.example/eid.jpg",
                width: 1200,
                height: 800,
                alternativeText: "Eid flyer",
              },
            ],
          },
          {
            id: 10,
            title: "Older announcement",
            publishedAt: "2026-12-01T12:00:00.000Z",
          },
        ],
        [
          {
            id: 99,
            url: "https://cdn.example/old-photo.jpg",
            createdAt: "2026-12-10T09:00:00.000Z",
            caption: "Old photo",
          },
        ]
      );

      expect(latest).toEqual({
        type: "announcement",
        uniqueKey: "announcement-11",
        timestamp: Date.parse("2026-12-15T12:00:00.000Z"),
        title: "Eid Jamaat Timings",
        content: "First Jamaat at 7:30 AM.",
        excerpt: "First Jamaat at 7:30 AM.",
        image: expect.objectContaining({
          id: 501,
          url: "https://cdn.example/eid.jpg",
          orientation: "landscape",
          alt: "Eid flyer",
        }),
        targetId: "announcements",
      });
    });

    it("picks the gallery image when it is newer than the announcement", () => {
      const latest = getLatestUpdate(
        [
          {
            id: 10,
            title: "Older notice",
            publishedAt: "2026-12-10T10:00:00.000Z",
          },
        ],
        [
          {
            id: 205,
            url: "https://cdn.example/new-photo.jpg",
            createdAt: "2026-12-16T18:00:00.000Z",
            caption: "  New carpet installed  ",
            width: 800,
            height: 1000,
          },
          {
            id: 206,
            // Invalid image without URL should be ignored even with a newer timestamp
            createdAt: "2026-12-18T18:00:00.000Z",
            caption: "Broken item",
          },
        ]
      );

      expect(latest).toEqual({
        type: "gallery",
        uniqueKey: "gallery-205",
        timestamp: Date.parse("2026-12-16T18:00:00.000Z"),
        image: expect.objectContaining({
          id: 205,
          url: "https://cdn.example/new-photo.jpg",
          orientation: "portrait",
          caption: "New carpet installed",
          alt: "New carpet installed",
        }),
        caption: "New carpet installed",
        targetId: "gallery",
      });
    });

    it("handles blank announcement title and blank content (image-only flyer)", () => {
      const latest = getLatestUpdate(
        [
          {
            id: 30,
            title: "   ",
            publishedAt: "2026-12-12T08:00:00.000Z",
            content: [{ type: "paragraph", children: [{ text: "  " }] }],
            images: [{ id: 300, url: "https://cdn.example/flyer.jpg" }],
          },
        ],
        []
      );

      expect(latest.title).toBe("");
      expect(latest.content).toBe("");
      expect(latest.excerpt).toBe("");
      expect(latest.image.url).toBe("https://cdn.example/flyer.jpg");
    });

    it("returns null image for text-only announcements", () => {
      const latest = getLatestUpdate(
        [
          {
            id: 31,
            title: "Text only",
            publishedAt: "2026-12-12T08:00:00.000Z",
            content: "Reminder for tonight's programme.",
            images: [],
          },
        ],
        []
      );

      expect(latest.image).toBeNull();
      expect(latest.content).toBe("Reminder for tonight's programme.");
    });

    it("handles uncaptioned gallery photos cleanly", () => {
      const latest = getLatestUpdate(
        [],
        [
          {
            id: 77,
            url: "https://cdn.example/uncaptioned.jpg",
            updatedAt: "2026-12-14T15:00:00.000Z",
            caption: "   ",
          },
        ]
      );

      expect(latest.type).toBe("gallery");
      expect(latest.caption).toBe("");
      expect(latest.image.alt).toBe("");
    });

    it("supports Strapi v4 attributes shape for announcements", () => {
      const latest = getLatestUpdate(
        [
          {
            id: 55,
            attributes: {
              documentId: "doc-55",
              title: "Strapi v4 Update",
              publishedAt: "2026-12-17T09:00:00.000Z",
              content: "Details inside.",
              images: {
                data: [
                  {
                    id: 550,
                    attributes: {
                      url: "https://cdn.example/v4.jpg",
                      alternativeText: "V4 flyer",
                    },
                  },
                ],
              },
            },
          },
        ],
        []
      );

      expect(latest.uniqueKey).toBe("announcement-55");
      expect(latest.title).toBe("Strapi v4 Update");
      expect(latest.image.url).toBe("https://cdn.example/v4.jpg");
      expect(latest.image.alt).toBe("V4 flyer");
    });

    it("uses documentId and then timestamp as stable ID fallback", () => {
      const withDocId = getLatestUpdate(
        [
          {
            documentId: "abc-123",
            title: "Doc ID item",
            publishedAt: "2026-12-17T09:00:00.000Z",
          },
        ],
        []
      );
      expect(withDocId.uniqueKey).toBe("announcement-abc-123");

      const ts = Date.parse("2026-12-17T09:00:00.000Z");
      const withTimestamp = getLatestUpdate(
        [
          {
            title: "Timestamp fallback",
            publishedAt: ts,
          },
        ],
        []
      );
      expect(withTimestamp.uniqueKey).toBe(`announcement-${ts}`);
    });
  });

  describe("localStorage dismissal helpers", () => {
    it("reads, writes, and compares dismissed update keys using provided storage", () => {
      const storage = createMockStorage();

      expect(getDismissedUpdateKey(storage)).toBeNull();
      expect(isUpdateDismissed("announcement-1", storage)).toBe(false);

      setDismissedUpdateKey("announcement-1", storage);
      expect(storage.setItem).toHaveBeenCalledWith(
        DISMISSED_STORAGE_KEY,
        "announcement-1"
      );
      expect(getDismissedUpdateKey(storage)).toBe("announcement-1");
      expect(isUpdateDismissed("announcement-1", storage)).toBe(true);
      expect(isUpdateDismissed("announcement-2", storage)).toBe(false);
    });

    it("safely ignores storage unavailability and SecurityError throws", () => {
      const throwingStorage = {
        getItem: vi.fn(() => {
          throw new Error("SecurityError");
        }),
        setItem: vi.fn(() => {
          throw new Error("SecurityError");
        }),
      };

      expect(getDismissedUpdateKey(null)).toBeNull();
      expect(getDismissedUpdateKey(throwingStorage)).toBeNull();
      expect(isUpdateDismissed("announcement-1", throwingStorage)).toBe(false);
      expect(() =>
        setDismissedUpdateKey("announcement-1", throwingStorage)
      ).not.toThrow();
    });
  });
});

describe("strapiContent service", () => {
  beforeEach(() => {
    resetStrapiContentCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetStrapiContentCache();
  });

  it("deduplicates concurrent announcement and gallery fetches and caches successful results", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
      if (url.includes("/api/announcements")) {
        return {
          ok: true,
          json: async () => ({ data: [{ id: 1, title: "Notice" }] }),
        };
      }
      if (url.includes("/api/gallery")) {
        return {
          ok: true,
          json: async () => ({
            data: { attributes: { images: { data: [{ id: 9, url: "https://cdn.example/g.jpg" }] } } },
          }),
        };
      }
      throw new Error(`Unexpected URL: ${url}`);
    });

    const [a1, a2, g1, g2] = await Promise.all([
      fetchAnnouncements(),
      fetchAnnouncements(),
      fetchGalleryImages(),
      fetchGalleryImages(),
    ]);

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(a1).toEqual([{ id: 1, title: "Notice" }]);
    expect(a2).toEqual(a1);
    expect(g1).toEqual([{ id: 9, url: "https://cdn.example/g.jpg" }]);
    expect(g2).toEqual(g1);

    // Subsequent sequential calls reuse cached results
    const a3 = await fetchAnnouncements();
    const g3 = await fetchGalleryImages();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(a3).toEqual(a1);
    expect(g3).toEqual(g1);

    // Resetting cache triggers fresh requests
    resetStrapiContentCache();
    await fetchAnnouncements();
    expect(fetchSpy).toHaveBeenCalledTimes(3);
  });

  it("normalizes Strapi v5 flat gallery response", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: { images: [{ id: 12, url: "https://cdn.example/v5.jpg" }] },
      }),
    });

    const images = await fetchGalleryImages();
    expect(images).toEqual([{ id: 12, url: "https://cdn.example/v5.jpg" }]);
  });

  it("logs error, clears in-flight promise, returns empty array, and allows retry after failure", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce({ ok: false, status: 500 })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: [{ id: 2, title: "Recovered" }] }),
      });

    const first = await fetchAnnouncements();
    expect(first).toEqual([]);
    expect(errorSpy).toHaveBeenCalledTimes(1);

    const retry = await fetchAnnouncements();
    expect(retry).toEqual([{ id: 2, title: "Recovered" }]);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});
