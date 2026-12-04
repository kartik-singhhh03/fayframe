/**
 * Public Supabase browser config.
 * Build/prerender must not throw when Preview env vars are not yet set.
 */

const PLACEHOLDER_URL = "https://placeholder.supabase.co";
/** Valid-shape JWT placeholder — never used for real requests when unconfigured. */
const PLACEHOLDER_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.placeholder";

export function isSupabasePublicConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  return Boolean(
    url &&
      key &&
      !url.includes("YOUR_PROJECT") &&
      !url.includes("placeholder.supabase.co")
  );
}

/** Values safe to pass into createClientComponentClient during SSG. */
export function getSupabaseBrowserEnv(): {
  supabaseUrl: string;
  supabaseKey: string;
  configured: boolean;
} {
  const configured = isSupabasePublicConfigured();
  return {
    configured,
    supabaseUrl: configured
      ? (process.env.NEXT_PUBLIC_SUPABASE_URL as string)
      : PLACEHOLDER_URL,
    supabaseKey: configured
      ? (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string)
      : PLACEHOLDER_ANON_KEY,
  };
}
