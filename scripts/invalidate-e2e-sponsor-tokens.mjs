/**
 * Invalidate sponsorship tokens exposed during localhost QA emails.
 * Does not delete applications — clears payment tokens and rotates access hashes.
 */
import fs from "node:fs";
import { createHash, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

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
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

const ids = [
  "e48e304c-61e0-4435-9de8-be09e4e766b2",
  "9983dad7-ce5f-47f8-ab30-b2c4a4cdca28",
];

for (const id of ids) {
  const newAccess = randomBytes(32).toString("base64url");
  const { error } = await db
    .from("sponsor_applications")
    .update({
      payment_token_hash: null,
      payment_token_expires_at: null,
      access_token_hash: createHash("sha256").update(newAccess, "utf8").digest("hex"),
      access_token_expires_at: new Date(Date.now() + 7 * 864e5).toISOString(),
      additional_notes: "E2E tokens invalidated after localhost URL audit",
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  console.log(id, error ? `FAIL ${error.message}` : "invalidated");
}
