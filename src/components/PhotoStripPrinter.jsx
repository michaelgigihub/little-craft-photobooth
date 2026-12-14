import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Flip } from "gsap/all";
import { RotateCcw } from "lucide-react";
import "../assets/css/photo-strip-printer.css";

gsap.registerPlugin(useGSAP, Flip);

/**
 * Renders a photo booth dispenser slot and animates the photo strip
 * emerging from inside the slot using GSAP.
 */
export default function PhotoStripPrinter({
  canvasRef,
  layout,
  stripGenerated,
  onPrintStatusChange,
}) {
  const printerScopeRef = useRef(null);
  const stripWrapperRef = useRef(null);
  const printTimelineRef = useRef(null);
  const flipTweenRef = useRef(null);
  const hasPlayedInitialPrintRef = useRef(false);
  const [printStatus, setPrintStatus] = useState("idle"); // 'idle' | 'printing' | 'ready'

  const computeFitWidth = useCallback(() => {
    const dispenser = printerScopeRef.current;
    const canvas = canvasRef.current;
    if (!dispenser) return null;

    const wasFit = dispenser.classList.contains("viewport-fit");
    if (wasFit) {
      dispenser.classList.remove("viewport-fit");
    }
    const fullRect = dispenser.getBoundingClientRect();
    if (wasFit) {
      dispenser.classList.add("viewport-fit");
    }

    const topOffset = Math.max(fullRect.top, 16);
    const availableHeight = Math.max(280, window.innerHeight - topOffset - 24);
    const isSmallScreen = window.innerWidth <= 576;
    const chromeHeight = isSmallScreen ? 112 : 128;
    const horizontalPadding = isSmallScreen ? 38 : 54;

    const targetCanvasHeight = Math.max(150, availableHeight - chromeHeight);
    const aspectRatio =
      canvas && canvas.width && canvas.height
        ? canvas.width / canvas.height
        : layout === "d"
          ? 2 / 3
          : 1 / 3;

    const targetCanvasWidth = targetCanvasHeight * aspectRatio;
    const idealFitWidth = Math.round(targetCanvasWidth + horizontalPadding);

    return Math.max(150, Math.min(fullRect.width, idealFitWidth));
  }, [canvasRef, layout]);

  const applyViewportFit = useCallback(() => {
    const dispenser = printerScopeRef.current;
    if (!dispenser) return;
    const fitWidth = computeFitWidth();
    if (fitWidth) {
      dispenser.style.setProperty("--printer-fit-width", `${fitWidth}px`);
      dispenser.classList.add("viewport-fit");
    }
  }, [computeFitWidth]);

  const clearViewportFit = useCallback(() => {
    const dispenser = printerScopeRef.current;
    if (!dispenser) return;
    dispenser.classList.remove("viewport-fit");
    dispenser.style.removeProperty("--printer-fit-width");
  }, []);

  useEffect(() => {
    onPrintStatusChange?.(printStatus);
  }, [printStatus, onPrintStatusChange]);

  // Keep viewport-fit width synced if window resizes while actively printing
  useEffect(() => {
    if (printStatus !== "printing") return;
    const handleResize = () => {
      if (printerScopeRef.current?.classList.contains("viewport-fit")) {
        applyViewportFit();
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [printStatus, applyViewportFit]);

  const { contextSafe } = useGSAP(
    () => {
      if (!stripWrapperRef.current || hasPlayedInitialPrintRef.current) return;

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        gsap.set(stripWrapperRef.current, { yPercent: 0, y: 0, rotation: 0 });
        gsap.set(".catcher-contact-shadow", { opacity: 1 });
      } else {
        gsap.set(stripWrapperRef.current, { yPercent: -102, y: 0, rotation: 0 });
        gsap.set(".catcher-contact-shadow", { opacity: 0 });
      }
    },
    { scope: printerScopeRef }
  );

  const startFeedTimeline = contextSafe(() => {
    if (!stripWrapperRef.current) return;

    if (printTimelineRef.current) {
      printTimelineRef.current.kill();
    }

    const tl = gsap.timeline({
      onComplete: () => {
        const dispenser = printerScopeRef.current;
        if (dispenser && dispenser.classList.contains("viewport-fit")) {
          const state = Flip.getState(dispenser);
          clearViewportFit();
          flipTweenRef.current = Flip.from(state, {
            duration: 0.75,
            ease: "power3.inOut",
            onComplete: () => {
              setPrintStatus("ready");
            },
          });
        } else {
          setPrintStatus("ready");
        }
      },
    });

    printTimelineRef.current = tl;

    tl.set(stripWrapperRef.current, {
      yPercent: -102,
      y: 0,
      rotation: 0,
      transformOrigin: "top center",
    })
      .set(".catcher-contact-shadow", { opacity: 0 })
      // Beat 1: Rollers engage & strip peeks out
      .to(".printer-machine-frame", {
        y: 0.8,
        duration: 0.06,
        repeat: 3,
        yoyo: true,
        ease: "none",
      })
      .to(
        stripWrapperRef.current,
        {
          yPercent: -88,
          duration: 0.3,
          ease: "power2.out",
        },
        "<"
      )
      // Beat 2: Mechanical thermal feed passes
      .to(stripWrapperRef.current, {
        yPercent: -60,
        rotation: 0.35,
        duration: 0.52,
        ease: "power1.inOut",
      })
      .to(
        ".printer-machine-frame",
        {
          y: 0.6,
          duration: 0.05,
          repeat: 3,
          yoyo: true,
          ease: "none",
        },
        "<0.1"
      )
      .to(stripWrapperRef.current, {
        yPercent: -30,
        rotation: -0.25,
        duration: 0.56,
        ease: "power1.inOut",
      })
      .to(
        ".printer-machine-frame",
        {
          y: 0.6,
          duration: 0.05,
          repeat: 3,
          yoyo: true,
          ease: "none",
        },
        "<0.1"
      )
      .to(stripWrapperRef.current, {
        yPercent: -4,
        rotation: 0.15,
        duration: 0.48,
        ease: "power1.inOut",
      })
      // Beat 3: Cut & cushioned landing onto catcher platform
      .to(stripWrapperRef.current, {
        yPercent: 0,
        y: 3,
        rotation: 0,
        duration: 0.18,
        ease: "power2.in",
      })
      .to(
        ".catcher-contact-shadow",
        {
          opacity: 1,
          duration: 0.2,
          ease: "power2.out",
        },
        "<0.05"
      )
      .to(stripWrapperRef.current, {
        y: 0,
        duration: 0.26,
        ease: "back.out(2)",
      })
      // Brief pause so the landed strip is clearly visible before expanding to full size
      .to({}, { duration: 0.4 });
  });

  const playPrintAnimation = contextSafe((isReplay = false) => {
    if (!stripWrapperRef.current || !printerScopeRef.current) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      clearViewportFit();
      gsap.set(stripWrapperRef.current, { yPercent: 0, y: 0, rotation: 0 });
      gsap.set(".catcher-contact-shadow", { opacity: 1 });
      setPrintStatus("ready");
      return;
    }

    if (printTimelineRef.current) {
      printTimelineRef.current.kill();
    }
    if (flipTweenRef.current) {
      flipTweenRef.current.kill();
    }

    setPrintStatus("printing");

    const dispenser = printerScopeRef.current;

    if (isReplay) {
      const rect = dispenser.getBoundingClientRect();
      if (rect.top < 12 || rect.top > window.innerHeight * 0.6) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }

      const state = Flip.getState(dispenser);
      applyViewportFit();

      gsap.to(stripWrapperRef.current, {
        yPercent: -102,
        duration: 0.28,
        ease: "power2.in",
      });

      flipTweenRef.current = Flip.from(state, {
        duration: 0.45,
        ease: "power2.inOut",
        onComplete: () => {
          startFeedTimeline();
        },
      });
    } else {
      applyViewportFit();
      startFeedTimeline();
    }
  });

  // Trigger initial print animation once when strip first finishes generating
  useEffect(() => {
    if (stripGenerated && !hasPlayedInitialPrintRef.current) {
      hasPlayedInitialPrintRef.current = true;
      playPrintAnimation(false);
    }
  }, [stripGenerated, playPrintAnimation]);

  return (
    <div
      ref={printerScopeRef}
      className={`printer-dispenser ${layout === "d" ? "layout-d" : ""}`}
    >
      <div className="printer-machine-frame">
        <div className="printer-slot-unit">
          <div className="printer-slot-header">
            <div className="printer-status">
              <span
                className={`printer-led ${printStatus}`}
                aria-hidden="true"
              />
              <span className="printer-status-text">
                {printStatus === "printing"
                  ? "PRINTING..."
                  : printStatus === "ready"
                    ? "PHOTO READY"
                    : "PREPARING..."}
              </span>
            </div>
            <button
              type="button"
              className="replay-print-btn"
              onClick={() => playPrintAnimation(true)}
              disabled={!stripGenerated || printStatus === "printing"}
              title="Replay print animation"
              aria-label="Replay print animation"
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>Replay</span>
            </button>
          </div>
          <div className="printer-roller-top-housing" aria-hidden="true">
            <div className="printer-roller printer-roller-top">
              <span className="roller-sleeve" />
              <span className="roller-axle" />
              <span className="roller-sleeve" />
            </div>
          </div>
        </div>

        <div className="strip-eject-viewport">
          <div className="printer-roller-cavity-back" aria-hidden="true">
            <div className="printer-roller printer-roller-bottom">
              <span className="roller-sleeve" />
              <span className="roller-axle" />
              <span className="roller-sleeve" />
            </div>
          </div>
          <div className="strip-slot-cast-shadow" aria-hidden="true" />
          <div ref={stripWrapperRef} className="strip-paper-wrapper">
            <canvas
              ref={canvasRef}
              className={`photo-strip-canvas ${layout === "d" ? "layout-d" : ""}`}
            />
          </div>
        </div>

        <div className="printer-catcher-tray" aria-hidden="true">
          <div className="catcher-tray-backwall" />
          <div className="catcher-tray-shelf">
            <div className="catcher-contact-shadow" />
          </div>
          <div className="catcher-tray-lip" />
        </div>
      </div>
    </div>
  );
}

