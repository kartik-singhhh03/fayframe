type BrandLogoProps = {
  /** light forces ivory strokes; dark forces forest; auto uses currentColor */
  variant?: "dark" | "light" | "auto";
  className?: string;
  showWordmark?: boolean;
  size?: "sm" | "md" | "lg";
};

const MARK = {
  sm: 14,
  md: 16,
  lg: 20,
} as const;

/**
 * Inline Fayframe mark + wordmark.
 * Uses currentColor so header scroll / theme styles keep working.
 */
export default function BrandLogo({
  variant = "auto",
  className = "",
  showWordmark = true,
  size = "md",
}: BrandLogoProps) {
  const mark = MARK[size];
  const stroke =
    variant === "light" ? "#FAF9F5" : variant === "dark" ? "#0C3410" : "currentColor";
  const shadow = "#BDA77D";
  const textFill = stroke;

  return (
    <span
      className={`inline-flex items-center gap-2 ${className}`.trim()}
      aria-label="Fayframe"
    >
      <svg
        width={mark}
        height={mark}
        viewBox="0 0 32 32"
        aria-hidden
        className="shrink-0"
      >
        <rect
          x="7"
          y="7"
          width="14"
          height="14"
          fill="none"
          stroke={shadow}
          strokeWidth="2.5"
          transform="translate(3.5 3.5)"
        />
        <rect
          x="7"
          y="7"
          width="14"
          height="14"
          fill="none"
          stroke={stroke}
          strokeWidth="2.5"
        />
      </svg>
      {showWordmark ? (
        <span
          className="font-semibold tracking-tight"
          style={{
            fontFamily: "var(--font-ff-display), Georgia, serif",
            color: variant === "auto" ? undefined : textFill,
          }}
        >
          Fayframe
        </span>
      ) : (
        <span className="sr-only">Fayframe</span>
      )}
    </span>
  );
}

/** Decorative mark only (matches historic .ff-brand-mark geometry). */
export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      width="14"
      height="14"
      viewBox="0 0 32 32"
      aria-hidden
    >
      <rect
        x="7"
        y="7"
        width="14"
        height="14"
        fill="none"
        stroke="#BDA77D"
        strokeWidth="2.5"
        transform="translate(3.5 3.5)"
      />
      <rect
        x="7"
        y="7"
        width="14"
        height="14"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
      />
    </svg>
  );
}
