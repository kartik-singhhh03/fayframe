/**
 * Optional transactional email via Resend HTTP API.
 * Without RESEND_API_KEY, messages are logged (dev-safe).
 */

export type SponsorMailPayload = {
  to: string | string[];
  subject: string;
  text: string;
  html?: string;
};

export async function sendSponsorMail(payload: SponsorMailPayload) {
  const apiKey = process.env.RESEND_API_KEY;
  const from =
    process.env.SPONSOR_MAIL_FROM ||
    process.env.RESEND_FROM ||
    "Fayframe Sponsors <noreply@fayframe.com>";

  if (!apiKey) {
    console.info("[sponsor-mail:dev]", payload.subject, "→", payload.to);
    return { ok: true as const, mode: "log" as const };
  }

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

  if (!res.ok) {
    const body = await res.text();
    console.error("[sponsor-mail] failed", res.status, body);
    return { ok: false as const, error: body };
  }
  return { ok: true as const, mode: "resend" as const };
}

export function adminNotifyEmails() {
  return (process.env.SPONSOR_ADMIN_EMAILS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}
