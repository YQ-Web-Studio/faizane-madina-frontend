import { describe, it, expect } from "vitest";
import {
  extractMediaDimensions,
  getImageOrientation,
  getMediaOrientation,
  getBestImageUrl,
  getMediaAlt,
} from "../../src/utils/imageOrientation";

describe("imageOrientation helpers", () => {
  describe("getImageOrientation", () => {
    it("classifies portrait ratios (< 0.9)", () => {
      expect(getImageOrientation(800, 1200)).toBe("portrait");
      expect(getImageOrientation(1080, 1350)).toBe("portrait");
      expect(getImageOrientation(899, 1000)).toBe("portrait");
    });

    it("classifies square ratios (0.9 to 1.15 inclusive)", () => {
      expect(getImageOrientation(1000, 1000)).toBe("square");
      expect(getImageOrientation(900, 1000)).toBe("square");
      expect(getImageOrientation(1150, 1000)).toBe("square");
    });

    it("classifies landscape ratios (> 1.15)", () => {
      expect(getImageOrientation(1200, 800)).toBe("landscape");
      expect(getImageOrientation(1600, 900)).toBe("landscape");
      expect(getImageOrientation(1151, 1000)).toBe("landscape");
    });

    it("returns null for zero, negative, missing, or non-finite dimensions", () => {
      expect(getImageOrientation(0, 1000)).toBeNull();
      expect(getImageOrientation(1000, 0)).toBeNull();
      expect(getImageOrientation(-800, 1200)).toBeNull();
      expect(getImageOrientation(800, -1200)).toBeNull();
      expect(getImageOrientation(null, 1200)).toBeNull();
      expect(getImageOrientation(800, undefined)).toBeNull();
      expect(getImageOrientation(NaN, 1200)).toBeNull();
      expect(getImageOrientation(800, Infinity)).toBeNull();
      expect(getImageOrientation(-Infinity, 800)).toBeNull();
      expect(getImageOrientation("800", "1200")).toBeNull();
    });
  });

  describe("extractMediaDimensions", () => {
    it("reads top-level dimensions from Strapi v5 flat objects", () => {
      expect(
        extractMediaDimensions({
          width: 800,
          height: 1200,
          formats: { large: { width: 600, height: 900 } },
        })
      ).toEqual({ width: 800, height: 1200 });
    });

    it("reads top-level dimensions from Strapi v4 attributes objects", () => {
      expect(
        extractMediaDimensions({
          id: 1,
          attributes: {
            width: 1200,
            height: 675,
            formats: { medium: { width: 750, height: 422 } },
          },
        })
      ).toEqual({ width: 1200, height: 675 });
    });

    it("falls back through large, medium, small, and thumbnail formats", () => {
      expect(
        extractMediaDimensions({
          formats: {
            large: { width: 900, height: 1200 },
            medium: { width: 500, height: 700 },
          },
        })
      ).toEqual({ width: 900, height: 1200 });

      expect(
        extractMediaDimensions({
          attributes: {
            width: null,
            height: null,
            formats: {
              medium: { width: 600, height: 600 },
              small: { width: 400, height: 300 },
            },
          },
        })
      ).toEqual({ width: 600, height: 600 });

      expect(
        extractMediaDimensions({
          formats: {
            small: { width: 500, height: 300 },
            thumbnail: { width: 200, height: 150 },
          },
        })
      ).toEqual({ width: 500, height: 300 });

      expect(
        extractMediaDimensions({
          formats: {
            thumbnail: { width: 156, height: 234 },
          },
        })
      ).toEqual({ width: 156, height: 234 });
    });

    it("skips incomplete or non-positive candidate pairs so width and height match", () => {
      expect(
        extractMediaDimensions({
          width: 800,
          height: null,
          formats: {
            large: { width: 0, height: 900 },
            medium: { width: 600, height: 900 },
            thumbnail: { width: 200, height: 200 },
          },
        })
      ).toEqual({ width: 600, height: 900 });
    });

    it("returns null width and height when no valid dimensions exist", () => {
      expect(extractMediaDimensions(null)).toEqual({
        width: null,
        height: null,
      });
      expect(extractMediaDimensions(undefined)).toEqual({
        width: null,
        height: null,
      });
      expect(extractMediaDimensions({ url: "/flyer.jpg" })).toEqual({
        width: null,
        height: null,
      });
    });
  });

  describe("getMediaOrientation", () => {
    it("prefers valid Strapi metadata over fallbackDims", () => {
      expect(
        getMediaOrientation(
          { width: 800, height: 1200 },
          { width: 1600, height: 900 }
        )
      ).toBe("portrait");
    });

    it("prefers valid Strapi format fallback metadata over fallbackDims", () => {
      expect(
        getMediaOrientation(
          { attributes: { formats: { small: { width: 500, height: 500 } } } },
          { width: 1200, height: 600 }
        )
      ).toBe("square");
    });

    it("uses fallbackDims when metadata lacks valid dimensions", () => {
      expect(
        getMediaOrientation(
          { url: "https://example.com/flyer.svg" },
          { width: 800, height: 1200 }
        )
      ).toBe("portrait");
      expect(
        getMediaOrientation(
          { width: 0, height: 0 },
          { width: 1200, height: 675 }
        )
      ).toBe("landscape");
    });

    it("returns null when neither metadata nor fallbackDims are valid", () => {
      expect(getMediaOrientation({ url: "/flyer.jpg" })).toBeNull();
      expect(
        getMediaOrientation({ url: "/flyer.jpg" }, { width: NaN, height: 0 })
      ).toBeNull();
    });
  });

  describe("getBestImageUrl", () => {
    it("prefers large, then medium, then small, then full url, then thumbnail", () => {
      const fullSet = {
        url: "/full.jpg",
        formats: {
          large: { url: "/large.jpg" },
          medium: { url: "/medium.jpg" },
          small: { url: "/small.jpg" },
          thumbnail: { url: "/thumb.jpg" },
        },
      };
      expect(getBestImageUrl(fullSet)).toBe("/large.jpg");

      expect(
        getBestImageUrl({
          url: "/full.jpg",
          formats: {
            medium: { url: "/medium.jpg" },
            small: { url: "/small.jpg" },
            thumbnail: { url: "/thumb.jpg" },
          },
        })
      ).toBe("/medium.jpg");

      expect(
        getBestImageUrl({
          url: "/full.jpg",
          formats: {
            small: { url: "/small.jpg" },
            thumbnail: { url: "/thumb.jpg" },
          },
        })
      ).toBe("/small.jpg");

      expect(
        getBestImageUrl({
          url: "/full.jpg",
          formats: {
            thumbnail: { url: "/thumb.jpg" },
          },
        })
      ).toBe("/full.jpg");

      expect(
        getBestImageUrl({
          formats: {
            thumbnail: { url: "/thumb.jpg" },
          },
        })
      ).toBe("/thumb.jpg");
    });

    it("supports Strapi v4 attributes shape", () => {
      expect(
        getBestImageUrl({
          attributes: {
            url: "/v4-full.jpg",
            formats: {
              large: { url: "/v4-large.jpg" },
            },
          },
        })
      ).toBe("/v4-large.jpg");

      expect(
        getBestImageUrl({
          attributes: {
            url: "/v4-full.jpg",
            formats: {
              thumbnail: { url: "/v4-thumb.jpg" },
            },
          },
        })
      ).toBe("/v4-full.jpg");
    });

    it("returns null when no URL is available", () => {
      expect(getBestImageUrl(null)).toBeNull();
      expect(getBestImageUrl({})).toBeNull();
      expect(getBestImageUrl({ url: "", formats: {} })).toBeNull();
    });
  });

  describe("getMediaAlt", () => {
    it("returns trimmed alternativeText for Strapi v4 and v5", () => {
      expect(
        getMediaAlt({ alternativeText: "  Eid flyer  " }, "Fallback")
      ).toBe("Eid flyer");
      expect(
        getMediaAlt(
          { attributes: { alternativeText: "  Jummah notice  " } },
          "Fallback"
        )
      ).toBe("Jummah notice");
    });

    it("falls back when alternativeText is missing or whitespace-only", () => {
      expect(getMediaAlt({ alternativeText: "   " }, "Fallback")).toBe(
        "Fallback"
      );
      expect(
        getMediaAlt({ attributes: { alternativeText: "" } }, "Fallback")
      ).toBe("Fallback");
      expect(getMediaAlt({}, "Fallback")).toBe("Fallback");
      expect(getMediaAlt(null, "Fallback")).toBe("Fallback");
    });
  });
});
