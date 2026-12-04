import { getAdSenseConfig } from "@/lib/ads/adsense-config";

/**
 * Serves https://fayframe.com/ads.txt from configuration.
 * Never fabricates a publisher ID — emits only a comment when unset.
 */
export function GET() {
  const { adsTxtPublisher } = getAdSenseConfig();

  const body = adsTxtPublisher
    ? [
        `# Fayframe ads.txt`,
        `google.com, ${adsTxtPublisher}, DIRECT, f08c47fec0942fa0`,
        ``,
      ].join("\n")
    : [
        `# Fayframe ads.txt`,
        `# Publisher ID not configured. Set NEXT_PUBLIC_ADSENSE_CLIENT to emit a seller record.`,
        ``,
      ].join("\n");

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=3600",
    },
  });
}
