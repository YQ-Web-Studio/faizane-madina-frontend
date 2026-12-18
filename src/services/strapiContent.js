const API_URL = import.meta.env.VITE_STRAPI_API_URL || "http://localhost:1337";

const ANNOUNCEMENTS_URL =
  `${API_URL}/api/announcements` +
  `?sort=publishedAt:desc` +
  `&populate=*` +
  `&pagination[pageSize]=100`;

const GALLERY_URL = `${API_URL}/api/gallery?populate[images][populate]=*`;

const createCacheEntry = () => ({ data: null, inFlight: null });

let announcementsCache = createCacheEntry();
let galleryCache = createCacheEntry();

function fetchCached(cache, url, normalize, errorMessage, { force = false } = {}) {
  if (!force && cache.data !== null) {
    return Promise.resolve(cache.data);
  }
  if (!force && cache.inFlight !== null) {
    return cache.inFlight;
  }

  const request = (async () => {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`${errorMessage} (HTTP ${response.status})`);
      }
      const payload = await response.json();
      const normalized = normalize(payload);
      if (cache.inFlight === request) {
        cache.data = normalized;
        cache.inFlight = null;
      }
      return normalized;
    } catch (error) {
      console.error(errorMessage, error);
      if (cache.inFlight === request) {
        cache.inFlight = null;
      }
      return [];
    }
  })();

  cache.inFlight = request;
  return request;
}

export function fetchAnnouncements(options) {
  return fetchCached(
    announcementsCache,
    ANNOUNCEMENTS_URL,
    (data) => (Array.isArray(data?.data) ? data.data : []),
    "Failed to fetch announcements:",
    options
  );
}

export function fetchGalleryImages(options) {
  return fetchCached(
    galleryCache,
    GALLERY_URL,
    (apiData) => {
      const raw =
        apiData?.data?.images?.data ||
        apiData?.data?.images ||
        apiData?.data?.attributes?.images?.data ||
        apiData?.data?.attributes?.images ||
        [];
      return Array.isArray(raw) ? raw : [];
    },
    "Failed to fetch gallery images:",
    options
  );
}

export function resetStrapiContentCache() {
  announcementsCache = createCacheEntry();
  galleryCache = createCacheEntry();
}
