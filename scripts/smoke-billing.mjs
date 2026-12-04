import assert from "node:assert/strict";

// Lightweight smoke without Next runtime — plan key validation logic mirrored.
const allowed = new Set(["pro_monthly", "pro_yearly"]);
assert.equal(allowed.has("pro_monthly"), true);
assert.equal(allowed.has("starter_monthly"), false);
assert.equal(allowed.has("pro_yearly"), true);

const yearly = 24.99;
const monthly = 2.99;
const savings = 1 - yearly / (monthly * 12);
assert.ok(savings > 0.25 && savings < 0.35, "yearly savings ~30%");

console.log("smoke-billing: ok");
