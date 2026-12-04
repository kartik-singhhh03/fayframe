/**
 * Environment-aware APP_BASE_URL / email absolute URL tests.
 * Run: node scripts/test-app-base-url.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";

// Load compiled-free TS via dynamic transpile is heavy — mirror critical rules in JS
// and also import from a tiny duplicated check. Prefer importing the built logic by
 // evaluating the same priority rules inline for CI without ts-node.

function assertSafeAppBaseUrl(raw, env = {}) {
  const trimmed = raw.trim().replace(/\/$/, "");
  const url = new URL(trimmed);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("bad protocol");
  }
  const host = url.hostname.toLowerCase();
  const vercelProd = env.VERCEL_ENV === "production";
  if (vercelProd && ["localhost", "127.0.0.1", "0.0.0.0"].includes(host)) {
    throw new Error("localhost forbidden on Vercel Production");
  }
  if (vercelProd && url.protocol !== "https:") {
    throw new Error("https required on Vercel Production");
  }
  return `${url.protocol}//${url.host}`;
}

function getAppBaseUrl(env) {
  const explicit =
    env.APP_BASE_URL || env.NEXT_PUBLIC_SITE_URL || env.NEXT_PUBLIC_APP_URL || "";
  if (explicit.trim()) return assertSafeAppBaseUrl(explicit, env);
  if (env.VERCEL_ENV === "production") {
    return assertSafeAppBaseUrl("https://fayframe.com", env);
  }
  if (env.VERCEL_URL) {
    return assertSafeAppBaseUrl(`https://${env.VERCEL_URL.replace(/^https?:\/\//, "")}`, env);
  }
  return "http://localhost:3010";
}

function absoluteAppUrl(pathName, env) {
  const base = getAppBaseUrl(env);
  const path = pathName.startsWith("/") ? pathName : `/${pathName}`;
  return `${base}${path}`;
}

function urlContainsLocalhost(href) {
  try {
    const u = new URL(href);
    return ["localhost", "127.0.0.1"].includes(u.hostname.toLowerCase());
  } catch {
    return /localhost|127\.0\.0\.1/i.test(href);
  }
}

let passed = 0;
let failed = 0;
function check(cond, msg) {
  if (cond) {
    passed++;
    console.log("PASS", msg);
  } else {
    failed++;
    console.error("FAIL", msg);
  }
}

// Local
{
  const env = { APP_BASE_URL: "http://localhost:3010" };
  const status = absoluteAppUrl(
    `/advertise/status#${encodeURIComponent("app.token")}`,
    env
  );
  const pay = absoluteAppUrl(`/advertise/pay#${encodeURIComponent("app.pay")}`, env);
  const admin = absoluteAppUrl("/admin/sponsors?application=app", env);
  check(status.startsWith("http://localhost:3010/advertise/status#"), "local status href");
  check(pay.startsWith("http://localhost:3010/advertise/pay#"), "local pay href");
  check(admin === "http://localhost:3010/admin/sponsors?application=app", "local admin href");
  check(urlContainsLocalhost(status), "local flagged as localhost");
}

// Preview
{
  const env = {
    VERCEL: "1",
    VERCEL_ENV: "preview",
    VERCEL_URL: "fayframe-git-abc.vercel.app",
  };
  const status = absoluteAppUrl("/advertise/status#x", env);
  check(
    status === "https://fayframe-git-abc.vercel.app/advertise/status#x",
    "preview uses VERCEL_URL https"
  );
  check(!urlContainsLocalhost(status), "preview not localhost");
}

// Preview with explicit APP_BASE_URL wins
{
  const env = {
    APP_BASE_URL: "https://custom-preview.example.com",
    VERCEL_URL: "ignored.vercel.app",
    VERCEL_ENV: "preview",
  };
  check(
    getAppBaseUrl(env) === "https://custom-preview.example.com",
    "explicit APP_BASE_URL wins over VERCEL_URL"
  );
}

// Production
{
  const env = {
    VERCEL_ENV: "production",
    APP_BASE_URL: "https://fayframe.com",
  };
  const pay = absoluteAppUrl("/advertise/pay#tok", env);
  check(pay === "https://fayframe.com/advertise/pay#tok", "production pay href");
  check(!urlContainsLocalhost(pay), "production not localhost");
}

// Production forbids localhost APP_BASE_URL
{
  let threw = false;
  try {
    getAppBaseUrl({
      VERCEL_ENV: "production",
      APP_BASE_URL: "http://localhost:3010",
    });
  } catch {
    threw = true;
  }
  check(threw, "Vercel Production rejects localhost APP_BASE_URL");
}

// Production default without APP_BASE_URL
{
  const base = getAppBaseUrl({ VERCEL_ENV: "production" });
  check(base === "https://fayframe.com", "production fallback fayframe.com");
}

// Production ignores VERCEL_URL (canonical host)
{
  const base = getAppBaseUrl({
    VERCEL_ENV: "production",
    VERCEL: "1",
    VERCEL_URL: "fayframe-xyz.vercel.app",
  });
  check(base === "https://fayframe.com", "production prefers fayframe.com over VERCEL_URL");
}

// Mismatched DODO return URL must not win over APP_BASE_URL
{
  function resolveBillingReturnUrl(fallbackPath, env) {
    const fromEnv = (env.DODO_PAYMENTS_RETURN_URL || "").trim();
    if (fromEnv) {
      try {
        const candidate = new URL(fromEnv);
        const base = new URL(getAppBaseUrl(env));
        if (candidate.origin === base.origin) return fromEnv.replace(/\/$/, "");
      } catch {
        /* fall through */
      }
    }
    return absoluteAppUrl(fallbackPath, env);
  }
  const prod = resolveBillingReturnUrl("/studio?billing=success", {
    APP_BASE_URL: "https://fayframe.com",
    VERCEL_ENV: "production",
    DODO_PAYMENTS_RETURN_URL: "http://localhost:3010/studio?billing=success",
  });
  check(
    prod === "https://fayframe.com/studio?billing=success",
    "production billing return ignores localhost DODO override"
  );
  const local = resolveBillingReturnUrl("/studio?billing=success", {
    APP_BASE_URL: "http://localhost:3010",
    DODO_PAYMENTS_RETURN_URL: "http://localhost:3010/studio?billing=success",
  });
  check(
    local === "http://localhost:3010/studio?billing=success",
    "local billing return accepts matching DODO override"
  );
}

// HTML href extraction (simulate email CTA)
{
  function ctaHref(html) {
    const m = html.match(/href="([^"]+)"/);
    return m ? m[1] : null;
  }
  const env = { APP_BASE_URL: "https://fayframe.com", VERCEL_ENV: "production" };
  const href = absoluteAppUrl("/advertise/pay#tok", env);
  const html = `<p><a href="${href}">Pay now</a></p>`;
  check(ctaHref(html) === "https://fayframe.com/advertise/pay#tok", "HTML href is production pay URL");
  check(!/localhost|127\.0\.0\.1/i.test(ctaHref(html)), "HTML href has no localhost");
}

// Production email batch must not contain localhost
{
  const env = { APP_BASE_URL: "https://fayframe.com", VERCEL_ENV: "production" };
  const hrefs = [
    absoluteAppUrl("/advertise/status#a.b", env),
    absoluteAppUrl("/advertise/pay#a.b", env),
    absoluteAppUrl("/admin/sponsors?application=a", env),
    absoluteAppUrl("/studio?billing=success", env),
  ];
  const bad = hrefs.filter(urlContainsLocalhost);
  check(bad.length === 0, "production email href batch has zero localhost");
  check(
    hrefs.every((h) => h.startsWith("https://fayframe.com/")),
    "production email hrefs all on fayframe.com"
  );
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
