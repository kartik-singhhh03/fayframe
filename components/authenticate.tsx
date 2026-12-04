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
        : process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    const target = redirectTo
      ? redirectTo.startsWith("http")
        ? redirectTo
        : `${origin}${redirectTo.startsWith("/") ? "" : "/"}${redirectTo}`
      : `${origin}/account`;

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
      className="min-h-12 w-full gap-2"
      onClick={() => void signInWithGoogle()}
    >
      <FcGoogle />
      Sign in with Google
    </Button>
  );

  if (embedded) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-6">
        <p className="text-sm text-muted-foreground">
          First-time Google users get a Fayframe profile automatically. Existing
          users keep their plan and billing history.
        </p>
        <div className="mt-4">{button}</div>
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
