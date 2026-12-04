"use client";

import { useEffect, useState } from "react";
import { useUser } from "@/hooks/useUser";
import { useSupabaseClient } from "@supabase/auth-helpers-react";
import RemoveBgWorkspace from "./remove-bg-workspace";
import { profileIsPro } from "@/lib/billing/features";

const isLocalEditor = process.env.NEXT_PUBLIC_LOCAL_EDITOR === "true";

export default function RemoveBgClient() {
  const { user } = useUser();
  const supabase = useSupabaseClient();
  const [isPro, setIsPro] = useState(isLocalEditor);

  useEffect(() => {
    if (isLocalEditor) {
      setIsPro(true);
      return;
    }
    if (!user?.id) {
      setIsPro(false);
      return;
    }
    supabase
      .from("profiles")
      .select("paid, subscription_status")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => setIsPro(profileIsPro(data)));
  }, [user, supabase]);

  return <RemoveBgWorkspace isPro={isPro} />;
}
