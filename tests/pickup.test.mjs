import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePickup, erpOrigin, shopPhone, displayPhone, enquiryUrl } from "../lib/pickup.ts";
import { readBoundedJson } from "../lib/bounded-json.mjs";

const now = 1800000000;
const feed = {schema:"jic.pickup.v1",state:"busy",generatedAt:now,expiresAt:now+90};

test("accept only fresh, public, finite advisories from the shop", () => {
  for (const state of ["busy","paused","call_first"]) {
    assert.deepEqual(parsePickup({...feed,state},now*1000),{state,expiresAt:(now+90)*1000});
  }
  for (const patch of [{state:"open"},{state:"none"},{generatedAt:now+16},{expiresAt:now},
    {expiresAt:now+91},{schema:"other"},{account:1},{generatedAt:String(now)}]) {
    assert.equal(parsePickup({...feed,...patch},now*1000),null);
  }
  assert.equal(parsePickup(feed,(now+90)*1000),null);
});

test("ERP origin does not permit credentials, redirects, paths or insecure links", () => {
  assert.equal(erpOrigin("https://shop.example:8443/"), "https://shop.example:8443");
  for (const url of [undefined, "", "http://shop.example", "https://user@shop.example",
    "https://shop.example/path", "https://shop.example?token=x", "https://shop.example/#a",
    "https://shop.example:0","https://shop.example/../"]) assert.equal(erpOrigin(url),null);
});

test("enquiry is a draft with bounded quantity and the configured phone", () => {
  const phone = "077 123 4567";
  assert.equal(shopPhone(phone),"+94771234567");
  assert.equal(displayPhone("+94771234567"),"+94 77 123 4567");
  const link = new URL(enquiryUrl(phone,"Choc & mint #1",2));
  assert.equal(link.origin,"https://wa.me");
  assert.equal(link.pathname,"/94771234567");
  assert.match(link.searchParams.get("text"), /2 × Choc & mint #1/);
  for (const raw of [null, "invalid", "+94*1234", "0771234567?text=foo"]) assert.equal(shopPhone(raw),null);
  for (const qty of [-1,0,51,1.1]) assert.equal(enquiryUrl(phone,"Cone",qty),null);
  assert.equal(enquiryUrl(null,"Cone",1),null);
});

test("short public feed enforces an independent 4 KB body limit", async () => {
  assert.deepEqual(await readBoundedJson(new Response(JSON.stringify(feed)),4096),feed);
  await assert.rejects(readBoundedJson(new Response("a".repeat(4097)),4096),/too large/);
});
