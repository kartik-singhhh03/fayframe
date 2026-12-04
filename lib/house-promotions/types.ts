export type HousePromotionStatus =
  | "draft"
  | "scheduled"
  | "active"
  | "paused"
  | "archived";

export type HousePromotionRow = {
  id: string;
  brand_name: string;
  tagline: string;
  destination_url: string;
  logo_path: string;
  logo_public_url: string;
  logo_alt: string | null;
  description: string | null;
  status: HousePromotionStatus;
  preferred_slot_number: number | null;
  sort_order: number;
  starts_at: string | null;
  ends_at: string | null;
  internal_notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
};

export type HousePromotionPublic = {
  id: string;
  brandName: string;
  tagline: string;
  destinationUrl: string;
  logoUrl: string;
  logoAlt: string | null;
  preferredSlotNumber: number | null;
  sortOrder: number;
  source: "house";
};

export type ActivityDisplayMode = "demo_preview" | "live_count";
