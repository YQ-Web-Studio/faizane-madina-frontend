const FORMAT_PRIORITY = ["large", "medium", "small", "thumbnail"];

function isValidDimension(value) {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function getMediaAttributes(img) {
  return img?.attributes || img || {};
}

/**
 * Extracts valid positive dimensions from Strapi v4 or v5 media objects,
 * checking top-level width/height first then falling back through formats.
 */
export function extractMediaDimensions(img) {
  const data = getMediaAttributes(img);
  const formats = data.formats || {};
  const candidates = [data, ...FORMAT_PRIORITY.map((key) => formats[key])];

  for (const candidate of candidates) {
    if (
      candidate &&
      isValidDimension(candidate.width) &&
      isValidDimension(candidate.height)
    ) {
      return { width: candidate.width, height: candidate.height };
    }
  }

  return { width: null, height: null };
}

/**
 * Classifies an image aspect ratio as "portrait", "square", or "landscape".
 * Returns null if width or height is missing, non-finite, or non-positive.
 */
export function getImageOrientation(width, height) {
  if (!isValidDimension(width) || !isValidDimension(height)) {
    return null;
  }

  const ratio = width / height;
  if (ratio < 0.9) return "portrait";
  if (ratio <= 1.15) return "square";
  return "landscape";
}

/**
 * Resolves media orientation from Strapi metadata, falling back to measured
 * dimensions (such as onLoad naturalWidth/naturalHeight).
 */
export function getMediaOrientation(img, fallbackDims) {
  const meta = extractMediaDimensions(img);
  const metaOrientation = getImageOrientation(meta.width, meta.height);
  if (metaOrientation) return metaOrientation;

  if (!fallbackDims) return null;
  return getImageOrientation(fallbackDims.width, fallbackDims.height);
}

/**
 * Selects the best display URL from Strapi v4 or v5 media objects,
 * keeping full url ahead of thumbnail so text-heavy flyers stay sharp.
 */
export function getBestImageUrl(img) {
  const data = getMediaAttributes(img);
  const formats = data.formats || {};
  return (
    formats.large?.url ||
    formats.medium?.url ||
    formats.small?.url ||
    data.url ||
    formats.thumbnail?.url ||
    null
  );
}

/**
 * Returns trimmed alternativeText from Strapi v4 or v5 media objects,
 * falling back to the provided fallback value.
 */
export function getMediaAlt(img, fallback) {
  const alt = getMediaAttributes(img).alternativeText;
  return typeof alt === "string" && alt.trim() ? alt.trim() : fallback;
}
