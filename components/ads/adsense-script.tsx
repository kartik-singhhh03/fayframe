import Script from "next/script";
import { getAdSenseConfig } from "@/lib/ads/adsense-config";

/**
 * Loads the official AdSense script only when advertising is fully enabled:
 * ENABLED + valid client + valid slot + CMP ready.
 * Site verification uses a separate meta tag and does not require this script.
 */
export default function AdSenseScript() {
  const { canServeAds, client } = getAdSenseConfig();

  if (!canServeAds || !client) {
    return null;
  }

  return (
    <Script
      id="fayframe-adsense"
      async
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`}
      crossOrigin="anonymous"
      strategy="afterInteractive"
    />
  );
}
