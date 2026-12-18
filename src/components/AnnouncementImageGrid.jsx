import React, { useState, useCallback } from "react";
import { FaSearchPlus } from "react-icons/fa";
import {
  extractMediaDimensions,
  getBestImageUrl,
  getMediaAlt,
  getMediaOrientation,
} from "../utils/imageOrientation";
import "./AnnouncementImageGrid.css";

/**
 * Renders an adaptive Twitter-style image grid for 1–4 images.
 * For > 4 images, only the first 4 are shown in the grid.
 * The 4th slot shows a "+N more" overlay, but clicking any
 * thumbnail opens the lightbox for the FULL image array.
 *
 * Props:
 *   images    – array of Strapi media objects (from `populate=images`)
 *   onImageClick(index) – callback to open the lightbox at that index
 */
function AnnouncementImageGrid({ images, onImageClick }) {
  const [measuredDims, setMeasuredDims] = useState({});

  const handleImageLoad = useCallback((dimKey, event) => {
    const { naturalWidth, naturalHeight } = event.currentTarget;
    if (!naturalWidth || !naturalHeight) return;

    setMeasuredDims((prev) => {
      const existing = prev[dimKey];
      if (
        existing &&
        existing.width === naturalWidth &&
        existing.height === naturalHeight
      ) {
        return prev;
      }
      return {
        ...prev,
        [dimKey]: { width: naturalWidth, height: naturalHeight },
      };
    });
  }, []);

  if (!images || images.length === 0) return null;

  // We display at most 4 thumbnails in the grid
  const displayImages = images.slice(0, 4);
  const extraCount = images.length - 4; // positive only when > 4
  const count = Math.min(displayImages.length, 4);

  const items = displayImages.reduce((acc, img, idx) => {
    const url = getBestImageUrl(img);
    if (!url) return acc;

    const meta = extractMediaDimensions(img);
    const hasMetaDims = meta.width !== null && meta.height !== null;
    const dimKey = `${img?.id ?? idx}-${url}`;
    const orientation = getMediaOrientation(
      img,
      hasMetaDims ? undefined : measuredDims[dimKey]
    );

    acc.push({
      img,
      idx,
      url,
      alt: getMediaAlt(img, `Announcement image ${idx + 1}`),
      meta,
      hasMetaDims,
      dimKey,
      orientation,
    });
    return acc;
  }, []);

  if (items.length === 0) return null;

  const gridClasses = ["announcement-image-grid", `count-${count}`];

  if (count === 1) {
    const singleOrientation = items[0].orientation || "landscape";
    gridClasses.push(`orientation-${singleOrientation}`);
  } else if (count === 2) {
    const hasPortrait = items.some((item) => item.orientation === "portrait");
    gridClasses.push(hasPortrait ? "has-portrait" : "is-landscape-pair");
  }

  return (
    <div className={gridClasses.join(" ")}>
      {items.map(({ img, idx, url, alt, meta, hasMetaDims, dimKey, orientation }) => {
        const isLastSlot = idx === 3 && extraCount > 0;
        const singleOrientation =
          count === 1 ? orientation || "landscape" : orientation;
        const useBackdrop =
          count === 1 &&
          (singleOrientation === "portrait" || singleOrientation === "square");
        const cellClassName =
          count > 1 && orientation === "portrait"
            ? "announcement-img-cell is-portrait-cell"
            : "announcement-img-cell";

        return (
          <div
            key={img?.id ?? idx}
            className={cellClassName}
            onClick={() => onImageClick(idx)}
            role="button"
            aria-label={`View image ${idx + 1}`}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                if (e.key === " ") e.preventDefault();
                onImageClick(idx);
              }
            }}
          >
            {count === 1 ? (
              <>
                {useBackdrop && (
                  <img
                    src={url}
                    alt=""
                    aria-hidden="true"
                    className="announcement-img-backdrop"
                    loading="lazy"
                  />
                )}
                <img
                  src={url}
                  alt={alt}
                  className="announcement-img-foreground"
                  loading="lazy"
                  width={meta.width ?? undefined}
                  height={meta.height ?? undefined}
                  onLoad={
                    hasMetaDims ? undefined : (e) => handleImageLoad(dimKey, e)
                  }
                />
                <span className="announcement-img-zoom-badge" aria-hidden="true">
                  <FaSearchPlus />
                </span>
              </>
            ) : (
              <img
                src={url}
                alt={alt}
                loading="lazy"
                width={meta.width ?? undefined}
                height={meta.height ?? undefined}
                onLoad={
                  hasMetaDims ? undefined : (e) => handleImageLoad(dimKey, e)
                }
              />
            )}

            {/* "+N more" overlay on the 4th slot when there are extras */}
            {isLastSlot && (
              <div className="announcement-img-more-overlay">
                <span>+{extraCount}</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default AnnouncementImageGrid;
