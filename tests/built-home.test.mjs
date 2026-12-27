import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Exercise the production HTML before any managed catalogue or shop data is received.
test("the pre-rendered homepage offers a safe collection fallback", () => {
  const html = readFileSync(".next/server/app/index.html", "utf8").replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  for (const id of ["main-content", "discover", "pickup-title", "locations", "contact"]) {
    assert.equal(html.split('id="' + id + '"').length - 1, 1, id);
  }
  assert.match(html, /href="\/menu"/);
  assert.doesNotMatch(html, /CHOOSE YOUR CRAVING|product-universe|Choose your <em>favourite/i);
  const menu = readFileSync(".next/server/app/menu.html", "utf8");
  assert.match(menu, /id="menu-title"/);
  if (process.env.VERCEL_ENV !== "preview") {
    assert.doesNotMatch(menu, /Photo preview|class="treat"|Rs\. [0-9]/);
  }
  assert.match(html, /Check before you visit/);
  assert.match(html, /href="tel:\+94776015041"/);
  assert.match(html, /href="https:\/\/wa\.me\/94776015041"/);
  // Generic chat is available offline. Product-specific drafts require a verified live product.
  assert.doesNotMatch(html, /href="https:\/\/wa\.me\/[^"]*\?text=|owner_dashboard\.php|Open and serving/);
});
