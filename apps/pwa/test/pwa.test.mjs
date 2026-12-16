import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const manifest = JSON.parse(
  await readFile(
    new URL("../public/manifest.webmanifest", import.meta.url),
    "utf8",
  ),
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

test("service worker caches same-origin navigation and static assets", () => {
  assert.match(serviceWorker, /url\.origin !== self\.location\.origin/);
  assert.match(
    serviceWorker,
    /STATIC_DESTINATIONS\.has\(request\.destination\)/,
  );
  assert.match(serviceWorker, /request\.mode === "navigate"/);
  assert.ok(serviceWorker.includes('url.pathname.endsWith(".js")'));
  assert.ok(serviceWorker.includes('url.pathname.endsWith(".woff2")'));
  assert.match(serviceWorker, /key\.startsWith\("musicians-notebook-"/);
});

test("service worker does not cache audio, video or cross-origin requests", () => {
  assert.doesNotMatch(serviceWorker, /"audio"/);
  assert.doesNotMatch(serviceWorker, /"video"/);
  assert.match(
    serviceWorker,
    /url\.origin !== self\.location\.origin\) return/,
  );
});
