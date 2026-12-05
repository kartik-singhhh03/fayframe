"use client";

import * as React from "react";
import axios from "axios";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "./ui/button";
import { Profile } from "@/types";
import { useToast } from "@/hooks/use-toast";
import { Check } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useProCheckoutAvailable } from "@/hooks/useProCheckoutAvailable";
import {
  CUSTOMER_CHECKOUT_UNAVAILABLE,
  resolveCheckoutClientError,
} from "@/lib/billing/checkout-readiness";
import { track } from "@/lib/analytics/track";
import {
  AnalyticsEvents,
  checkoutBlockReason,
} from "@/lib/analytics/events";

interface PayDialogProps {
  userDetails: Profile;
  userEmail: string;
  isOpen: boolean;
  onClose: () => void;
}

const PayDialog: React.FC<PayDialogProps> = ({
  userDetails,
  userEmail,
  isOpen,
  onClose,
}) => {
  const { toast } = useToast();
  const { available, loading: availabilityLoading } = useProCheckoutAvailable();
  const [loading, setLoading] = React.useState(false);
  const [isConfirmDialogOpen, setIsConfirmDialogOpen] = React.useState(false);
  const [isAnnual, setIsAnnual] = React.useState(true);

  React.useEffect(() => {
    if (!isOpen) return;
    track(AnalyticsEvents.view_item, {
      item_category: "pro_plan",
      billing_interval: isAnnual ? "year" : "month",
    });
  }, [isOpen, isAnnual]);

  const handleDirectToPaymentLink = async () => {
    const plan = isAnnual ? "yearly" : "monthly";
    const planKey = isAnnual ? "pro_yearly" : "pro_monthly";

    track(AnalyticsEvents.plan_selected, {
      plan,
      plan_key: planKey,
      billing_currency: "USD",
    });

    if (!available) {
      track(AnalyticsEvents.checkout_blocked, {
        plan,
        block_reason: checkoutBlockReason("unavailable"),
        checkout_result: "blocked",
      });
      toast({
        title: "Checkout unavailable",
        description: CUSTOMER_CHECKOUT_UNAVAILABLE,
        variant: "destructive",
      });
      return;
    }

    if (!userDetails?.id || userDetails.id === "guest") {
      track(AnalyticsEvents.checkout_blocked, {
        plan,
        block_reason: checkoutBlockReason("sign_in"),
        checkout_result: "blocked",
      });
      track(AnalyticsEvents.auth_prompt_shown, {
        tool_name: "pricing",
        placement: "pay_dialog",
      });
      window.location.assign(
        `/account?next=${encodeURIComponent("/studio")}`
      );
      return;
    }

    setLoading(true);
    track(AnalyticsEvents.begin_checkout, {
      item_category: "pro_plan",
      plan_key: planKey,
      plan,
      billing_interval: isAnnual ? "year" : "month",
      billing_currency: "USD",
      currency: "USD",
      value: isAnnual ? 24.99 : 2.99,
      checkout_result: "initiated",
    });

    try {
      const response = await axios.post("/api/billing/checkout", { planKey });

      if (response.data.checkout_url) {
        window.location.href = response.data.checkout_url;
        return;
      }
      throw new Error(response.data.error || "Missing checkout URL");
    } catch (error) {
      const resolved = resolveCheckoutClientError(error);
      track(AnalyticsEvents.checkout_blocked, {
        plan,
        block_reason: checkoutBlockReason(resolved.code || resolved.message),
        checkout_result: "blocked",
      });
      if (resolved.code === "authentication_required") {
        toast({
          title: "Sign in required",
          description: resolved.message,
        });
        window.location.assign(
          `/account?next=${encodeURIComponent("/studio")}`
        );
        return;
      }
      toast({
        title: "Checkout unavailable",
        description: resolved.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCancelSubscription = async () => {
    setLoading(true);
    try {
      const portal = await fetch("/api/billing/portal");
      const data = await portal.json();
      if (!portal.ok || !data.portal_url) {
        throw new Error(data.error || "Open billing portal failed");
      }
      window.location.href = data.portal_url;
    } catch {
      toast({
        title: "Billing portal unavailable",
        description:
          "Could not open the customer portal. Try again from your account page.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
      setIsConfirmDialogOpen(false);
    }
  };

  const upgradeDisabled =
    userDetails.paid || loading || availabilityLoading || !available;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Choose your plan</DialogTitle>
          <DialogDescription>
            Simple, transparent pricing. Cancel anytime.
          </DialogDescription>
        </DialogHeader>

        {!availabilityLoading && !available && (
          <p
            className="rounded-xl border border-border bg-surface-sage/60 px-3 py-2 text-sm text-forest"
            role="status"
            data-testid="pay-dialog-checkout-unavailable"
          >
            {CUSTOMER_CHECKOUT_UNAVAILABLE}
          </p>
        )}

        <div className="mb-6 mt-4 flex items-center justify-center">
          <Label
            htmlFor="payment-schedule"
            className={`me-3 ${!isAnnual ? "font-bold" : ""}`}
          >
            Monthly
          </Label>
          <Switch
            id="payment-schedule"
            checked={isAnnual}
            onCheckedChange={setIsAnnual}
          />
          <Label
            htmlFor="payment-schedule"
            className={`relative ms-3 ${isAnnual ? "font-bold" : ""}`}
          >
            Annual
            <span className="absolute -top-10 start-auto -end-28">
              <span className="flex items-center">
                <Badge className="mt-3 uppercase">Save 20%</Badge>
              </span>
            </span>
          </Label>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Card className="flex flex-col justify-between">
            <div>
              <CardHeader className="pb-2 text-center">
                <CardTitle className="mb-2">Free</CardTitle>
                <span className="text-6xl font-bold">$0</span>
              </CardHeader>
              <CardDescription className="text-center text-base text-muted-foreground">
                Forever free
              </CardDescription>
              <CardContent>
                <ul className="mt-7 space-y-2.5 text-sm">
                  <li className="flex space-x-2">
                    <Check className="mt-0.5 h-4 w-4 flex-shrink-0" />
                    <span className="text-muted-foreground">
                      2 free generations / account
                    </span>
                  </li>
                  <li className="flex space-x-2">
                    <Check className="mt-0.5 h-4 w-4 flex-shrink-0" />
                    <span className="text-muted-foreground">
                      Basic text editing features
                    </span>
                  </li>
                  <li className="flex space-x-2">
                    <Check className="mt-0.5 h-4 w-4 flex-shrink-0" />
                    <span className="text-muted-foreground">
                      Access to 6 free fonts
                    </span>
                  </li>
                </ul>
              </CardContent>
            </div>
            <CardFooter>
              <Button
                className="w-full"
                variant={userDetails.paid ? "destructive" : "outline"}
                disabled={!userDetails.paid}
                onClick={() =>
                  userDetails.paid && setIsConfirmDialogOpen(true)
                }
              >
                {userDetails.paid ? "Downgrade" : "Current Plan"}
              </Button>
            </CardFooter>
          </Card>

          <Card className="flex flex-col justify-between border-primary">
            <div>
              <CardHeader className="pb-2 text-center">
                <CardTitle className="mb-2">Pro</CardTitle>
                <div className="mb-2 flex items-center justify-center">
                  <span className="text-6xl font-bold">
                    {isAnnual ? "$24.99" : "$2.99"}
                  </span>
                  <span className="ml-2 text-muted-foreground">
                    /{isAnnual ? "year" : "month"}
                  </span>
                </div>
                {isAnnual && (
                  <Badge className="w-max self-center uppercase">
                    ~30% vs monthly
                  </Badge>
                )}
              </CardHeader>
              <CardContent>
                <ul className="mt-7 space-y-2.5 text-sm">
                  {[
                    "Everything in Free",
                    "Unlimited generations / account",
                    "Access to all 250 fonts",
                    "Letter spacing control",
                    "3D tilt effects",
                    "No ads",
                  ].map((f) => (
                    <li key={f} className="flex space-x-2">
                      <Check className="mt-0.5 h-4 w-4 flex-shrink-0" />
                      <span className="text-muted-foreground">{f}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </div>
            <CardFooter>
              <Button
                className="w-full"
                onClick={() => void handleDirectToPaymentLink()}
                disabled={upgradeDisabled}
                data-testid="pay-dialog-upgrade"
                data-checkout-available={available ? "true" : "false"}
              >
                {loading
                  ? "Please wait…"
                  : userDetails.paid
                    ? "Current Plan"
                    : availabilityLoading
                      ? "Checking…"
                      : available
                        ? "Upgrade to Pro"
                        : "Temporarily unavailable"}
              </Button>
            </CardFooter>
          </Card>
        </div>

        <p className="sr-only">{userEmail}</p>

        <Dialog
          open={isConfirmDialogOpen}
          onOpenChange={setIsConfirmDialogOpen}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirm Cancel Subscription</DialogTitle>
              <DialogDescription>
                Are you sure you want to cancel your plan? This will cancel your
                current subscription.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setIsConfirmDialogOpen(false)}
              >
                Keep subscription
              </Button>
              <Button
                onClick={() => void handleCancelSubscription()}
                disabled={loading}
                variant="destructive"
              >
                {loading ? "Please wait" : "Yes, cancel subscription"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
};

export default PayDialog;
