import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

// Exercise the production HTML before any managed catalogue or shop data is received.
test("the pre-rendered homepage offers a safe collection fallback", () => {
  const html = readFileSync(".next/server/app/index.html", "utf8").replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  for (const id of ["main-content", "discover", "pickup-title", "locations", "contact"]) {
    assert.equal(html.split('id="' + id + '"').length - 1, 1, id);
  }
  assert.match(html, /href="\/menu"/);
  assert.doesNotMatch(html, /CHOOSE YOUR CRAVING|product-universe|Choose your <em>favourite/i);
  assert.doesNotMatch(html, /id="build"|BUILD YOUR DREAM ICE CREAM|href="#build"/i);
  const menu = readFileSync(".next/server/app/menu.html", "utf8");
  assert.match(menu, /id="menu-title"/);
  if (process.env.VERCEL_ENV !== "preview") {
    assert.doesNotMatch(menu, /Photo preview|class="treat"|Rs\. [0-9]/);
  }
  assert.match(html, /Check before you visit/);
  assert.match(html, /href="tel:\+94776015041"/);
  assert.match(html, /href="https:\/\/wa\.me\/94776015041"/);
  assert.match(html, /WhatsApp Janushan/);
  assert.match(html, /WhatsApp Us/);
  assert.doesNotMatch(html, /PRIVATE STAGING|Test pickup|Place test order/i);
  // Generic chat is available offline. Product-specific drafts require a verified live product.
  assert.doesNotMatch(html, /href="https:\/\/wa\.me\/[^"]*\?text=|owner_dashboard\.php|Open and serving/);
});


test("Harsh is part of the storefront hero and uses the original versioned 3D model", () => {
  const html = readFileSync(".next/server/app/index.html", "utf8").replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  assert.match(html, /data-harsh-hero="true"[^>]*data-harsh-state="loading"/);
  assert.match(html, /<canvas[^>]*width="560"[^>]*height="560"/);
  assert.doesNotMatch(html, /<iframe[^>]*src="\/brand\/harsh\//);
  assert.doesNotMatch(html, /Meet Harsh|aria-haspopup="dialog"[^>]*>Meet Harsh/);
  const model = readFileSync("public/brand/harsh/Harsh.glb");
  assert.equal(model.toString("ascii", 0, 4), "glTF");
  assert.equal(model.readUInt32LE(4), 2);
  assert.equal(model.readUInt32LE(8), model.length);
  assert.equal(createHash("sha256").update(model).digest("hex"), "62a51f5e9b26d2a35d3913d29a7532dec9eedf103bee069dd3328309bb1e67d8");
  const gltf = JSON.parse(model.toString("utf8", 20, 20 + model.readUInt32LE(12)));
  assert.equal(gltf.animations.length, 16);
  assert.match(readFileSync("public/brand/harsh/viewer.js", "utf8"), /new URL\("\.\/Harsh\.glb",import\.meta\.url\)/);
});
