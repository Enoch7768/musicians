import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const manifest = JSON.parse(
  await readFile(new URL("../public/manifest.webmanifest", import.meta.url), "utf8"),
);
const serviceWorker = await readFile(
  new URL("../public/sw.js", import.meta.url),
  "utf8",
);

test("PWA manifest is installable and scoped to its deployment path", () => {
  assert.equal(manifest.name, "Musician's Notebook");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
  assert.ok(manifest.icons.some((icon) => icon.src === "./icons/icon.svg"));
});

test("service worker only caches same-origin static assets and navigation shell", () => {
  assert.match(serviceWorker, /url\.origin !== self\.location\.origin/);
  assert.match(serviceWorker, /STATIC_DESTINATIONS/);
  assert.match(serviceWorker, /\\\\\.\(\?:js\|css\|svg\|woff2\?\)\$/);
  assert.match(serviceWorker, /request\.mode === "navigate"/);
});

test("service worker does not implement audio or cross-origin request caching", () => {
  assert.doesNotMatch(serviceWorker, /request\.destination === "audio"/);
  assert.match(serviceWorker, /url\.origin !== self\.location\.origin\) return/);
});
