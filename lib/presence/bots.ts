/** Known crawler / uptime / automation user-agent patterns. */
const BOT_UA =
  /bot|crawler|spider|crawling|slurp|bingpreview|facebookexternalhit|linkedinbot|twitterbot|whatsapp|telegram|discordbot|embedly|quora|pinterest|redditbot|applebot|duckduckbot|yandex|baidu|semrush|ahrefs|mj12bot|dotbot|petalbot|bytespider|gptbot|claudebot|anthropic|openai|perplexity|uptime|pingdom|statuscake|betteruptime|healthcheck|headlesschrome|phantomjs|selenium|playwright|puppeteer|cypress|lighthouse|pagespeed|gtmetrix|webpagetest|scrapy|curl\/|wget\/|python-requests|go-http-client|java\/|libwww|httpclient|axios\/|node-fetch|undici|postman|insomnia|hoppscotch/i;

export function isLikelyBot(userAgent: string | null | undefined): boolean {
  if (!userAgent || !userAgent.trim()) return true;
  return BOT_UA.test(userAgent);
}

export function isLocalDevelopmentHost(host: string | null | undefined): boolean {
  if (!host) return false;
  const h = host.toLowerCase().split(":")[0];
  return (
    h === "localhost" ||
    h === "127.0.0.1" ||
    h === "0.0.0.0" ||
    h === "::1" ||
    h.endsWith(".local") ||
    h.endsWith(".localhost") ||
    h.startsWith("192.168.") ||
    /^10\.\d+\.\d+\.\d+$/.test(h) ||
    /^172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+$/.test(h)
  );
}

/** Reject bots always; reject localhost traffic against production deployments. */
export function shouldRejectPresenceTraffic(input: {
  userAgent: string | null | undefined;
  host: string | null | undefined;
}): { reject: boolean; reason?: "bot" | "local" } {
  if (isLikelyBot(input.userAgent)) {
    return { reject: true, reason: "bot" };
  }
  const isProdDeployment =
    process.env.VERCEL_ENV === "production" ||
    (process.env.NODE_ENV === "production" && process.env.VERCEL_ENV !== "preview");
  if (isProdDeployment && isLocalDevelopmentHost(input.host)) {
    return { reject: true, reason: "local" };
  }
  return { reject: false };
}
