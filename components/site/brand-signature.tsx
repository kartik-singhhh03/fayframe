"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const FIT_RATIO = 0.95;
const MAX_DESKTOP_PX = 280;
const MIN_PX = 28;

/**
 * Full-width cinematic brand wordmark above the footer.
 * Font size is measured to fit the complete "FAYFRAME" string —
 * never clipped with overflow:hidden.
 */
export default function BrandSignature() {
  const shellRef = useRef<HTMLElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const [fontSize, setFontSize] = useState<number | null>(null);

  const fit = useCallback(() => {
    const shell = shellRef.current;
    const measure = measureRef.current;
    const wordmark = shell?.querySelector(
      ".brand-signature__wordmark"
    ) as HTMLElement | null;
    if (!shell || !measure || !wordmark) return;

    const styles = getComputedStyle(shell);
    const wordStyles = getComputedStyle(wordmark);
    measure.style.letterSpacing = wordStyles.letterSpacing;
    measure.style.fontWeight = wordStyles.fontWeight;
    measure.style.fontFamily = wordStyles.fontFamily;

    const padX =
      (parseFloat(styles.paddingLeft) || 0) +
      (parseFloat(styles.paddingRight) || 0);
    const available = Math.max(0, shell.clientWidth - padX) * FIT_RATIO;
    if (available < 8) return;

    // Binary search font size so measured text width fits available width.
    let lo = MIN_PX;
    let hi = Math.min(MAX_DESKTOP_PX, available * 1.15);
    let best = lo;

    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      measure.style.fontSize = `${mid}px`;
      const width = measure.scrollWidth;
      if (width <= available) {
        best = mid;
        lo = mid;
      } else {
        hi = mid;
      }
    }

    setFontSize(Math.floor(best * 100) / 100);
  }, []);

  useEffect(() => {
    const shell = shellRef.current;
    if (!shell) return;

    fit();

    const ro = new ResizeObserver(() => {
      fit();
    });
    ro.observe(shell);

    const onOrient = () => fit();
    window.addEventListener("orientationchange", onOrient);
    window.addEventListener("resize", onOrient);

    let cancelled = false;
    const fontsReady =
      typeof document !== "undefined" && document.fonts?.ready
        ? document.fonts.ready
        : Promise.resolve();
    fontsReady.then(() => {
      if (!cancelled) fit();
    });

    return () => {
      cancelled = true;
      ro.disconnect();
      window.removeEventListener("orientationchange", onOrient);
      window.removeEventListener("resize", onOrient);
    };
  }, [fit]);

  return (
    <section
      ref={shellRef}
      className="brand-signature"
      aria-label="Fayframe brand signature"
    >
      <p className="brand-signature__eyebrow">Make every frame stand out.</p>
      <p
        className="brand-signature__wordmark"
        aria-hidden="true"
        style={fontSize != null ? { fontSize: `${fontSize}px` } : undefined}
        data-fitted={fontSize != null ? "true" : "false"}
      >
        FAYFRAME
      </p>
      {/* Off-screen measurer shares typography for accurate fit */}
      <span ref={measureRef} className="brand-signature__measure" aria-hidden>
        FAYFRAME
      </span>
      <p className="brand-signature__tagline">Create. Cut out. Make it yours.</p>
      <span className="sr-only">Fayframe</span>
    </section>
  );
}
