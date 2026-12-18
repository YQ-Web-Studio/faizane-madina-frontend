import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import ReactMarkdown from "react-markdown";
import {
  FaChevronLeft,
  FaChevronRight,
  FaChevronDown,
  FaListUl,
} from "react-icons/fa";
import { useIntersectionObserver } from "../hooks/useIntersectionObserver";
import { useMediaQuery } from "../hooks/useMediaQuery";
import Lightbox from "yet-another-react-lightbox";
import Captions from "yet-another-react-lightbox/plugins/captions";
import "yet-another-react-lightbox/styles.css";
import "yet-another-react-lightbox/plugins/captions.css";
import AnnouncementImageGrid from "./AnnouncementImageGrid";
import "./Announcements.css";

const API_URL = import.meta.env.VITE_STRAPI_API_URL || "http://localhost:1337";

const convertBlocksToMarkdown = (blocks) => {
  if (!Array.isArray(blocks)) return "";
  return blocks
    .map((block) =>
      Array.isArray(block?.children)
        ? block.children.map((child) => child?.text || "").join("")
        : ""
    )
    .join("\n\n");
};

function getFullUrl(img) {
  return img?.attributes?.url || img?.url || null;
}

function getCaption(img) {
  return img?.attributes?.caption || img?.caption || undefined;
}

function getAnnouncementImages(announcement) {
  const raw = announcement?.images?.data || announcement?.images || [];
  return Array.isArray(raw) ? raw : [];
}

function parsePublishedDate(publishedAt) {
  if (!publishedAt) return null;
  const date = new Date(publishedAt);
  return Number.isNaN(date.getTime()) ? null : date;
}

const TEXT = {
  title: "Announcements",
  fallbackTitle: "Masjid Announcement",
  noDate: "No Date",
  noAnnouncements: "There are no new announcements at this time.",
  indexHeading: "All Announcements",
  indexAriaLabel: "Announcements index",
  selectorPrefix: "All Announcements",
  selectorOf: "of",
  previousAnnouncementAria: "Previous announcement",
  nextAnnouncementAria: "Next announcement",
  drawerAriaLabel: "Browse all announcements",
  closeDrawerAria: "Close announcements drawer",
};

function getAnnouncementTitle(announcement) {
  const title = announcement?.title;
  return typeof title === "string" && title.trim()
    ? title.trim()
    : TEXT.fallbackTitle;
}

function formatIndexDate(publishedAt) {
  const date = parsePublishedDate(publishedAt);
  if (!date) return TEXT.noDate;
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function AnnouncementDrawer({
  announcements,
  selectedId,
  onSelect,
  onClose,
  triggerRef,
}) {
  const panelRef = useRef(null);
  const closeButtonRef = useRef(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const activeEl = document.activeElement;
    const returnTarget =
      triggerRef?.current ||
      (activeEl instanceof HTMLElement ? activeEl : null);
    closeButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      if (returnTarget && returnTarget.isConnected) {
        returnTarget.focus();
      }
    };
  }, [triggerRef]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;

      const focusable = panelRef.current.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable.length) {
        e.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey) {
        if (
          document.activeElement === first ||
          !panelRef.current.contains(document.activeElement)
        ) {
          e.preventDefault();
          last.focus();
        }
      } else if (
        document.activeElement === last ||
        !panelRef.current.contains(document.activeElement)
      ) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="announcement-drawer-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={TEXT.drawerAriaLabel}
    >
      <div
        ref={panelRef}
        className="announcement-drawer-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="announcement-drawer-header">
          <h3>
            {TEXT.indexHeading} ({announcements.length})
          </h3>
          <button
            ref={closeButtonRef}
            type="button"
            className="announcement-drawer-close"
            onClick={onClose}
            aria-label={TEXT.closeDrawerAria}
          >
            &times;
          </button>
        </div>

        <div className="announcement-drawer-list">
          {announcements.map((item) => {
            const isSelected = item.id === selectedId;
            return (
              <button
                key={item.id}
                type="button"
                className={`announcement-index-item ${
                  isSelected ? "is-active" : ""
                }`}
                aria-current={isSelected ? "true" : undefined}
                onClick={() => onSelect(item.id)}
              >
                <span className="announcement-index-title">
                  {getAnnouncementTitle(item)}
                </span>
                <span className="announcement-index-date">
                  {formatIndexDate(item.publishedAt)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Announcements() {
  const [allAnnouncements, setAllAnnouncements] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [sectionRef, isVisible] = useIntersectionObserver({ threshold: 0.1 });
  const containerRef = useRef(null);
  const selectorTriggerRef = useRef(null);
  const isMobile = useMediaQuery("(max-width: 767px)");

  useEffect(() => {
    if (!isMobile) setDrawerOpen(false);
  }, [isMobile]);

  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxSlides, setLightboxSlides] = useState([]);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  const openLightbox = useCallback((images, startIndex) => {
    setLightboxSlides(
      images.map((img) => ({
        src: getFullUrl(img),
        description: getCaption(img),
      }))
    );
    setLightboxIndex(startIndex);
    setLightboxOpen(true);
  }, []);

  useEffect(() => {
    async function fetchAnnouncements() {
      try {
        const url =
          `${API_URL}/api/announcements` +
          `?sort=publishedAt:desc` +
          `&populate=*` +
          `&pagination[pageSize]=100`;

        const res = await fetch(url);
        if (!res.ok) throw new Error("Failed to fetch announcements.");
        const data = await res.json();
        setAllAnnouncements(data.data ?? []);
      } catch (err) {
        console.error("Failed to fetch announcements:", err);
      }
    }
    fetchAnnouncements();
  }, []);

  const selectedAnnouncement = useMemo(() => {
    if (!allAnnouncements.length) return null;
    return (
      allAnnouncements.find((item) => item.id === selectedId) ||
      allAnnouncements[0]
    );
  }, [allAnnouncements, selectedId]);

  const selectedIndex = useMemo(() => {
    if (!selectedAnnouncement) return 0;
    const idx = allAnnouncements.findIndex(
      (item) => item.id === selectedAnnouncement.id
    );
    return idx >= 0 ? idx : 0;
  }, [allAnnouncements, selectedAnnouncement]);

  const hasMultiple = allAnnouncements.length > 1;

  const handleSelectAnnouncement = useCallback(
    (id, shouldScrollOnMobile = false) => {
      setSelectedId(id);
      setDrawerOpen(false);
      if (shouldScrollOnMobile && isMobile && containerRef.current) {
        const prefersReduced =
          typeof window !== "undefined" &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        containerRef.current.scrollIntoView({
          behavior: prefersReduced ? "auto" : "smooth",
          block: "start",
        });
      }
    },
    [isMobile]
  );

  const handleStep = useCallback(
    (delta) => {
      if (!hasMultiple) return;
      const nextIndex = selectedIndex + delta;
      if (nextIndex < 0 || nextIndex >= allAnnouncements.length) return;
      setSelectedId(allAnnouncements[nextIndex].id);
    },
    [allAnnouncements, hasMultiple, selectedIndex]
  );

  const dateMonthDayOptions = { month: "short", day: "numeric" };
  const dateYearOptions = { year: "numeric" };

  const publishedDate = selectedAnnouncement
    ? parsePublishedDate(selectedAnnouncement.publishedAt)
    : null;
  const markdownContent = selectedAnnouncement
    ? convertBlocksToMarkdown(selectedAnnouncement.content).trim()
    : "";
  const selectedImages = selectedAnnouncement
    ? getAnnouncementImages(selectedAnnouncement)
    : [];

  return (
    <div
      className={`announcements-section ${isVisible ? "is-visible" : ""}`}
      ref={sectionRef}
    >
      <div className="announcements-content-wrapper">
        <h2>{TEXT.title}</h2>

        {selectedAnnouncement ? (
          <div
            ref={containerRef}
            className={`announcements-container ${
              hasMultiple ? "has-index" : "is-single"
            }`}
          >
            {hasMultiple && isMobile && (
              <div className="announcement-mobile-bar">
                <button
                  ref={selectorTriggerRef}
                  type="button"
                  className="announcement-selector-trigger"
                  onClick={() => setDrawerOpen(true)}
                  aria-haspopup="dialog"
                  aria-expanded={drawerOpen}
                >
                  <FaListUl className="selector-icon" aria-hidden="true" />
                  <span className="selector-label">{TEXT.selectorPrefix}</span>{" "}
                  <span className="selector-count">
                    ({selectedIndex + 1} {TEXT.selectorOf} {allAnnouncements.length})
                  </span>
                  <FaChevronDown
                    className="selector-chevron"
                    aria-hidden="true"
                  />
                </button>

                <div className="announcement-step-controls">
                  <button
                    type="button"
                    className="announcement-step-btn"
                    onClick={() => handleStep(-1)}
                    disabled={selectedIndex === 0}
                    aria-label={TEXT.previousAnnouncementAria}
                  >
                    <FaChevronLeft aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="announcement-step-btn"
                    onClick={() => handleStep(1)}
                    disabled={selectedIndex === allAnnouncements.length - 1}
                    aria-label={TEXT.nextAnnouncementAria}
                  >
                    <FaChevronRight aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            <article
              className="announcement-detail-pane"
              aria-live="polite"
              key={selectedAnnouncement.id}
            >
              <div className="announcement-date-badge">
                {publishedDate ? (
                  <>
                    <span className="date-month-day">
                      {publishedDate.toLocaleDateString(
                        "en-GB",
                        dateMonthDayOptions
                      )}
                    </span>
                    <span className="date-year">
                      {publishedDate.toLocaleDateString(
                        "en-GB",
                        dateYearOptions
                      )}
                    </span>
                  </>
                ) : (
                  <span>{TEXT.noDate}</span>
                )}
              </div>

              <div className="announcement-main">
                <h3>{getAnnouncementTitle(selectedAnnouncement)}</h3>

                {markdownContent && (
                  <div className="announcement-content">
                    <ReactMarkdown>{markdownContent}</ReactMarkdown>
                  </div>
                )}

                {selectedImages.length > 0 && (
                  <AnnouncementImageGrid
                    images={selectedImages}
                    onImageClick={(idx) => openLightbox(selectedImages, idx)}
                  />
                )}
              </div>
            </article>

            {hasMultiple && !isMobile && (
              <aside
                className="announcement-index-pane"
                aria-label={TEXT.indexAriaLabel}
              >
                <div className="announcement-index-header">
                  <span>{TEXT.indexHeading}</span>
                  <span className="announcement-index-count">
                    {allAnnouncements.length}
                  </span>
                </div>

                <div className="announcement-index-list">
                  {allAnnouncements.map((item) => {
                    const isSelected = item.id === selectedAnnouncement.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`announcement-index-item ${
                          isSelected ? "is-active" : ""
                        }`}
                        aria-current={isSelected ? "true" : undefined}
                        onClick={() => handleSelectAnnouncement(item.id, false)}
                      >
                        <span className="announcement-index-title">
                          {getAnnouncementTitle(item)}
                        </span>
                        <span className="announcement-index-date">
                          {formatIndexDate(item.publishedAt)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </aside>
            )}
          </div>
        ) : (
          <p className="no-announcements-message">{TEXT.noAnnouncements}</p>
        )}
      </div>

      {hasMultiple && isMobile && drawerOpen && selectedAnnouncement && (
        <AnnouncementDrawer
          announcements={allAnnouncements}
          selectedId={selectedAnnouncement.id}
          onSelect={(id) => handleSelectAnnouncement(id, true)}
          onClose={() => setDrawerOpen(false)}
          triggerRef={selectorTriggerRef}
        />
      )}

      <Lightbox
        open={lightboxOpen}
        close={() => setLightboxOpen(false)}
        slides={lightboxSlides}
        index={lightboxIndex}
        plugins={[Captions]}
        captions={{ showToggle: false, descriptionTextAlign: "center" }}
      />
    </div>
  );
}

export default Announcements;
