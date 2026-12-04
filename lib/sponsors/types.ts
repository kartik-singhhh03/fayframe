export type SponsorApplicationStatus =
  | "draft"
  | "held"
  | "checkout_pending"
  | "payment_pending"
  | "pending_review"
  | "active"
  | "rejected_refund_pending"
  | "rejected_refunded"
  | "paused"
  | "cancel_at_period_end"
  | "expired"
  | "payment_failed"
  | "slot_conflict_refund"
  | "cancelled";

export type SponsorSlotStatus =
  | "available"
  | "held"
  | "pending_review"
  | "active"
  | "paused"
  | "unavailable";

export type SponsorPlacement = "homepage" | "studio" | "remove_background";

export interface SponsorCreative {
  id: string;
  slotNumber: number;
  brandName: string;
  tagline: string;
  logoUrl: string;
  destinationUrl: string;
}

export interface SponsorSlotPublic {
  slotNumber: number;
  status: SponsorSlotStatus;
  heldUntil: string | null;
  /** Price hint for UI — actual charge is Dodo checkout */
  priceLabel: string;
  active?: SponsorCreative | null;
}

/**
 * Valid application_status transitions (server-enforced).
 * Invalid transitions must be rejected.
 */
export const SPONSOR_STATUS_TRANSITIONS: Record<
  SponsorApplicationStatus,
  SponsorApplicationStatus[]
> = {
  draft: ["held", "cancelled"],
  held: ["checkout_pending", "cancelled", "draft", "slot_conflict_refund", "pending_review"],
  checkout_pending: [
    "payment_pending",
    "pending_review",
    "cancelled",
    "held",
    "slot_conflict_refund",
  ],
  payment_pending: ["pending_review", "payment_failed", "cancelled", "slot_conflict_refund"],
  pending_review: [
    "active",
    "rejected_refund_pending",
    "slot_conflict_refund",
    "cancelled",
  ],
  active: ["paused", "cancel_at_period_end", "expired", "payment_failed", "cancelled"],
  paused: ["active", "cancel_at_period_end", "expired", "cancelled"],
  cancel_at_period_end: ["expired", "active", "cancelled"],
  rejected_refund_pending: ["rejected_refunded", "cancelled"],
  rejected_refunded: [],
  expired: ["slot_conflict_refund", "pending_review"],
  payment_failed: ["pending_review", "cancelled", "payment_pending", "slot_conflict_refund"],
  slot_conflict_refund: ["rejected_refunded", "cancelled"],
  // Late Dodo settlement after hold release may reclaim inventory or refund
  cancelled: ["slot_conflict_refund", "pending_review"],
};

export function canTransitionSponsorStatus(
  from: SponsorApplicationStatus,
  to: SponsorApplicationStatus
) {
  if (from === to) return true;
  return SPONSOR_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}
