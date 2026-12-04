export type SponsorApplicationStatus =
  | "draft"
  | "held"
  | "checkout_pending"
  | "payment_pending"
  | "pending_review"
  | "changes_requested"
  | "approved_awaiting_payment"
  | "approved_payment_expired"
  | "active"
  | "rejected"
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

export type SponsorSubmissionChannel = "online" | "email";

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
 * Review-first: pending_review → approved_awaiting_payment → checkout → active.
 */
export const SPONSOR_STATUS_TRANSITIONS: Record<
  SponsorApplicationStatus,
  SponsorApplicationStatus[]
> = {
  draft: ["pending_review", "held", "cancelled"],
  held: [
    "checkout_pending",
    "cancelled",
    "draft",
    "slot_conflict_refund",
    "pending_review",
    "approved_awaiting_payment",
  ],
  checkout_pending: [
    "payment_pending",
    "pending_review",
    "cancelled",
    "held",
    "slot_conflict_refund",
    "active",
    "approved_awaiting_payment",
    "approved_payment_expired",
  ],
  payment_pending: [
    "pending_review",
    "payment_failed",
    "cancelled",
    "slot_conflict_refund",
    "active",
  ],
  pending_review: [
    "approved_awaiting_payment",
    "changes_requested",
    "rejected",
    "rejected_refund_pending",
    "slot_conflict_refund",
    "cancelled",
    "active",
  ],
  changes_requested: ["pending_review", "rejected", "cancelled"],
  approved_awaiting_payment: [
    "checkout_pending",
    "active",
    "approved_payment_expired",
    "cancelled",
    "slot_conflict_refund",
  ],
  approved_payment_expired: ["pending_review", "cancelled", "approved_awaiting_payment"],
  active: ["paused", "cancel_at_period_end", "expired", "payment_failed", "cancelled"],
  paused: ["active", "cancel_at_period_end", "expired", "cancelled"],
  cancel_at_period_end: ["expired", "active", "cancelled"],
  rejected: [],
  rejected_refund_pending: ["rejected_refunded", "cancelled"],
  rejected_refunded: [],
  expired: ["slot_conflict_refund", "pending_review"],
  payment_failed: [
    "pending_review",
    "cancelled",
    "payment_pending",
    "slot_conflict_refund",
    "approved_awaiting_payment",
    "checkout_pending",
  ],
  slot_conflict_refund: ["rejected_refunded", "cancelled"],
  cancelled: ["slot_conflict_refund", "pending_review"],
};

export function canTransitionSponsorStatus(
  from: SponsorApplicationStatus,
  to: SponsorApplicationStatus
) {
  if (from === to) return true;
  return SPONSOR_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}
