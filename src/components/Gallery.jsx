import React, { useState, useEffect, useCallback } from "react";
import { useIntersectionObserver } from "../hooks/useIntersectionObserver";
import Lightbox from "yet-another-react-lightbox";
import Captions from "yet-another-react-lightbox/plugins/captions";
import "yet-another-react-lightbox/styles.css";
import "yet-another-react-lightbox/plugins/captions.css";
import { fetchGalleryImages } from "../services/strapiContent";
import "./Gallery.css";

const MAX_VISIBLE = 8;

const TEXT = {
  modalAriaLabel: "View all gallery images",
  allPhotos: "All Photos",
  closeAriaLabel: "Close gallery modal",
  openImageAria: "Open image ",
  imageAlt: "Gallery image ",
  title: "Gallery",
  loading: "Loading Gallery...",
  openGalleryImageAria: "Open gallery image ",
  thumbnailAlt: "Gallery thumbnail",
  viewAllAriaLabel: "View all photos",
  viewAll: "View All"
};

// ---------------------------------------------------------------------------
// Helper: extract the best URL from a Strapi media object (v4 or v5)
// ---------------------------------------------------------------------------
function getThumbnailUrl(img) {
  const formats = img?.attributes?.formats || img?.formats || {};
  return (
    formats.small?.url ||
    formats.medium?.url ||
    formats.thumbnail?.url ||
    img?.attributes?.url ||
    img?.url ||
    null
  );
}

function getFullUrl(img) {
  return img?.attributes?.url || img?.url || null;
}

function getCaption(img) {
  return img?.attributes?.caption || img?.caption || null;
}

// ---------------------------------------------------------------------------
// GalleryModal – full-screen overlay showing ALL thumbnails
// ---------------------------------------------------------------------------
function GalleryModal({ images, onClose, onThumbnailClick }) {
  // Lock body scroll while open
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  // Close on Escape key
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  return (
    <div
      className="gallery-modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={TEXT.modalAriaLabel}
    >
      {/* Stop clicks on the inner panel from closing the modal */}
      <div
        className="gallery-modal-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="gallery-modal-header">
          <h3>{TEXT.allPhotos} ({images.length})</h3>
          <button
            className="gallery-modal-close"
            onClick={onClose}
            aria-label={TEXT.closeAriaLabel}
          >
            &times;
          </button>
        </div>

        <div className="gallery-modal-grid">
          {images.map((img, idx) => {
            const thumb = getThumbnailUrl(img);
            if (!thumb) return null;
            return (
              <div
                key={img.id ?? idx}
                className="gallery-modal-item"
                onClick={() => onThumbnailClick(idx)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === "Enter" && onThumbnailClick(idx)}
                aria-label={TEXT.openImageAria + (idx + 1)}
              >
                <img src={thumb} alt={TEXT.imageAlt + (idx + 1)} loading="lazy" />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Gallery – main component
// ---------------------------------------------------------------------------
function Gallery() {
  const [galleryImages, setGalleryImages] = useState([]);
  const [loading, setLoading] = useState(true);

  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);

  const [sectionRef, isVisible] = useIntersectionObserver({ threshold: 0.1 });

  // Fetch gallery images (with full media fields including caption)
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchGalleryImages()
      .then((images) => {
        if (!cancelled) {
          setGalleryImages(images);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Build slides for lightbox (full-size URL + caption)
  const slides = galleryImages.map((img) => ({
    src: getFullUrl(img),
    description: getCaption(img) || undefined,
  }));

  const openLightbox = useCallback((index) => {
    setModalOpen(false);
    setLightboxIndex(index);
    setLightboxOpen(true);
  }, []);

  const openLightboxFromModal = useCallback((index) => {
    setLightboxIndex(index);
    setLightboxOpen(true);
  }, []);

  const visibleImages = galleryImages.slice(0, MAX_VISIBLE);
  const hasMore = galleryImages.length > MAX_VISIBLE;

  return (
    <div
      className={`gallery-section ${isVisible ? "is-visible" : ""}`}
      ref={sectionRef}
    >
      <div className="gallery-wrapper">
        <h2>{TEXT.title}</h2>

        {loading && <p className="gallery-loading">{TEXT.loading}</p>}

        {/* ---- Main 8-image grid ---- */}
        <div className="gallery-grid">
          {visibleImages.map((img, idx) => {
            const thumb = getThumbnailUrl(img);
            if (!thumb) return null;
            return (
              <div
                key={img.id}
                className="gallery-item"
                onClick={() => openLightbox(idx)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === "Enter" && openLightbox(idx)}
                aria-label={TEXT.openGalleryImageAria + (idx + 1)}
              >
                <img src={thumb} alt={TEXT.thumbnailAlt} loading="lazy" />
              </div>
            );
          })}
          {/* ---- "View All" card (Only inside the grid for mobile/desktop parity) ---- */}
          {hasMore && (
            <div
              className="view-all-item"
              onClick={() => setModalOpen(true)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === "Enter" && setModalOpen(true)}
              aria-label={TEXT.viewAllAriaLabel}
            >
              <div className="view-all-overlay">
                <span>{TEXT.viewAll}</span>
                <span className="count">({galleryImages.length})</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ---- View All Modal ---- */}
      {modalOpen && (
        <GalleryModal
          images={galleryImages}
          onClose={() => setModalOpen(false)}
          onThumbnailClick={openLightboxFromModal}
        />
      )}

      {/* ---- Lightbox with Captions plugin ---- */}
      <Lightbox
        open={lightboxOpen}
        close={() => setLightboxOpen(false)}
        slides={slides}
        index={lightboxIndex}
        plugins={[Captions]}
        captions={{ showToggle: false, descriptionTextAlign: "center" }}
      />
    </div>
  );
}

export default Gallery;
