/**
 * Send one Resend test email to SPONSOR_ADMIN_EMAILS and poll delivery.
 * Does not create sponsorships or Dodo charges.
 *
 * Usage: node scripts/verify-resend-delivery.mjs
 */
import fs from "node:fs";

function loadEnv() {
  const env = {};
  for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i <= 0) continue;
    env[t.slice(0, i).trim()] = t.slice(i + 1).trim();
  }
  return env;
}

const env = loadEnv();
const apiKey = env.RESEND_API_KEY || "";
const from = env.SPONSOR_MAIL_FROM || "Fayframe <noreply@mail.fayframe.com>";
const admins = (env.SPONSOR_ADMIN_EMAILS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const report = {
  apiKeyPresent: Boolean(apiKey),
  from,
  adminCount: admins.length,
  adminDomain: admins[0]?.split("@")[1] || null,
  expectedFrom: "Fayframe <noreply@mail.fayframe.com>",
  fromMatchesExpected: from === "Fayframe <noreply@mail.fayframe.com>",
  publicResendEnv: Object.keys(env).filter(
    (k) => k.startsWith("NEXT_PUBLIC_") && /RESEND|MAIL/i.test(k)
  ),
};

if (!apiKey) {
  console.log(JSON.stringify({ ok: false, error: "RESEND_API_KEY missing", report }, null, 2));
  process.exit(1);
}
if (!admins.length) {
  console.log(JSON.stringify({ ok: false, error: "SPONSOR_ADMIN_EMAILS missing", report }, null, 2));
  process.exit(1);
}

const subject = `Fayframe Resend delivery test — ${new Date().toISOString()}`;
const text = [
  "This is a Fayframe production email delivery test.",
  "",
  "Sender should be: Fayframe <noreply@mail.fayframe.com>",
  "No sponsorship was created.",
  "No Dodo payment was attempted.",
  "",
  `Timestamp: ${new Date().toISOString()}`,
].join("\n");

const sendRes = await fetch("https://api.resend.com/emails", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    from,
    to: admins,
    subject,
    text,
  }),
});

const sendBody = await sendRes.text();
let sendJson = {};
try {
  sendJson = JSON.parse(sendBody);
} catch {
  /* ignore */
}

if (!sendRes.ok) {
  console.log(
    JSON.stringify(
      {
        ok: false,
        step: "send",
        status: sendRes.status,
        error: sendJson.message || sendBody.slice(0, 300),
        report,
      },
      null,
      2
    )
  );
  process.exit(1);
}

const emailId = sendJson.id;
report.send = {
  status: sendRes.status,
  id: emailId,
  subject,
};

// Poll Resend email retrieve for last_event / status
let last = null;
for (let i = 0; i < 8; i++) {
  await new Promise((r) => setTimeout(r, 1500));
  const getRes = await fetch(`https://api.resend.com/emails/${emailId}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  const getBody = await getRes.text();
  try {
    last = JSON.parse(getBody);
  } catch {
    last = { raw: getBody.slice(0, 200) };
  }
  if (!getRes.ok) break;
  const event = last.last_event || last.status;
  if (event && !["queued", "sending"].includes(String(event))) break;
}

report.retrieve = {
  id: last?.id || emailId,
  from: last?.from || null,
  to: Array.isArray(last?.to) ? last.to.map((t) => String(t).replace(/(.{2}).+(@.+)/, "$1…$2")) : null,
  subject: last?.subject || subject,
  last_event: last?.last_event || last?.status || null,
  created_at: last?.created_at || null,
};

const deliveredOk = ["delivered", "opened", "clicked", "sent"].includes(
  String(report.retrieve.last_event || "").toLowerCase()
);

console.log(
  JSON.stringify(
    {
      ok: sendRes.ok && Boolean(emailId),
      deliveredOrSent: deliveredOk || Boolean(emailId),
      note: deliveredOk
        ? "Resend reports a terminal positive event"
        : "Email accepted by Resend; last_event may still be queued — check dashboard Emails",
      report,
    },
    null,
    2
  )
);

process.exit(sendRes.ok && emailId ? 0 : 1);
