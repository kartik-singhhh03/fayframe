import {
  BRAND_NAME_MAX,
  LOGO_MAX_BYTES,
  NOTES_MAX,
  TAGLINE_MAX,
} from "@/lib/sponsors/pricing";

const BLOCKED_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
]);

export function validateBrandName(value: string) {
  const v = value.trim();
  if (!v) return "Brand name is required";
  if (v.length > BRAND_NAME_MAX) return `Brand name max ${BRAND_NAME_MAX} characters`;
  return null;
}

export function validateTagline(value: string) {
  const v = value.trim();
  if (!v) return "Tagline is required";
  if (v.length > TAGLINE_MAX) return `Tagline max ${TAGLINE_MAX} characters`;
  return null;
}

export function validateNotes(value: string | undefined) {
  if (!value) return null;
  if (value.length > NOTES_MAX) return `Notes max ${NOTES_MAX} characters`;
  return null;
}

export function validateEmail(value: string) {
  const v = value.trim();
  if (!v) return "Email is required";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return "Enter a valid email";
  return null;
}

/** HTTPS-only public destination; reject dangerous schemes and private hosts. */
export function validateDestinationUrl(raw: string): string | null {
  const value = raw.trim();
  if (!value) return "Destination URL is required";
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return "Enter a valid URL";
  }
  if (url.protocol !== "https:") return "Destination must use https://";
  const host = url.hostname.toLowerCase();
  if (BLOCKED_HOSTS.has(host)) return "Private or local destinations are not allowed";
  if (host.endsWith(".local") || host.endsWith(".internal")) {
    return "Private destinations are not allowed";
  }
  // Block common private IP ranges
  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.|100\.64\.)/.test(host)) {
    return "Private network destinations are not allowed";
  }
  if (url.username || url.password) return "Credentials in URLs are not allowed";
  return null;
}

export function isAllowedLogoMime(mime: string) {
  return (
    mime === "image/png" ||
    mime === "image/jpeg" ||
    mime === "image/webp" ||
    mime === "image/svg+xml"
  );
}

export function validateLogoFile(file: {
  type: string;
  size: number;
  name?: string;
}) {
  if (!isAllowedLogoMime(file.type)) {
    return "Logo must be PNG, JPG, WebP, or SVG";
  }
  if (file.size <= 0 || file.size > LOGO_MAX_BYTES) {
    return "Logo must be under 2 MB";
  }
  const ext = (file.name || "").split(".").pop()?.toLowerCase();
  const okExt = ["png", "jpg", "jpeg", "webp", "svg"];
  if (ext && !okExt.includes(ext)) return "Unsupported logo file extension";
  return null;
}

/**
 * Aggressive SVG sanitizer — strips scripts, handlers, foreignObject, and
 * external references. Prefer PNG/WebP when possible.
 */
export function sanitizeSvgMarkup(raw: string): string | null {
  if (!raw || raw.length > 500_000) return null;
  let svg = raw;
  // Drop whole dangerous elements
  svg = svg.replace(/<(script|foreignObject|iframe|object|embed)[\s\S]*?<\/\1>/gi, "");
  svg = svg.replace(/<(script|foreignObject|iframe|object|embed)[^>]*\/?>/gi, "");
  // Remove event handlers and javascript: URLs
  svg = svg.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  svg = svg.replace(/javascript:/gi, "");
  svg = svg.replace(/data:/gi, "");
  // Block external href/xlink
  svg = svg.replace(/\s(xlink:)?href\s*=\s*("https?:[^"]*"|'https?:[^']*')/gi, "");
  if (!/<svg[\s>]/i.test(svg)) return null;
  return svg;
}

export function sniffImageKind(bytes: Uint8Array): string | null {
  if (bytes.length >= 8) {
    // PNG
    if (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    ) {
      return "image/png";
    }
    // JPEG
    if (bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
    // WebP
    if (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45
    ) {
      return "image/webp";
    }
  }
  const head = new TextDecoder().decode(bytes.slice(0, 256)).trimStart();
  if (head.startsWith("<svg") || head.startsWith("<?xml")) return "image/svg+xml";
  return null;
}
