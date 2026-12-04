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
}: {
  className?: string;
  size?: "default" | "compact";
}) {
  const pathname = usePathname() || "/";

  return (
    <div
      role="navigation"
      aria-label="Fayframe tools"
      className={cn(
        "inline-flex max-w-full items-stretch rounded-full border border-border bg-surface p-1",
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
              size === "compact" && "min-h-10 px-2.5 text-xs sm:text-sm",
              "flex items-center justify-center",
              active
                ? "bg-forest text-primary-foreground shadow-sm"
                : "text-sage-dark hover:bg-surface-sage hover:text-forest"
            )}
          >
            <span className="hidden sm:inline">{tool.label}</span>
            <span className="sm:hidden">{tool.short}</span>
          </Link>
        );
      })}
    </div>
  );
}
