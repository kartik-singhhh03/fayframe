"use client";

import { useEffect, useRef, useState } from "react";

const STORAGE_KEY = "ff.presence.browserId";
const HEARTBEAT_MS = 45_000;
const POLL_MS = 30_000;
const HIDDEN_HEARTBEAT_MS = 180_000;

type PresenceState =
  | { status: "loading" }
  | { status: "unavailable" }
  | { status: "ready"; count: number }
  | { status: "demo"; count: number };

function createBrowserId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function getBrowserSessionId(): string {
  try {
    const existing = localStorage.getItem(STORAGE_KEY);
    if (
      existing &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        existing
      )
    ) {
      return existing;
    }
    const next = createBrowserId();
    localStorage.setItem(STORAGE_KEY, next);
    return next;
  } catch {
    return createBrowserId();
  }
}

function useDemoPresence(): boolean {
  return (
    process.env.NODE_ENV === "development" &&
    process.env.NEXT_PUBLIC_PRESENCE_DEMO === "1"
  );
}

export default function LiveActivity() {
  const demo = useDemoPresence();
  const [state, setState] = useState<PresenceState>({ status: "loading" });
  const [displayCount, setDisplayCount] = useState<number | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const visibleRef = useRef(true);

  useEffect(() => {
    if (demo) {
      setState({ status: "demo", count: 12 });
      setDisplayCount(12);
      return;
    }

    sessionIdRef.current = getBrowserSessionId();
    let cancelled = false;
    let heartbeatTimer: ReturnType<typeof setTimeout> | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;

    const sendHeartbeat = async () => {
      if (!sessionIdRef.current || cancelled) return;
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      try {
        await fetch("/api/presence/heartbeat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId: sessionIdRef.current }),
          keepalive: true,
        });
      } catch {
        // Network blips are fine — sessions expire server-side.
      }
    };

    const scheduleHeartbeat = () => {
      if (heartbeatTimer) clearTimeout(heartbeatTimer);
      const delay =
        typeof document !== "undefined" && document.visibilityState === "hidden"
          ? HIDDEN_HEARTBEAT_MS
          : HEARTBEAT_MS;
      heartbeatTimer = setTimeout(async () => {
        await sendHeartbeat();
        if (!cancelled) scheduleHeartbeat();
      }, delay);
    };

    const fetchCount = async () => {
      try {
        const res = await fetch("/api/presence/count", { cache: "no-store" });
        if (!res.ok) {
          if (!cancelled) setState({ status: "unavailable" });
          return;
        }
        const data = (await res.json()) as {
          available?: boolean;
          count?: number;
        };
        if (cancelled) return;
        if (!data.available || typeof data.count !== "number") {
          setState({ status: "unavailable" });
          return;
        }
        const next = Math.max(0, Math.floor(data.count));
        setState({ status: "ready", count: next });
        setDisplayCount((prev) => (prev === next ? prev : next));
      } catch {
        if (!cancelled) setState({ status: "unavailable" });
      }
    };

    const onVisibility = () => {
      visibleRef.current = document.visibilityState === "visible";
      if (document.visibilityState === "visible") {
        void sendHeartbeat().then(fetchCount);
        scheduleHeartbeat();
      } else if (heartbeatTimer) {
        clearTimeout(heartbeatTimer);
        scheduleHeartbeat();
      }
    };

    void sendHeartbeat().then(fetchCount);
    scheduleHeartbeat();
    pollTimer = setInterval(() => {
      if (document.visibilityState === "visible") void fetchCount();
    }, POLL_MS);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      if (heartbeatTimer) clearTimeout(heartbeatTimer);
      if (pollTimer) clearInterval(pollTimer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [demo]);

  const showNumber =
    (state.status === "ready" || state.status === "demo") &&
    displayCount !== null &&
    displayCount > 0;

  const label =
    state.status === "demo"
      ? "Demo activity"
      : showNumber
        ? "online on Fayframe"
        : "Ready for creators";

  return (
    <div
      className="ff-live-activity"
      role="status"
      aria-live="polite"
      data-state={state.status}
    >
      <span className="ff-live-dot" aria-hidden="true" />
      {showNumber ? (
        <span className="ff-live-count" key={displayCount}>
          {displayCount}
        </span>
      ) : null}
      <span className="ff-live-label">{label}</span>
    </div>
  );
}
