import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Exercise the production HTML before any managed catalogue or shop data is received.
test("the pre-rendered homepage offers a safe collection fallback", () => {
  const html = readFileSync(".next/server/app/index.html", "utf8").replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  for (const id of ["main-content", "menu", "discover", "pickup-title", "locations", "contact"]) {
    assert.equal(html.split('id="' + id + '"').length - 1, 1, id);
  }
  assert.match(html, /Check before you visit/);
  assert.match(html, /href="tel:\+94776015041"/);
  assert.match(html, /href="https:\/\/wa\.me\/94776015041"/);
  // Generic chat is available offline. Product-specific drafts require a verified live product.
  assert.doesNotMatch(html, /href="https:\/\/wa\.me\/[^"]*\?text=|owner_dashboard\.php|Open and serving/);
});
