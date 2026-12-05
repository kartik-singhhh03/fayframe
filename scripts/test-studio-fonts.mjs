/**
 * Studio font pipeline unit checks (no browser network).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function quoteFontFamily(family) {
  const trimmed = family.trim();
  if (!trimmed) return "sans-serif";
  if (/[,']/.test(trimmed) || trimmed.startsWith('"')) return trimmed;
  if (/\s/.test(trimmed)) return `"${trimmed.replace(/"/g, "")}"`;
  return trimmed;
}

function buildCanvasFont(weight, sizePx, family) {
  return `${weight} ${Math.max(1, sizePx)}px ${quoteFontFamily(family)}`;
}

assert.equal(quoteFontFamily("Inter"), "Inter");
assert.equal(quoteFontFamily("Playfair Display"), '"Playfair Display"');
assert.equal(
  buildCanvasFont(700, 72, "Playfair Display"),
  '700 72px "Playfair Display"'
);
assert.equal(buildCanvasFont(400, 48, "Oswald"), "400 48px Oswald");

const compose = readFileSync(join(root, "lib/editor/compose.ts"), "utf8");
assert.match(compose, /buildCanvasFont/);
assert.match(compose, /ensureFontsLoaded/);
assert.doesNotMatch(
  compose,
  /ctx\.font = `\$\{textSet\.fontWeight\} \$\{fontSizePx\}px \$\{textSet\.fontFamily\}`/
);

const picker = readFileSync(
  join(root, "components/editor/font-picker.tsx"),
  "utf8"
);
assert.match(picker, /ensureFontLoaded/);
assert.match(picker, /ALL_FONTS/);
assert.doesNotMatch(picker, /requestProUpgrade/);
assert.match(picker, /beginFontSelection/);

const nextConfig = readFileSync(join(root, "next.config.mjs"), "utf8");
assert.match(nextConfig, /credentialless/);
assert.doesNotMatch(
  nextConfig,
  /source: "\/studio"[\s\S]*require-corp/
);

const layout = readFileSync(join(root, "app/layout.tsx"), "utf8");
// Mega fonts.css import must stay off the global layout (loaded on demand).
assert.doesNotMatch(layout, /fonts\.css/);

const fontsConst = readFileSync(join(root, "constants/fonts.ts"), "utf8");
for (const f of [
  "Inter",
  "Playfair Display",
  "Dancing Script",
  "Oswald",
  "Merriweather",
  "Pacifico",
]) {
  assert.match(fontsConst, new RegExp(f));
}

console.log("test-studio-fonts: ok");
