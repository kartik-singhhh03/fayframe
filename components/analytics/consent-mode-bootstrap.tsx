import { getConsentDefaultBootstrapScript } from "@/lib/analytics/consent-bootstrap-snippet";

/**
 * Synchronous Consent Mode default (and restore of stored update).
 * Rendered as a plain inline script in the root layout so it executes
 * before React hydration and before any Google measurement config.
 * Keep this as a server-rendered inline script only.
 */
export default function ConsentModeBootstrap() {
  return (
    <script
      id="ff-consent-mode-default"
      dangerouslySetInnerHTML={{
        __html: getConsentDefaultBootstrapScript(),
      }}
    />
  );
}
