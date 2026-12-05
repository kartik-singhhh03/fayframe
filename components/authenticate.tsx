"use client";

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "./ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { FcGoogle } from "react-icons/fc";
import { useSupabaseClient } from "@supabase/auth-helpers-react";
import { track } from "@/lib/analytics/track";
import { AnalyticsEvents } from "@/lib/analytics/events";

type AuthenticateProps = {
  /** Where Supabase should return after Google OAuth */
  redirectTo?: string;
  /** Render inline (account page) instead of a blocking dialog */
  embedded?: boolean;
};

const Authenticate = ({
  redirectTo,
  embedded = false,
}: AuthenticateProps) => {
  const supabase = useSupabaseClient();
  const { toast } = useToast();

  const signInWithGoogle = async () => {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : process.env.NEXT_PUBLIC_SITE_URL ||
          process.env.NEXT_PUBLIC_APP_URL ||
          "http://localhost:3010";
    const target = redirectTo
      ? redirectTo.startsWith("http")
        ? redirectTo
        : `${origin}${redirectTo.startsWith("/") ? "" : "/"}${redirectTo}`
      : `${origin}/account`;

    // Intent signal only — OAuth completion is confirmed after redirect.
    // Never send email, tokens, or Google account identifiers.
    // Prefer `login` here; `sign_up` is reserved for first-time account creation
    // when the product can distinguish new vs returning without PII.
    track(AnalyticsEvents.login, { method: "google" });

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        queryParams: {
          access_type: "offline",
          prompt: "consent",
        },
        redirectTo: target,
      },
    });

    if (error) {
      track(AnalyticsEvents.auth_resume_failed, { method: "google" });
      toast({
        title: "Sign-in failed",
        description: error.message || "Please try Google sign-in again.",
        variant: "destructive",
      });
    }
  };

  const button = (
    <Button
      variant="outline"
      className="min-h-12 w-full gap-2 leading-normal py-3"
      onClick={() => void signInWithGoogle()}
    >
      <FcGoogle className="h-5 w-5 shrink-0" aria-hidden />
      <span className="leading-normal">Sign in with Google</span>
    </Button>
  );

  if (embedded) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
        <p className="text-sm leading-relaxed text-muted-foreground">
          First-time Google users get a Fayframe profile automatically. Existing
          users keep their plan and billing history.
        </p>
        <div className="mt-5">{button}</div>
      </div>
    );
  }

  return (
    <AlertDialog defaultOpen>
      <AlertDialogTrigger asChild>
        <></>
      </AlertDialogTrigger>
      <AlertDialogContent className="sm:max-w-[425px]">
        <AlertDialogHeader>
          <AlertDialogTitle>Sign in to Fayframe</AlertDialogTitle>
          <AlertDialogDescription>
            Continue with Google to manage your plan and billing. Free editing
            tools remain available without an account.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="grid gap-4 py-4">{button}</div>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default Authenticate;
