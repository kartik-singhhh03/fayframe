/**
 * Free upload stays ungated; download quota is the only hard free limit.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const studioSrc = fs.readFileSync(path.join(root, "app/studio/page.tsx"), "utf8");

assert.match(studioSrc, /handleUploadClick|PhotoSourceSheet/);
assert.doesNotMatch(
  studioSrc,
  /const handleUpload = \(\) => \{\s*if \(currentUser\.paid/
);
assert.match(studioSrc, /galleryInputRef/);
assert.match(studioSrc, /cameraInputRef/);
assert.match(studioSrc, /capture=["']environment["']/);
assert.match(studioSrc, /useDownloadQuota/);
assert.match(studioSrc, /formatFreeDownloadsLeft/);
assert.doesNotMatch(studioSrc, /canRunFreeGeneration/);
assert.doesNotMatch(studioSrc, /consumeGenerationIfNeeded/);

// Upload / process must not open PayDialog for free allowance
assert.match(
  studioSrc,
  /Editing\/upload is unlimited|only successful downloads consume quota/
);

const galleryBlock = studioSrc.slice(
  studioSrc.indexOf("galleryInputRef"),
  studioSrc.indexOf("cameraInputRef")
);
assert.doesNotMatch(galleryBlock, /capture=/);

console.log("test-studio-free-upload: ok");
