"use client";

import { useEffect, useRef, useState } from "react";

const HEARTBEAT_MS = 30_000;
const DEMO_MIN_MS = 2_000;
const DEMO_MAX_MS = 6_000;

type Mode = "demo_preview" | "live_count" | "loading";

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function nextDemoValue(prev: number | null): number {
  let next = randomInt(1, 100);
  if (prev != null) {
    let guard = 0;
    while (next === prev && guard < 8) {
      next = randomInt(1, 100);
      guard++;
    }
  }
  return next;
}

function prefersReducedMotion() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Homepage activity badge.
 * - demo_preview (default): animated random 1–100 “People Using” (not real analytics).
 * - live_count: real backend active visitor count (admin-toggled).
 */
export default function LiveActivity() {
  const [mode, setMode] = useState<Mode>("loading");
  const [value, setValue] = useState<number | null>(null);
  const [liveUnavailable, setLiveUnavailable] = useState(false);
  const [mounted, setMounted] = useState(false);
  const valueRef = useRef<number | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Heartbeat (identity via HttpOnly cookie set by server)
  useEffect(() => {
    if (!mounted) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const beat = async () => {
      if (cancelled) return;
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      try {
        await fetch("/api/presence/heartbeat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
          credentials: "same-origin",
          keepalive: true,
        });
      } catch {
        /* non-fatal */
      }
    };

    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(async () => {
        await beat();
        if (!cancelled) schedule();
      }, HEARTBEAT_MS);
    };

    const onVis = () => {
      if (document.visibilityState === "visible") {
        void beat();
        schedule();
      } else if (timer) {
        clearTimeout(timer);
      }
    };

    void beat();
    schedule();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [mounted]);

  // Resolve display mode + values
  useEffect(() => {
    if (!mounted) return;
    let cancelled = false;
    let demoTimer: ReturnType<typeof setTimeout> | null = null;
    let livePoll: ReturnType<typeof setInterval> | null = null;

    const clearDemo = () => {
      if (demoTimer) clearTimeout(demoTimer);
      demoTimer = null;
    };

    const runDemo = () => {
      setMode("demo_preview");
      setLiveUnavailable(false);
      const seed = nextDemoValue(null);
      valueRef.current = seed;
      setValue(seed);

      if (prefersReducedMotion()) return;

      const tick = () => {
        if (cancelled) return;
        if (document.visibilityState === "hidden") {
          demoTimer = setTimeout(tick, DEMO_MIN_MS);
          return;
        }
        const next = nextDemoValue(valueRef.current);
        valueRef.current = next;
        setValue(next);
        const delay = randomInt(DEMO_MIN_MS, DEMO_MAX_MS);
        demoTimer = setTimeout(tick, delay);
      };
      demoTimer = setTimeout(tick, randomInt(DEMO_MIN_MS, DEMO_MAX_MS));
    };

    const fetchLive = async () => {
      try {
        const res = await fetch("/api/presence/count", {
          cache: "no-store",
          credentials: "same-origin",
        });
        if (!res.ok) {
          if (!cancelled) {
            setMode("live_count");
            setLiveUnavailable(true);
            setValue(null);
          }
          return;
        }
        const data = (await res.json()) as {
          mode?: string;
          available?: boolean;
          count?: number | null;
        };
        if (cancelled) return;

        if (data.mode === "demo_preview" || data.count == null) {
          clearDemo();
          runDemo();
          return;
        }

        clearDemo();
        setMode("live_count");
        if (!data.available || typeof data.count !== "number") {
          setLiveUnavailable(true);
          setValue(null);
          return;
        }
        setLiveUnavailable(false);
        const n = Math.max(0, Math.floor(data.count));
        valueRef.current = n;
        setValue(n);
      } catch {
        if (!cancelled) {
          setMode("live_count");
          setLiveUnavailable(true);
          setValue(null);
        }
      }
    };

    // Initial: ask server which mode; demo until proven live.
    void (async () => {
      try {
        const res = await fetch("/api/presence/count", {
          cache: "no-store",
          credentials: "same-origin",
        });
        const data = (await res.json()) as {
          mode?: string;
          available?: boolean;
          count?: number | null;
        };
        if (cancelled) return;
        if (data.mode === "live_count") {
          setMode("live_count");
          if (data.available && typeof data.count === "number") {
            setLiveUnavailable(false);
            setValue(Math.max(0, Math.floor(data.count)));
          } else {
            setLiveUnavailable(true);
            setValue(null);
          }
          livePoll = setInterval(() => {
            if (document.visibilityState === "visible") void fetchLive();
          }, 30_000);
        } else {
          runDemo();
        }
      } catch {
        if (!cancelled) runDemo();
      }
    })();

    const onVis = () => {
      /* demo tick / live poll already gate on visibility */
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      cancelled = true;
      clearDemo();
      if (livePoll) clearInterval(livePoll);
      document.removeEventListener("visibilitychange", onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);

  const showNumber =
    mounted &&
    value != null &&
    value > 0 &&
    !(mode === "live_count" && liveUnavailable);

  const label =
    !mounted || mode === "loading"
      ? "People Using"
      : mode === "live_count"
        ? liveUnavailable
          ? "Activity unavailable"
          : "Active visitors"
        : "People Using";

  const aria =
    mode === "demo_preview" && showNumber
      ? `Activity preview: ${value} people using`
      : mode === "live_count" && showNumber
        ? `${value} active visitors`
        : label;

  return (
    <div
      className="ff-live-activity"
      role="status"
      aria-live="polite"
      aria-label={aria}
      data-mode={mode}
      data-preview={mode === "demo_preview" ? "true" : "false"}
    >
      <span className="ff-live-dot" aria-hidden="true" />
      <span className="ff-live-label">{label}</span>
      {showNumber ? (
        <>
          <span className="ff-live-sep" aria-hidden="true">
            ·
          </span>
          <span
            className="ff-live-count tabular-nums"
            key={value}
            style={{ minWidth: "2ch", display: "inline-block", textAlign: "center" }}
          >
            {value}
          </span>
        </>
      ) : null}
    </div>
  );
}
