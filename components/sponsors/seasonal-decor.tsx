"use client";

import type { SeasonalThemeId } from "@/lib/sponsors/seasonal-theme";

/**
 * Lightweight CSS-driven seasonal accents. No JS animation loops.
 * Particles are few static spans animated via CSS only.
 */
export default function SeasonalDecor({
  theme,
}: {
  theme: SeasonalThemeId;
}) {
  if (!theme || theme === "none") return null;

  const flakes =
    theme === "christmas"
      ? 8
      : theme === "spring"
        ? 6
        : theme === "valentine"
          ? 5
          : theme === "new_year" || theme === "diwali" || theme === "summer"
            ? 7
            : theme === "halloween" || theme === "autumn" || theme === "eid"
              ? 5
              : 0;

  return (
    <div
      className={`ff-seasonal ff-seasonal--${theme}`}
      aria-hidden="true"
      data-seasonal-theme={theme}
    >
      <span className="ff-seasonal__wash" />
      <span className="ff-seasonal__sweep" />
      {Array.from({ length: flakes }).map((_, i) => (
        <span
          key={i}
          className="ff-seasonal__particle"
          style={{
            ["--ff-p-left" as string]: `${8 + ((i * 17) % 84)}%`,
            ["--ff-p-delay" as string]: `${(i * 0.7) % 5}s`,
            ["--ff-p-dur" as string]: `${9 + (i % 5)}s`,
            ["--ff-p-size" as string]: `${0.35 + (i % 3) * 0.15}rem`,
          }}
        />
      ))}
    </div>
  );
}
