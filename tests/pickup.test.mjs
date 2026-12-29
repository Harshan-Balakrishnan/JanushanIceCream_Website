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

test("Android pickup proxy preserves definite refusals and strips private fields", async t => {
  const { POST }=await import("../app/api/pickup/route.ts");
  const original={...process.env};
  t.after(()=>{for(const k of ["VERCEL_ENV","JIC_PICKUP_ENABLED","JIC_PICKUP_EDGE_LIMITED"]){
    if(original[k]===undefined) delete process.env[k]; else process.env[k]=original[k];
  }});
  let response;
  const upstream=t.mock.method(globalThis,"fetch",async (url,opts)=>{
    assert.equal(url,"https://erp.janushanicecream.lk/api/public/orders/create.php");
    assert.equal(opts.headers["X-JIC-Channel"],"android");
    assert.equal(opts.redirect,"error");
    return response;
  });
  const send=()=>POST(new Request("https://example.invalid/api/pickup",{method:"POST",body:"{}",
    headers:{"content-length":"2","content-type":"application/json","authorization":"Bearer test.only.fixture"}}));
  process.env.JIC_PICKUP_ENABLED="true";
  process.env.JIC_PICKUP_EDGE_LIMITED="true";
  process.env.VERCEL_ENV="preview";
  assert.equal((await send()).status,503);
  assert.equal(upstream.mock.callCount(),0);
  process.env.VERCEL_ENV="production";
  for(const [status,code] of [[409,"stock_changed"],[422,"price_changed"]]){
    response=Response.json({status:"error",code,message:"private"},{status});
    assert.deepEqual(await (await send()).json(),{status:"error",code});
  }
  response=Response.json({status:"error",code:"uncertain",message:"private"},{status:409});
  assert.deepEqual(await (await send()).json(),{status:"unconfirmed"});
  const receipt={orderNumber:"JIC-ON-261229100000-1234",currency:"LKR",status:"pending_payment",totalMinor:23000,expiresAt:"2026-12-29T04:45:00Z"};
  response=Response.json({status:"success",order:{...receipt,customerPhone:"private"}},{status:201});
  assert.deepEqual(await (await send()).json(),{status:"success",order:receipt});
  for(const patch of [{status:"unknown"},{amount:1,totalMinor:0},{expiresAt:{}},{extra:"x".repeat(17000)}]){
    response=Response.json({status:"success",order:{...receipt,...patch}});
    assert.equal((await send()).status,502);
  }
  assert.equal(upstream.mock.callCount(),8);
});
