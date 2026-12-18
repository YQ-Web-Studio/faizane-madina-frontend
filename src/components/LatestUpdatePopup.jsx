import React, { useState, useEffect, useCallback, useRef } from "react";
import ReactMarkdown from "react-markdown";
import { useMediaQuery } from "../hooks/useMediaQuery";
import {
  fetchAnnouncements,
  fetchGalleryImages,
} from "../services/strapiContent";
import {
  getLatestUpdate,
  isUpdateDismissed,
  setDismissedUpdateKey,
} from "../utils/latestUpdate";
import "./LatestUpdatePopup.css";

const TEXT = {
  regionAriaLabel: "Latest Masjid update",
  announcementBadge: "Latest Announcement",
  galleryBadge: "New in Gallery",
  untitledAnnouncement: "Masjid Announcement",
  galleryFallbackTitle: "New photo added to gallery",
  galleryFallbackSubtitle: "A new photo was recently added to our gallery.",
  defaultGalleryAlt: "Community gallery photo",
  defaultAnnouncementAlt: "Announcement image",
  tapToRead: "Tap to read full post →",
  tapToViewFlyer: "Tap to view flyer →",
  tapToViewPhoto: "Tap to view photo →",
  viewAllAnnouncements: "View All Announcements",
  viewAllPhotos: "View All Photos",
  minimizeAria: "Minimize latest update",
  minimizeLabel: "Minimize",
  closeAria: "Dismiss latest update",
  expandAria: "Expand latest update",
};

const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

function formatUpdateDate(timestamp) {
  if (!Number.isFinite(timestamp)) return "";
  return DATE_FORMAT.format(new Date(timestamp));
}

function classifyNaturalOrientation(width, height) {
  if (!width || !height) return null;
  const ratio = width / height;
  if (ratio < 0.9) return "portrait";
  if (ratio <= 1.15) return "square";
  return "landscape";
}

function isTargetSectionVisible() {
  if (typeof document === "undefined" || typeof window === "undefined") {
    return false;
  }
  const viewportHeight = window.innerHeight;
  return ["announcements", "gallery"].some((id) => {
    const el = document.getElementById(id);
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    return rect.height > 0 && rect.top < viewportHeight && rect.bottom > 0;
  });
}

function isOverlayOpen() {
  if (typeof document === "undefined") return false;
  return Boolean(
    document.body?.style.overflow === "hidden" ||
      document.querySelector('[role="dialog"], .yarl__root')
  );
}

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function LatestUpdateMedia({ image, alt, orientation, onImageLoad }) {
  const isContained = orientation === "portrait" || orientation === "square";

  return (
    <div
      className={`latest-update-media ${
        isContained ? "is-contained" : "is-landscape"
      }`}
    >
      {isContained ? (
        <img
          src={image.url}
          alt=""
          aria-hidden="true"
          className="latest-update-media-backdrop"
        />
      ) : null}
      <img
        src={image.url}
        alt={alt}
        width={image.width || undefined}
        height={image.height || undefined}
        className="latest-update-media-image"
        onLoad={onImageLoad}
      />
    </div>
  );
}

function LatestUpdatePopup({ delayMs = 3200 }) {
  const isMobile = useMediaQuery("(max-width: 767px)");
  const [item, setItem] = useState(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [loadedOrientations, setLoadedOrientations] = useState({});

  const visitedTargetRef = useRef(false);
  const scrollIntervalRef = useRef(null);

  useEffect(() => {
    return () => {
      if (scrollIntervalRef.current !== null) {
        window.clearInterval(scrollIntervalRef.current);
        scrollIntervalRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    if (window.self !== window.top) return undefined;

    let cancelled = false;
    let revealTimer = null;
    visitedTargetRef.current = isTargetSectionVisible();

    const handleScroll = () => {
      if (isTargetSectionVisible()) {
        visitedTargetRef.current = true;
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });

    Promise.all([fetchAnnouncements(), fetchGalleryImages()]).then(
      ([announcements, galleryImages]) => {
        if (cancelled) return;

        const latest = getLatestUpdate(announcements, galleryImages);
        if (!latest || isUpdateDismissed(latest.uniqueKey)) {
          window.removeEventListener("scroll", handleScroll);
          return;
        }

        revealTimer = window.setTimeout(() => {
          window.removeEventListener("scroll", handleScroll);
          if (cancelled) return;
          if (
            visitedTargetRef.current ||
            isTargetSectionVisible() ||
            isOverlayOpen()
          ) {
            return;
          }
          setItem(latest);
          setIsExpanded(false);
          setIsVisible(true);
        }, delayMs);
      }
    );

    return () => {
      cancelled = true;
      window.removeEventListener("scroll", handleScroll);
      if (revealTimer !== null) {
        window.clearTimeout(revealTimer);
      }
    };
  }, [delayMs]);

  const handleDismiss = useCallback(() => {
    if (item?.uniqueKey) {
      setDismissedUpdateKey(item.uniqueKey);
    }
    setIsVisible(false);
    setIsExpanded(false);
  }, [item]);

  useEffect(() => {
    if (!isVisible) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        handleDismiss();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isVisible, handleDismiss]);

  const handleViewAll = useCallback(() => {
    if (!item) return;
    const targetId = item.targetId;
    setDismissedUpdateKey(item.uniqueKey);
    setIsVisible(false);
    setIsExpanded(false);

    const scrollToTarget = () => {
      const target = document.getElementById(targetId);
      if (!target) return false;
      target.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "start",
      });
      return true;
    };

    if (scrollToTarget()) return;

    if (scrollIntervalRef.current !== null) {
      window.clearInterval(scrollIntervalRef.current);
    }

    const startedAt = Date.now();
    scrollIntervalRef.current = window.setInterval(() => {
      if (scrollToTarget() || Date.now() - startedAt >= 3000) {
        window.clearInterval(scrollIntervalRef.current);
        scrollIntervalRef.current = null;
      }
    }, 100);
  }, [item]);

  const handleImageLoad = useCallback(
    (event) => {
      const imageUrl = item?.image?.url;
      if (!imageUrl || item.image.orientation) return;
      const detected = classifyNaturalOrientation(
        event.currentTarget.naturalWidth,
        event.currentTarget.naturalHeight
      );
      if (!detected) return;
      setLoadedOrientations((prev) =>
        prev[imageUrl] === detected ? prev : { ...prev, [imageUrl]: detected }
      );
    },
    [item]
  );

  if (!isVisible || !item) return null;

  const isAnnouncement = item.type === "announcement";
  const badgeText = isAnnouncement ? TEXT.announcementBadge : TEXT.galleryBadge;
  const formattedDate = formatUpdateDate(item.timestamp);
  const titleText = isAnnouncement
    ? item.title || TEXT.untitledAnnouncement
    : item.caption || TEXT.galleryFallbackTitle;
  const imageAlt = item.image
    ? item.image.alt ||
      (isAnnouncement ? TEXT.defaultAnnouncementAlt : TEXT.defaultGalleryAlt)
    : "";
  const resolvedOrientation = item.image
    ? item.image.orientation || loadedOrientations[item.image.url] || null
    : null;
  const ctaLabel = isAnnouncement
    ? TEXT.viewAllAnnouncements
    : TEXT.viewAllPhotos;
  const showCompact = isMobile && !isExpanded;
  const compactCue = isAnnouncement
    ? !item.content && item.image
      ? TEXT.tapToViewFlyer
      : TEXT.tapToRead
    : TEXT.tapToViewPhoto;

  return (
    <aside
      className={`latest-update-card ${
        isMobile ? (isExpanded ? "is-mobile is-expanded" : "is-mobile is-compact") : "is-desktop"
      }`}
      role="region"
      aria-label={TEXT.regionAriaLabel}
      aria-live="polite"
    >
      <div className="latest-update-header">
        <div className="latest-update-meta">
          <span className="latest-update-badge">{badgeText}</span>
          {formattedDate ? (
            <span className="latest-update-date">{formattedDate}</span>
          ) : null}
        </div>
        <div className="latest-update-header-actions">
          {isMobile && isExpanded ? (
            <button
              type="button"
              className="latest-update-minimize"
              onClick={() => setIsExpanded(false)}
              aria-label={TEXT.minimizeAria}
            >
              {TEXT.minimizeLabel}
            </button>
          ) : null}
          <button
            type="button"
            className="latest-update-close"
            onClick={handleDismiss}
            aria-label={TEXT.closeAria}
          >
            &times;
          </button>
        </div>
      </div>

      {showCompact ? (
        <button
          type="button"
          className="latest-update-compact-trigger"
          onClick={() => setIsExpanded(true)}
          aria-expanded={false}
          aria-label={TEXT.expandAria}
        >
          {item.image ? (
            <img
              src={item.image.url}
              alt={imageAlt}
              width={64}
              height={64}
              className="latest-update-compact-thumb"
              onLoad={handleImageLoad}
            />
          ) : null}
          <span className="latest-update-compact-copy">
            <span
              className={`latest-update-compact-title ${
                isAnnouncement && item.excerpt ? "is-single-line" : "is-two-lines"
              }`}
            >
              {titleText}
            </span>
            {isAnnouncement && item.excerpt ? (
              <span className="latest-update-compact-excerpt">
                {item.excerpt}
              </span>
            ) : null}
            <span className="latest-update-compact-cue">{compactCue}</span>
          </span>
        </button>
      ) : (
        <>
          <div className="latest-update-body">
            {item.image ? (
              <LatestUpdateMedia
                image={item.image}
                alt={imageAlt}
                orientation={resolvedOrientation}
                onImageLoad={handleImageLoad}
              />
            ) : null}

            {isAnnouncement ? (
              <div className="latest-update-text">
                <h3 className="latest-update-title">{titleText}</h3>
                {item.content ? (
                  <div className="latest-update-markdown">
                    <ReactMarkdown>{item.content}</ReactMarkdown>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="latest-update-text">
                <p className="latest-update-caption">
                  {item.caption || TEXT.galleryFallbackSubtitle}
                </p>
              </div>
            )}
          </div>

          <div className="latest-update-footer">
            <button
              type="button"
              className="latest-update-cta"
              onClick={handleViewAll}
            >
              {ctaLabel}
            </button>
          </div>
        </>
      )}
    </aside>
  );
}

export default LatestUpdatePopup;
