import { LOGO_MAX_BYTES } from "@/lib/sponsors/pricing";
import {
  sniffImageKind,
  validateDestinationUrl,
} from "@/lib/sponsors/validation";
import type { HousePromotionStatus } from "@/lib/house-promotions/types";

const BRAND_MAX = 64;
const TAGLINE_MAX = 80;
const DESC_MAX = 280;
const NOTES_MAX = 2000;
const ALT_MAX = 120;

export function validateHouseBrandName(value: string) {
  const v = value.trim();
  if (!v) return "Brand name is required";
  if (v.length > BRAND_MAX) return `Brand name max ${BRAND_MAX} characters`;
  return null;
}

export function validateHouseTagline(value: string) {
  const v = value.trim();
  if (!v) return "Tagline is required";
  if (v.length > TAGLINE_MAX) return `Tagline max ${TAGLINE_MAX} characters`;
  return null;
}

export function validateHouseDescription(value: string | undefined | null) {
  if (!value) return null;
  if (value.length > DESC_MAX) return `Description max ${DESC_MAX} characters`;
  return null;
}

export function validateHouseNotes(value: string | undefined | null) {
  if (!value) return null;
  if (value.length > NOTES_MAX) return `Notes max ${NOTES_MAX} characters`;
  return null;
}

export function validateHouseAlt(value: string | undefined | null) {
  if (!value) return null;
  if (value.length > ALT_MAX) return `Alt text max ${ALT_MAX} characters`;
  return null;
}

export function validateHouseUrl(raw: string) {
  return validateDestinationUrl(raw);
}

export function validateHouseStatus(value: string): value is HousePromotionStatus {
  return ["draft", "scheduled", "active", "paused", "archived"].includes(value);
}

export function validateHouseSlot(value: unknown): number | null | string {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 12) {
    return "Preferred slot must be 1–12 or empty";
  }
  return n;
}

export function validateHouseSchedule(
  startsAt: string | null | undefined,
  endsAt: string | null | undefined
) {
  if (!startsAt && !endsAt) return null;
  const start = startsAt ? Date.parse(startsAt) : null;
  const end = endsAt ? Date.parse(endsAt) : null;
  if (startsAt && !Number.isFinite(start)) return "Invalid start date";
  if (endsAt && !Number.isFinite(end)) return "Invalid end date";
  if (start != null && end != null && start >= end) {
    return "Start must be before end";
  }
  return null;
}

/** House logos: PNG / JPEG / WebP only (no SVG). */
export function validateHouseLogoFile(file: {
  type: string;
  size: number;
  name?: string;
}) {
  const allowed = ["image/png", "image/jpeg", "image/webp"];
  if (!allowed.includes(file.type)) {
    return "Logo must be PNG, JPG, or WebP";
  }
  if (file.size <= 0 || file.size > LOGO_MAX_BYTES) {
    return "Logo must be under 2 MB";
  }
  const ext = (file.name || "").split(".").pop()?.toLowerCase();
  if (ext && !["png", "jpg", "jpeg", "webp"].includes(ext)) {
    return "Unsupported logo file extension";
  }
  return null;
}

export function validateHouseLogoBytes(bytes: Uint8Array) {
  const kind = sniffImageKind(bytes);
  if (!kind || kind === "image/svg+xml") {
    return "Logo content must be a real PNG, JPEG, or WebP image";
  }
  return null;
}

export { LOGO_MAX_BYTES };
