"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TOOLS = [
  {
    href: "/studio",
    label: "Text Behind Image",
    short: "Text Behind",
    match: (path: string) => path.startsWith("/studio") || path === "/text-behind-image",
  },
  {
    href: "/remove-background",
    label: "Remove Background",
    short: "Remove BG",
    match: (path: string) => path.startsWith("/remove-background"),
  },
] as const;

export default function ToolSwitcher({
  className,
  size = "default",
  /** Stretch to fill parent width (mobile segmented control). */
  fullWidth = false,
  /** Force short labels regardless of breakpoint. */
  shortLabels = false,
}: {
  className?: string;
  size?: "default" | "compact";
  fullWidth?: boolean;
  shortLabels?: boolean;
}) {
  const pathname = usePathname() || "/";

  return (
    <div
      role="navigation"
      aria-label="Fayframe tools"
      className={cn(
        "inline-flex max-w-full items-stretch rounded-full border border-border bg-surface p-1",
        fullWidth && "w-full",
        className
      )}
    >
      {TOOLS.map((tool) => {
        const active = tool.match(pathname);
        return (
          <Link
            key={tool.href}
            href={tool.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "min-h-11 touch-manipulation whitespace-nowrap rounded-full px-3 text-center text-sm font-medium transition-colors sm:px-4",
              size === "compact" && "min-h-10 px-2.5 text-xs sm:px-3 sm:text-sm",
              "flex items-center justify-center",
              fullWidth && "min-w-0 flex-1",
              active
                ? "bg-forest text-primary-foreground shadow-sm"
                : "text-sage-dark hover:bg-surface-sage hover:text-forest"
            )}
          >
            {shortLabels ? (
              <span className="truncate">{tool.short}</span>
            ) : (
              <>
                <span className="hidden truncate sm:inline">{tool.label}</span>
                <span className="truncate sm:hidden">{tool.short}</span>
              </>
            )}
          </Link>
        );
      })}
    </div>
  );
}
