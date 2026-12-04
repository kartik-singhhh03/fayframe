"use client";

import { Database } from "@/types_db";
import { useState } from "react";
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs";
import { SessionContextProvider } from "@supabase/auth-helpers-react";
import { getSupabaseBrowserEnv } from "@/lib/supabase/public-env";

interface SupabaseProviderProps {
  children: React.ReactNode;
}

/**
 * Must not throw during Next.js static generation when Vercel Preview
 * has not yet received NEXT_PUBLIC_SUPABASE_* env vars.
 */
const SupabaseProvider: React.FC<SupabaseProviderProps> = ({ children }) => {
  const [supabaseClient] = useState(() => {
    const { supabaseUrl, supabaseKey } = getSupabaseBrowserEnv();
    return createClientComponentClient<Database>({
      supabaseUrl,
      supabaseKey,
    });
  });

  return (
    <SessionContextProvider supabaseClient={supabaseClient as never}>
      {children}
    </SessionContextProvider>
  );
};

export default SupabaseProvider;
