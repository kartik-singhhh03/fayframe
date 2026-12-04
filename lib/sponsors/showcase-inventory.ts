import type { HousePromotionPublic } from "@/lib/house-promotions/types";
import type { SponsorSlotPublic } from "@/lib/sponsors/types";

export type ShowcaseSlot = SponsorSlotPublic & {
  house?: HousePromotionPublic | null;
};

/**
 * Open inventory for advertisers:
 * - no active paid creative
 * - no house promotion filling the cell
 * - slot status exactly `available` (held/reserved/pending/active excluded)
 */
export function countAvailableShowcaseSlots(slots: ShowcaseSlot[]): number {
  return slots.filter(
    (slot) =>
      !slot.active && !slot.house && slot.status === "available"
  ).length;
}
