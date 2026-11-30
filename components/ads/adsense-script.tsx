import Script from "next/script";

/** Keeps the existing AdSense publisher script load site-wide. */
export default function AdSenseScript() {
  const client =
    process.env.NEXT_PUBLIC_ADSENSE_CLIENT || "ca-pub-1609710199882100";

  return (
    <Script
      async
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`}
      crossOrigin="anonymous"
      strategy="afterInteractive"
    />
  );
}
