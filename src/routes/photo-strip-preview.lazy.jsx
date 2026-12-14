import { createLazyFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { usePhotoContext } from "../context/PhotoContext";
import "../assets/css/photo-strip-preview.lazy.css";
import "../assets/css/photo-filters.css";
import "../assets/css/footer.css";
//import liloStitchFrameB from "../assets/images/frames/lilo_stitch_frames/lilo_stitch_frame_b.png";
//import xmasFrameB from "../assets/images/frames/xmas_party_frames/xmas_frame_b.png";
import Footer from "../components/Footer";
import PhotoStripPrinter from "../components/PhotoStripPrinter";
import PromoModal from "../components/PromoModal";
import QuoteModal from "../components/QuoteModal";
import { downloadAsJPEG } from "../assets/javascript/downloadJpeg.js";
import { downloadAsGIF } from "../assets/javascript/downloadGif.js";
import { downloadIndividualImages } from "../assets/javascript/downloadIndividualImages.js";
import { generatePhotoStrip } from "../assets/javascript/generatePhotoStrip.js";
import { frameOptions, colorOptions, filterOptions } from "../constants";

export const Route = createLazyFileRoute("/photo-strip-preview")({
  component: PhotoStripPreviewComponent,
});

function PhotoStripPreviewComponent() {
  const navigate = useNavigate();
  const { photoSession, resetSession, hasActiveSession } = usePhotoContext();
  const canvasRef = useRef(null);
  const [stripGenerated, setStripGenerated] = useState(false);
  const [printStatus, setPrintStatus] = useState("idle"); // 'idle' | 'printing' | 'ready'
  const [isGeneratingGif, setIsGeneratingGif] = useState(false);
  const [frameColor, setFrameColor] = useState("#ffffff"); // Default white frame
  const [selectedFrame, setSelectedFrame] = useState(null); // Default no frame
  const [selectedFilter, setSelectedFilter] = useState(filterOptions[0]); // Default original (no filter)
  const [showPromoModal, setShowPromoModal] = useState(false);
  const [pendingDownloadType, setPendingDownloadType] = useState(null); // 'jpeg' or 'gif'
  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [hasDownloaded, setHasDownloaded] = useState(false);

  // Determine which photos/layout to use (shared or local session)
  const { photos, layout, photoCount } = photoSession;

  // Photo strip width based on layout
  // Using 2x scale for display (mobile-compatible) while maintaining quality
  const getStripWidth = () => {
    switch (layout) {
      case "a":
      case "b":
      case "d":
        return 2400; // 2x scale of 1200px (mobile-compatible)
      case "c":
        return 1200; // 2x scale of 600px
      default:
        return 0;
    }
  };

  const stripWidth = getStripWidth();

  // Gap between photos - scaled 2x for display
  const getPhotoGap = () => {
    switch (layout) {
      case "a":
        return 60; // 2x of 30
      case "b":
        return 240; // 2x of 120
      case "c":
      case "d":
        return 80; // 2x of 40
      default:
        return 0;
    }
  };
  const photoGap = getPhotoGap();

  // Adjust padding based on layout - scaled 2x for display
  let canvasPadding;
  switch (layout) {
    case "a":
      canvasPadding = { top: 240, left: 134 }; // 2x of { top: 120, left: 67 }
      break;
    case "b":
      canvasPadding = { top: 320, left: 120 }; // 2x of { top: 160, left: 60 }
      break;
    case "c":
      canvasPadding = { top: 120, left: 60 }; // 2x of { top: 60, left: 30 }
      break;
    case "d":
      canvasPadding = { top: 140, left: 194 }; // 2x of { top: 70, left: 97 }
      break;
    default:
      canvasPadding = { top: 0, left: 0 };
  }

  // Calculate height - scaled 2x for display (mobile-compatible)
  const getStripHeight = () => {
    switch (layout) {
      case "a": // 4 photos, 1 per row - standard 2:6 aspect ratio
      case "b": // 3 photos, 1 per row - standard 2:6 aspect ratio
        return 7200; // 2x of 3600 (~17MP total, within mobile limits)
      case "c": // 2 photos, 1 per row - standard 4:6 aspect ratio
      case "d": // 2 photos, 1 per row - standard 2:6 aspect ratio
        return 3600; // 2x of 1800
      default:
        return stripWidth * 3; // Default to 2:6 ratio
    }
  };
  const stripHeight = getStripHeight();

  // Canvas dimensions including padding
  const canvasWidth = stripWidth;
  const canvasHeight = stripHeight;

  // Function to go back and take new photos
  const takeNewPhotos = () => {
    resetSession();
    navigate({ to: "/" });
  };

  // Redirect to home if no session is active
  useEffect(() => {
    if (
      !hasActiveSession() ||
      !photoSession.photos ||
      photoSession.photos.length === 0
    ) {
      navigate({ to: "/" });
    }
  }, [hasActiveSession, photoSession.photos, navigate]);

  // Generate the photo strip when component mounts or frame color/frame/filter changes
  useEffect(() => {
    if (photos && photos.length > 0) {
      handleGeneratePhotoStrip();
    }
  }, [photos, frameColor, selectedFrame, selectedFilter]);
  // Wrapper function to call the external generatePhotoStrip function
  const handleGeneratePhotoStrip = async () => {
    await generatePhotoStrip({
      canvas: canvasRef.current,
      photos,
      layout,
      frameColor,
      selectedFrame,
      selectedFilter,
      canvasWidth,
      canvasHeight,
      stripWidth,
      canvasPadding,
      photoGap,
      setStripGenerated,
    });
  };

  // Early return check - must be AFTER all hooks have been called

  // For local sessions without photos
  if (!hasActiveSession() || !photos || photos.length === 0) {
    return (
      <div className="photo-strip-container page-container">
        <h2>Redirecting...</h2>
        <p>Loading photo session...</p>
        <Footer />
      </div>
    );
  } // Smart modal display logic - "3-strike" system (JPEG downloads only)
  const shouldShowModal = () => {
    const jpegDownloadCount = parseInt(
      localStorage.getItem("little-craft-download-count") || "0"
    );
    const nextJpegDownloadCount = jpegDownloadCount + 1;

    // Show modal on strategic JPEG downloads: 1st, 5th, and 15th
    const showOnDownloads = [1, 5, 15];
    return showOnDownloads.includes(nextJpegDownloadCount);
  };

  const incrementDownloadCount = () => {
    // Only increment for JPEG downloads (those that can trigger modals)
    const currentCount = parseInt(
      localStorage.getItem("little-craft-download-count") || "0"
    );
    localStorage.setItem(
      "little-craft-download-count",
      (currentCount + 1).toString()
    );
  };

  // Handler functions for downloads
  const handleDownloadJPEG = () => {
    if (shouldShowModal()) {
      setShowPromoModal(true);
      setPendingDownloadType("jpeg");
    } else {
      downloadAsJPEG(canvasRef.current, layout);
      incrementDownloadCount();
    }
  };
  const handleDownloadGIF = () => {
    // GIF downloads bypass the promotional modal and don't count toward 3-strike system
    // since GIF is just animated version, not for printing
    downloadAsGIF(photos, layout, setIsGeneratingGif);
    // Note: No incrementDownloadCount() call here
  };

  const handleDownloadIndividualImages = () => {
    // Individual image downloads bypass the promotional modal and don't count toward 3-strike system
    // since these are just individual photos, not the main photo strip
    downloadIndividualImages(photos, layout);
    // Note: No incrementDownloadCount() call here
  }; // Execute the actual download after modal interaction
  const proceedWithDownload = () => {
    // Increment download count when user proceeds from modal
    incrementDownloadCount();

    // Only JPEG downloads go through the modal now
    if (pendingDownloadType === "jpeg") {
      downloadAsJPEG(canvasRef.current, layout);
    }
    setShowPromoModal(false);
    setPendingDownloadType(null);
  };
  // Close modal without downloading
  const closePromoModal = () => {
    // Don't increment count if user closes without downloading
    setShowPromoModal(false);
    setPendingDownloadType(null);
  };

  // Handle Get Quote button from PromoModal
  const handleGetQuote = () => {
    setShowPromoModal(false);
    setShowQuoteModal(true);
    setHasDownloaded(false); // Reset download state for quote flow
  };
  // Handle download from QuoteModal
  const handleQuoteDownload = () => {
    // Only JPEG downloads go through the quote modal
    if (pendingDownloadType === "jpeg") {
      downloadAsJPEG(canvasRef.current, layout);
    }

    incrementDownloadCount();
    setHasDownloaded(true); // Mark as downloaded for quote modal
  };

  // Close quote modal
  const closeQuoteModal = () => {
    setShowQuoteModal(false);
    setPendingDownloadType(null);
    setHasDownloaded(false);
  };

  return (
    <div className="photo-strip-container page-container">
      <h2>Your Photo Strip</h2>{" "}
      <div className="strip-info">
        Layout: {layout.toUpperCase()} - {photoCount} photos
      </div>{" "}
      <div className="strip-preview-container">
        <div className="canvas-container">
          <PhotoStripPrinter
            canvasRef={canvasRef}
            layout={layout}
            stripGenerated={stripGenerated}
            onPrintStatusChange={setPrintStatus}
          />
        </div>{" "}
        <div className="strip-controls-column">
          <div className="color-picker-container">
          <p>Choose Frame Color:</p>
          <div className="color-options">
            {colorOptions.map((option) => (
              <button
                key={option.color}
                className="color-option"
                style={{
                  backgroundColor: option.color,
                  border:
                    frameColor === option.color
                      ? "3px solid #000"
                      : "1px solid #ccc",
                }}
                title={option.name}
                onClick={() => setFrameColor(option.color)}
                aria-label={`Select ${option.name} frame color`}
              />
            ))}
          </div>
          <div className="custom-color-picker">
            <label htmlFor="custom-color">Custom Color:</label>
            <input
              type="color"
              id="custom-color"
              value={frameColor}
              onChange={(e) => setFrameColor(e.target.value)}
              aria-label="Choose custom frame color"
            />{" "}
            <span className="color-value">{frameColor}</span>
          </div>

          {/* Frame Selector */}
          <div className="frame-picker-container">
            <p>Choose Frame:</p>
            <div className="frame-options">
              {frameOptions.map((frame) => {
                const isSupported = frame.supportedLayouts.includes(layout);
                const isSelected = selectedFrame?.id === frame.id;

                return (
                  <button
                    key={frame.id || "no-frame"}
                    className={`frame-option ${!isSupported ? "disabled" : ""} ${isSelected ? "selected" : ""}`}
                    disabled={!isSupported}
                    onClick={() => setSelectedFrame(frame)}
                    aria-label={`Select ${frame.name} frame`}
                    title={
                      !isSupported
                        ? `${frame.name} is only available for layout ${frame.supportedLayouts.join(", ").toUpperCase()}`
                        : frame.name
                    }
                  >
                    {frame.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        {/* Separate Filter Picker Container */}
        <div className="filter-picker-container">
          <p>Choose Photo Filter:</p>
          <div className="filter-options-grid">
            {filterOptions.map((filter) => {
              const isSelected = selectedFilter?.id === filter.id;

              return (
                <button
                  key={filter.id}
                  type="button"
                  className={`filter-option-card ${isSelected ? "selected" : ""}`}
                  onClick={() => setSelectedFilter(filter)}
                  aria-label={`Select ${filter.name} (${filter.subtitle}) filter`}
                  aria-pressed={isSelected}
                  title={`${filter.name} — ${filter.subtitle}`}
                >
                  <div className="filter-thumbnail-wrapper">
                    <img
                      src={photos[0]}
                      alt={`${filter.name} preview`}
                      className={`filter-thumbnail ${filter.className}`}
                    />
                  </div>
                  <span className="filter-option-name">{filter.name}</span>
                  <span className="filter-option-subtitle">
                    {filter.subtitle}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        </div>
      </div>
      {stripGenerated && (
        <div
          className={`download-controls ${printStatus === "ready" ? "revealed" : "printing"}`}
        >
          <p>Download Your Photo Strip</p>{" "}
          <div className="download-buttons">
            <button
              onClick={handleDownloadJPEG}
              className="action-btn download"
            >
              Download Strip
            </button>
            <button
              onClick={handleDownloadGIF}
              disabled={isGeneratingGif}
              className="action-btn download"
            >
              {isGeneratingGif ? "Creating GIF..." : "Download as GIF"}
            </button>{" "}
            <button
              onClick={handleDownloadIndividualImages}
              className="action-btn download"
            >
              Download Photos
            </button>
          </div>
        </div>
      )}{" "}
      <div className="navigation-controls">
        <button onClick={takeNewPhotos} className="action-btn primary">
          Take New Photos
        </button>
      </div>{" "}
      {/* Promotional Modal */}
      <PromoModal
        isOpen={showPromoModal}
        onClose={closePromoModal}
        onProceedAnyway={proceedWithDownload}
        onGetQuote={handleGetQuote}
        downloadCount={
          parseInt(localStorage.getItem("little-craft-download-count") || "0") +
          1
        }
      />
      {/* Quote Modal */}
      <QuoteModal
        isOpen={showQuoteModal}
        onClose={closeQuoteModal}
        onDownload={handleQuoteDownload}
        hasDownloaded={hasDownloaded}
        pendingDownloadType={pendingDownloadType}
      />
      <Footer />
    </div>
  );
}
