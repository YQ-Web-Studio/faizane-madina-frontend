import React, { Suspense, lazy, useEffect } from "react";
import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
// Import Top-of-Page components normally to prevent Layout Shifts (CLS)
import PrayerTimes from "./components/PrayerTimes";
import RamadanCountdown from "./components/RamadanCountdown";
import LatestUpdatePopup from "./components/LatestUpdatePopup";
import "./App.css";

// Lazy Load "Below the Fold" content to save bandwidth (FCP)
const Services = lazy(() => import("./components/Services"));
const Announcements = lazy(() => import("./components/Announcements"));
const WhatsApp = lazy(() => import("./components/WhatsApp"));
const Donate = lazy(() => import("./components/Donate"));
const Gallery = lazy(() => import("./components/Gallery"));
const Footer = lazy(() => import("./components/Footer"));

const TEXT = {
  loading: "Loading..."
};

// A placeholder for the bottom sections
const SectionLoader = () => (
  <div style={{ padding: "4rem 0", textAlign: "center", color: "#047857" }}>
    <div className="loader">{TEXT.loading}</div>
  </div>
);

function App() {
  useEffect(() => {
    if (typeof window !== "undefined" && window.self !== window.top) {
      const blockNavigation = (e) => {
        const target = e.target;
        const link = target.closest("a");
        if (link) {
          e.preventDefault();
          e.stopPropagation();
          console.warn("Navigation is disabled in live portfolio preview mode.");
        }
      };

      document.addEventListener("click", blockNavigation, true);
      return () => document.removeEventListener("click", blockNavigation, true);
    }
  }, []);

  return (
    <div className="app">
      <Navbar />

      <main className="main-content">
        <section id="home" className="section">
          <Hero />
        </section>

        {/* STABLE ZONE: Loaded instantly, no layout shifts */}
        <section id="prayer-times" className="section prayer-section-wrapper">
          <PrayerTimes />
        </section>

        {/* LAZY ZONE: Loaded in background */}
        <Suspense fallback={<SectionLoader />}>
          {/* Announcements positioned directly before Services per FMMS-1 */}
          <section id="announcements" className="section">
            <Announcements />
          </section>

          <section id="whatsapp" className="section whatsapp-section-band">
            <WhatsApp />
          </section>

          <section id="services" className="section">
            <Services />
          </section>

          <section id="donate" className="section">
            <Donate />
          </section>

          <section id="gallery" className="section">
            <Gallery />
          </section>
        </Suspense>
      </main>

      <section id="footer" className="section">
        <Suspense fallback={null}>
          <Footer />
        </Suspense>
      </section>

      <LatestUpdatePopup />
    </div>
  );
}

export default App;
