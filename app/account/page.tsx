"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import axios from "axios";
import SiteHeader from "@/components/site/site-header";
import { Button } from "@/components/ui/button";
import { useUser } from "@/hooks/useUser";
import { useSupabaseClient } from "@supabase/auth-helpers-react";
import { Profile } from "@/types";
import { useToast } from "@/hooks/use-toast";
import Authenticate from "@/components/authenticate";

const isLocalEditor = process.env.NEXT_PUBLIC_LOCAL_EDITOR === "true";

export default function AccountPage() {
  const { user } = useUser();
  const supabase = useSupabaseClient();
  const { toast } = useToast();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loadingPortal, setLoadingPortal] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .then(({ data }) => {
        if (data?.[0]) setProfile(data[0] as Profile);
      });
  }, [user, supabase]);

  if (!isLocalEditor && !user) {
    return <Authenticate />;
  }

  const openPortal = async () => {
    setLoadingPortal(true);
    try {
      const { data } = await axios.get("/api/billing/portal");
      if (data?.portal_url) {
        window.location.href = data.portal_url;
        return;
      }
      throw new Error(data?.error || "Portal unavailable");
    } catch (error) {
      toast({
        title: "Could not open billing portal",
        description: error instanceof Error ? error.message : "Try again later",
        variant: "destructive",
      });
    } finally {
      setLoadingPortal(false);
    }
  };

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <section className="ff-section max-w-3xl">
        <p className="ff-kicker">Account</p>
        <h1 className="text-4xl">Your Fayframe profile</h1>
        <div className="mt-8 space-y-4 rounded-2xl border border-border p-6">
          <p>
            <span className="text-muted-foreground">Name:</span>{" "}
            {profile?.full_name || user?.user_metadata?.full_name || "—"}
          </p>
          <p>
            <span className="text-muted-foreground">Email:</span>{" "}
            {user?.user_metadata?.email || "local@localhost"}
          </p>
          <p>
            <span className="text-muted-foreground">Plan:</span>{" "}
            {profile?.paid ? "Pro" : "Free"}
          </p>
          <p>
            <span className="text-muted-foreground">Status:</span>{" "}
            {profile?.subscription_status || (profile?.paid ? "active" : "none")}
          </p>
          <p>
            <span className="text-muted-foreground">Generations used:</span>{" "}
            {profile?.images_generated ?? 0}
          </p>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/studio">Back to studio</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/pricing">View pricing</Link>
          </Button>
          <Button variant="secondary" disabled={loadingPortal} onClick={openPortal}>
            {loadingPortal ? "Opening…" : "Manage billing"}
          </Button>
        </div>
      </section>
    </div>
  );
}
