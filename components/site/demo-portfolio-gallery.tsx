"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import Image from "next/image";
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useReducedMotion,
} from "framer-motion";
import { X } from "lucide-react";
import {
  DEMO_GALLERY_ITEMS,
  type DemoGalleryItem,
} from "@/lib/demos/gallery-manifest";
import { AnalyticsEvents } from "@/lib/analytics/events";
import { track } from "@/lib/analytics/track";

function protectArtwork(e: ReactMouseEvent | ReactKeyboardEvent) {
  e.preventDefault();
}

export default function DemoPortfolioGallery() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const cardRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);
  const viewedRef = useRef(false);

  const titleId = useId();
  const descId = useId();
  const reduceMotion = useReducedMotion();

  const [activeId, setActiveId] = useState<string | null>(null);
  const active = DEMO_GALLERY_ITEMS.find((item) => item.id === activeId) ?? null;

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || viewedRef.current) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          viewedRef.current = true;
          track(AnalyticsEvents.demo_gallery_view, {
            item_count: DEMO_GALLERY_ITEMS.length,
          });
          io.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  const openItem = useCallback((item: DemoGalleryItem) => {
    previouslyFocused.current =
      (document.activeElement as HTMLElement | null) ??
      cardRefs.current.get(item.id) ??
      null;
    setActiveId(item.id);
    track(AnalyticsEvents.demo_image_open, {
      composition_id: item.id,
      category: item.category,
    });
  }, []);

  const closeItem = useCallback(() => {
    const closingId = activeId;
    setActiveId(null);
    if (closingId) {
      track(AnalyticsEvents.demo_image_close, {
        composition_id: closingId,
      });
    }
    requestAnimationFrame(() => {
      const restore =
        (closingId ? cardRefs.current.get(closingId) : null) ??
        previouslyFocused.current;
      restore?.focus();
    });
  }, [activeId]);

  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeItem();
      }
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [active, closeItem]);

  const onDialogKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab" || !dialogRef.current) return;
    const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const transition = reduceMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 320, damping: 34, mass: 0.85 };

  return (
    <section
      ref={sectionRef}
      className="ff-pg-section"
      aria-labelledby="demo-portfolio-heading"
    >
      <header className="ff-pg-header">
        <p className="ff-kicker">Made with Fayframe</p>
        <h2 id="demo-portfolio-heading" className="ff-pg-title">
          Explore what&apos;s possible
        </h2>
        <p className="ff-pg-lead">
          From bold editorial typography to expressive lifestyle compositions,
          see what you can create with Fayframe.
        </p>
      </header>

      <LayoutGroup>
        <ul className="ff-pg-grid" role="list">
          {DEMO_GALLERY_ITEMS.map((item, index) => {
            const isActive = activeId === item.id;
            return (
              <li
                key={item.id}
                className="ff-pg-item"
                data-span={item.layoutSpan}
                style={{ aspectRatio: `${item.width} / ${item.height}` }}
              >
                <button
                  type="button"
                  className="ff-pg-card"
                  aria-label={`View composition: ${item.title}`}
                  aria-expanded={isActive}
                  aria-controls={isActive ? "demo-portfolio-dialog" : undefined}
                  ref={(el) => {
                    if (el) cardRefs.current.set(item.id, el);
                    else cardRefs.current.delete(item.id);
                  }}
                  onClick={() => openItem(item)}
                >
                  {isActive ? (
                    <div className="ff-pg-frame ff-pg-frame-placeholder" aria-hidden>
                      <Image
                        src={item.src}
                        alt=""
                        width={item.width}
                        height={item.height}
                        className="ff-pg-img"
                        sizes="(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 28vw"
                        draggable={false}
                      />
                    </div>
                  ) : (
                    <motion.div
                      layoutId={
                        reduceMotion ? undefined : `demo-frame-${item.id}`
                      }
                      className="ff-pg-frame"
                      transition={transition}
                    >
                      <Image
                        src={item.src}
                        alt={item.alt}
                        width={item.width}
                        height={item.height}
                        className="ff-pg-img"
                        sizes="(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 28vw"
                        priority={Boolean(item.priority) && index < 3}
                        loading={item.priority && index < 3 ? "eager" : "lazy"}
                        draggable={false}
                        onContextMenu={protectArtwork}
                        onDragStart={protectArtwork}
                      />
                    </motion.div>
                  )}
                  <span className="ff-pg-hint" aria-hidden>
                    View composition
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <AnimatePresence>
          {active ? (
            <motion.div
              key="demo-portfolio-backdrop"
              className="ff-pg-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={reduceMotion ? { duration: 0 } : { duration: 0.22 }}
              onClick={closeItem}
            >
              <div
                ref={dialogRef}
                id="demo-portfolio-dialog"
                className="ff-pg-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={descId}
                tabIndex={-1}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={onDialogKeyDown}
              >
                <button
                  ref={closeRef}
                  type="button"
                  className="ff-pg-close"
                  aria-label="Close composition"
                  onClick={closeItem}
                >
                  <X aria-hidden size={20} strokeWidth={2} />
                </button>

                <div className="ff-pg-dialog-grid">
                  <motion.div
                    layoutId={
                      reduceMotion ? undefined : `demo-frame-${active.id}`
                    }
                    className="ff-pg-dialog-media"
                    transition={transition}
                  >
                    <Image
                      src={active.src}
                      alt={active.alt}
                      width={active.width}
                      height={active.height}
                      className="ff-pg-dialog-img"
                      sizes="(max-width: 768px) 92vw, 56vw"
                      priority
                      draggable={false}
                      onContextMenu={protectArtwork}
                      onDragStart={protectArtwork}
                    />
                  </motion.div>

                  <motion.div
                    className="ff-pg-dialog-copy"
                    initial={
                      reduceMotion ? false : { opacity: 0, y: 16 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduceMotion ? undefined : { opacity: 0, y: 10 }}
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { delay: 0.12, duration: 0.28 }
                    }
                  >
                    <p className="ff-pg-category">{active.category}</p>
                    <h3 id={titleId} className="ff-pg-dialog-title">
                      {active.title}
                    </h3>
                    <p id={descId} className="ff-pg-dialog-desc">
                      {active.description}
                    </p>
                    <p className="ff-pg-dialog-type">{active.typographyNote}</p>
                  </motion.div>
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </LayoutGroup>
    </section>
  );
}
