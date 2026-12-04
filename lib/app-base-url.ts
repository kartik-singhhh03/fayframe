/**
 * Single source of truth for absolute application URLs (emails, redirects, SEO).
 *
 * Priority:
 * 1. APP_BASE_URL (server-preferred explicit)
 * 2. NEXT_PUBLIC_SITE_URL / NEXT_PUBLIC_APP_URL
 * 3. Vercel deployment URL (https://$VERCEL_URL) when on Vercel
 * 4. Local default http://localhost:3010 — never in production
 *
 * Never trusts the incoming Host header.
 */

const LOCAL_DEFAULT = "http://localhost:3010";
const PRODUCTION_CANONICAL = "https://fayframe.com";

const BLOCKED_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
  "[::1]",
]);

export type AppBaseUrlOptions = {
  /** Override process.env for tests */
  env?: NodeJS.ProcessEnv;
};

function rawEnv(env: NodeJS.ProcessEnv) {
  return env;
}

export function isVercelProduction(env: NodeJS.ProcessEnv = process.env) {
  return env.VERCEL_ENV === "production";
}

export function isVercelDeployment(env: NodeJS.ProcessEnv = process.env) {
  return Boolean(env.VERCEL) || Boolean(env.VERCEL_URL);
}

export function assertSafeAppBaseUrl(
  raw: string,
  env: NodeJS.ProcessEnv = process.env
): string {
  const trimmed = raw.trim().replace(/\/$/, "");
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new Error(`APP_BASE_URL is not a valid URL: ${raw.slice(0, 80)}`);
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`APP_BASE_URL must use http or https (got ${url.protocol})`);
  }

  const host = url.hostname.toLowerCase();
  // Only enforce non-localhost on real Vercel Production deploys (not local `next build`).
  const vercelProd = isVercelProduction(env);

  if (vercelProd && BLOCKED_HOSTS.has(host)) {
    throw new Error(
      `APP_BASE_URL must not use localhost/loopback on Vercel Production (got ${host})`
    );
  }

  if (vercelProd && url.protocol !== "https:") {
    throw new Error("APP_BASE_URL must use https on Vercel Production");
  }

  // Disallow credentials in origin
  if (url.username || url.password) {
    throw new Error("APP_BASE_URL must not include credentials");
  }

  return `${url.protocol}//${url.host}`;
}

/**
 * Resolve the public application origin for emails and absolute links.
 */
export function getAppBaseUrl(options: AppBaseUrlOptions = {}): string {
  const env = rawEnv(options.env || process.env);

  const explicit =
    env.APP_BASE_URL ||
    env.NEXT_PUBLIC_SITE_URL ||
    env.NEXT_PUBLIC_APP_URL ||
    "";

  if (explicit.trim()) {
    return assertSafeAppBaseUrl(explicit, env);
  }

  // Production: prefer canonical host (not the *.vercel.app deployment URL)
  if (isVercelProduction(env)) {
    return assertSafeAppBaseUrl(PRODUCTION_CANONICAL, env);
  }

  // Preview / other Vercel deploys: use the deployment URL when no explicit base
  if (env.VERCEL_URL) {
    const fromVercel = `https://${env.VERCEL_URL.replace(/^https?:\/\//, "")}`;
    return assertSafeAppBaseUrl(fromVercel, env);
  }

  // Local / non-Vercel: default to localhost:3010 (never used when APP_BASE_URL is set)
  return LOCAL_DEFAULT.replace(/\/$/, "");
}

/** Absolute path on the app origin (path must start with /). */
export function absoluteAppUrl(
  pathName: string,
  options: AppBaseUrlOptions = {}
): string {
  const base = getAppBaseUrl(options);
  const path = pathName.startsWith("/") ? pathName : `/${pathName}`;
  return `${base}${path}`;
}

/**
 * Billing return URL for Dodo checkout.
 * Uses DODO_PAYMENTS_RETURN_URL only when its origin matches APP_BASE_URL;
 * otherwise falls back to absoluteAppUrl (never a mismatched localhost).
 */
export function resolveBillingReturnUrl(
  fallbackPath = "/studio?billing=success",
  options: AppBaseUrlOptions = {}
): string {
  const env = rawEnv(options.env || process.env);
  const fromEnv = (env.DODO_PAYMENTS_RETURN_URL || "").trim();
  if (fromEnv) {
    try {
      const candidate = new URL(fromEnv);
      const base = new URL(getAppBaseUrl(options));
      if (candidate.origin === base.origin) {
        return fromEnv.replace(/\/$/, "");
      }
    } catch {
      /* fall through */
    }
  }
  return absoluteAppUrl(fallbackPath, options);
}

/** True if a URL string points at localhost / loopback (for QA assertions). */
export function urlContainsLocalhost(href: string): boolean {
  try {
    const u = new URL(href);
    return BLOCKED_HOSTS.has(u.hostname.toLowerCase());
  } catch {
    return /localhost|127\.0\.0\.1/i.test(href);
  }
}
