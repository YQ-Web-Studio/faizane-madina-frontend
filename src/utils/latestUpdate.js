export const DISMISSED_STORAGE_KEY = "fmms_latest_update_dismissed_v1";

const FORMAT_PRIORITY = ["large", "medium", "small", "thumbnail"];

function toPositiveNumber(value) {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;
}

function trimString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function parseTimestamp(value) {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof value === "string" && value.trim()) {
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? ms : null;
  }
  return null;
}

function extractNodeText(node) {
  if (!node || typeof node !== "object") return "";
  if (typeof node.text === "string") return node.text;
  if (Array.isArray(node.children)) {
    return node.children.map(extractNodeText).join("");
  }
  return "";
}

export function extractBlocksText(content) {
  if (typeof content === "string") {
    return content.trim();
  }
  if (!Array.isArray(content)) {
    return "";
  }
  return content
    .map((block) => extractNodeText(block).trim())
    .filter(Boolean)
    .join("\n\n");
}

export function createExcerpt(text, maxLength = 150) {
  if (typeof text !== "string") return "";
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return "";
  if (normalized.length <= maxLength) return normalized;

  const sliced = normalized.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(" ");
  const truncated = lastSpace > 0 ? sliced.slice(0, lastSpace) : sliced;
  return `${truncated.trimEnd()}…`;
}

function resolveDimensions(attrs, img, formats) {
  const topWidth = toPositiveNumber(attrs?.width ?? img?.width);
  const topHeight = toPositiveNumber(attrs?.height ?? img?.height);
  if (topWidth && topHeight) {
    return { width: topWidth, height: topHeight };
  }

  for (const key of FORMAT_PRIORITY) {
    const fmt = formats?.[key];
    const fmtWidth = toPositiveNumber(fmt?.width);
    const fmtHeight = toPositiveNumber(fmt?.height);
    if (fmtWidth && fmtHeight) {
      return { width: fmtWidth, height: fmtHeight };
    }
  }

  return { width: topWidth, height: topHeight };
}

function classifyOrientation(width, height) {
  if (!width || !height) return null;
  const ratio = width / height;
  if (ratio < 0.9) return "portrait";
  if (ratio <= 1.15) return "square";
  return "landscape";
}

export function normalizeMediaItem(img) {
  if (!img || typeof img !== "object") return null;
  const attrs = img.attributes && typeof img.attributes === "object"
    ? img.attributes
    : img;
  const formats = attrs.formats || img.formats || {};

  const fullUrl = trimString(attrs.url ?? img.url) || null;
  const url =
    trimString(formats.large?.url) ||
    trimString(formats.medium?.url) ||
    trimString(formats.small?.url) ||
    fullUrl ||
    trimString(formats.thumbnail?.url) ||
    null;

  if (!url) return null;

  const { width, height } = resolveDimensions(attrs, img, formats);
  const caption = trimString(attrs.caption ?? img.caption);
  const alt = trimString(attrs.alternativeText ?? img.alternativeText) || caption;

  return {
    id: img.id ?? attrs.documentId ?? img.documentId ?? null,
    url,
    fullUrl: fullUrl || url,
    width,
    height,
    orientation: classifyOrientation(width, height),
    caption,
    alt,
    createdAt: attrs.createdAt ?? img.createdAt ?? null,
    updatedAt: attrs.updatedAt ?? img.updatedAt ?? null,
  };
}

function getLatestAnnouncement(announcements) {
  if (!Array.isArray(announcements)) return null;

  let best = null;
  for (const item of announcements) {
    if (!item || typeof item !== "object") continue;
    const attrs = item.attributes && typeof item.attributes === "object"
      ? item.attributes
      : item;
    const timestamp =
      parseTimestamp(attrs.publishedAt ?? item.publishedAt) ??
      parseTimestamp(attrs.createdAt ?? item.createdAt);

    if (timestamp === null) continue;
    if (best && timestamp <= best.timestamp) continue;

    const rawImages =
      attrs.images?.data ??
      attrs.images ??
      item.images?.data ??
      item.images ??
      [];
    const imageList = Array.isArray(rawImages) ? rawImages : [];
    let firstImage = null;
    for (const candidate of imageList) {
      const normalized = normalizeMediaItem(candidate);
      if (normalized) {
        firstImage = normalized;
        break;
      }
    }

    const content = extractBlocksText(attrs.content ?? item.content);
    const stableId = item.id ?? attrs.documentId ?? item.documentId ?? timestamp;

    best = {
      type: "announcement",
      uniqueKey: `announcement-${stableId}`,
      timestamp,
      title: trimString(attrs.title ?? item.title),
      content,
      excerpt: createExcerpt(content),
      image: firstImage,
      targetId: "announcements",
    };
  }

  return best;
}

function getLatestGalleryImage(galleryImages) {
  if (!Array.isArray(galleryImages)) return null;

  let best = null;
  for (const img of galleryImages) {
    const media = normalizeMediaItem(img);
    if (!media) continue;

    const timestamp =
      parseTimestamp(media.createdAt) ?? parseTimestamp(media.updatedAt);
    if (timestamp === null) continue;
    if (best && timestamp <= best.timestamp) continue;

    const stableId = media.id ?? timestamp;

    best = {
      type: "gallery",
      uniqueKey: `gallery-${stableId}`,
      timestamp,
      image: media,
      caption: media.caption,
      targetId: "gallery",
    };
  }

  return best;
}

export function getLatestUpdate(announcements, galleryImages) {
  const latestAnnouncement = getLatestAnnouncement(announcements);
  const latestGallery = getLatestGalleryImage(galleryImages);

  if (!latestAnnouncement && !latestGallery) return null;
  if (!latestAnnouncement) return latestGallery;
  if (!latestGallery) return latestAnnouncement;

  return latestGallery.timestamp > latestAnnouncement.timestamp
    ? latestGallery
    : latestAnnouncement;
}

function resolveStorage(storage) {
  if (storage !== undefined) return storage;
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function getDismissedUpdateKey(storage) {
  try {
    const target = resolveStorage(storage);
    if (!target || typeof target.getItem !== "function") return null;
    const value = target.getItem(DISMISSED_STORAGE_KEY);
    return typeof value === "string" ? value : null;
  } catch {
    return null;
  }
}

export function setDismissedUpdateKey(uniqueKey, storage) {
  if (!uniqueKey) return;
  try {
    const target = resolveStorage(storage);
    if (!target || typeof target.setItem !== "function") return;
    target.setItem(DISMISSED_STORAGE_KEY, uniqueKey);
  } catch {
    // Ignore storage quota or security restrictions.
  }
}

export function isUpdateDismissed(uniqueKey, storage) {
  return Boolean(uniqueKey) && getDismissedUpdateKey(storage) === uniqueKey;
}
