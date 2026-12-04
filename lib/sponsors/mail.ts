/**
 * Transactional email via Resend HTTP API (server-only).
 * Never import this module from client components.
 * Without RESEND_API_KEY, messages are logged (dev-safe) — applications still persist.
 */

export type SponsorMailPayload = {
  to: string | string[];
  subject: string;
  text: string;
  html?: string;
};

export type SponsorMailResult =
  | { ok: true; mode: "log" | "resend"; id?: string }
  | { ok: false; error: string };

const DEFAULT_FROM = "Fayframe <noreply@mail.fayframe.com>";

function sanitizeMailError(status: number, body: string) {
  // Never echo Authorization material; truncate provider body for logs.
  const clipped = body.replace(/Bearer\s+\S+/gi, "Bearer [redacted]").slice(0, 400);
  return `status=${status} body=${clipped}`;
}

export async function sendSponsorMail(
  payload: SponsorMailPayload
): Promise<SponsorMailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from =
    process.env.SPONSOR_MAIL_FROM ||
    process.env.RESEND_FROM ||
    DEFAULT_FROM;

  if (!apiKey) {
    console.info(
      "[sponsor-mail:dev]",
      payload.subject,
      "→",
      Array.isArray(payload.to) ? payload.to.join(",") : payload.to
    );
    return { ok: true, mode: "log" };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: payload.to,
        subject: payload.subject,
        text: payload.text,
        html: payload.html || undefined,
      }),
    });

    const raw = await res.text();
    let parsed: { id?: string; message?: string } = {};
    try {
      parsed = JSON.parse(raw) as { id?: string; message?: string };
    } catch {
      /* non-JSON error body */
    }

    if (!res.ok) {
      const detail = sanitizeMailError(res.status, raw);
      console.error("[sponsor-mail] failed", detail);
      return { ok: false, error: parsed.message || detail };
    }

    return { ok: true, mode: "resend", id: parsed.id };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "mail_transport_error";
    console.error("[sponsor-mail] transport error", msg);
    return { ok: false, error: msg };
  }
}

export function adminNotifyEmails() {
  return (process.env.SPONSOR_ADMIN_EMAILS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function getSponsorMailFrom() {
  return (
    process.env.SPONSOR_MAIL_FROM ||
    process.env.RESEND_FROM ||
    DEFAULT_FROM
  );
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** HTML body with a real href CTA (email clients use the attribute, not visible text). */
export function sponsorMailHtml(opts: {
  lines: string[];
  cta?: { label: string; href: string };
}): string {
  const paragraphs = opts.lines
    .map((line) => `<p>${escapeHtml(line) || "&nbsp;"}</p>`)
    .join("");
  const cta = opts.cta
    ? `<p><a href="${escapeHtml(opts.cta.href)}">${escapeHtml(opts.cta.label)}</a></p>` +
      `<p style="word-break:break-all;font-size:12px;color:#555">${escapeHtml(opts.cta.href)}</p>`
    : "";
  return `<!DOCTYPE html><html><body>${paragraphs}${cta}</body></html>`;
}
