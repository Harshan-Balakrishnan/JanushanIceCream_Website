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
  t.after(()=>{for(const k of ["VERCEL_ENV","JIC_PICKUP_ENABLED","JIC_PICKUP_EDGE_LIMITED","JIC_PICKUP_TRACKING_ENABLED"]){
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
  process.env.JIC_PICKUP_TRACKING_ENABLED="true";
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

import { handleTestPickup, parseTestPickup, statusReference, testReceipt } from "../lib/staging-pickup.ts";
test("website test pickup fixes the channel payload and requires a valid order identity",()=>{
  const body={requestId:"ca100000-0000-4000-8000-000000000002",productId:"erp-1",quantity:1,totalMinor:23000};
  const accepted=parseTestPickup(body);
  assert.equal(accepted.expectedTotalMinor,23000);
  assert.equal(accepted.customerPhone,"0000000000");
  assert.deepEqual(accepted.items,[{productId:"erp-1",quantity:1}]);
  for(const patch of [{customerName:"forged"},{quantity:0},{quantity:1.5},{quantity:11},{totalMinor:-1},{productId:"1"},{requestId:"fixed"}]){
    assert.equal(parseTestPickup({...body,...patch}),null);
  }
  const orderNumber="JIC-ON-261229100000-1234";
  assert.equal(statusReference({orderNumber}),orderNumber);
  assert.equal(statusReference({orderNumber,channel:"android"}),null);
  const order={orderNumber,currency:"LKR",totalMinor:23000,status:"preparing",pickupStage:"accepted",customerPhone:"private"};
  const result=testReceipt({status:"success",order},23000);
  assert.deepEqual(result,{orderNumber,totalMinor:23000,stage:"accepted",payment:"unknown",invoice:null});
  assert.equal(testReceipt({status:"success",order},18000),null);
  assert.equal(testReceipt({status:"success",order},23000,"JIC-ON-261229100000-1235"),null);
  for(const patch of [{pickupStage:"collected"},{invoiceNo:"fake"},{paymentStatus:"paid"},{currency:"USD"}])
    assert.equal(testReceipt({status:"success",order:{...order,...patch}}),null);
});

test("private website proxy blocks public use and routes only synthetic orders and owner-scoped status", async t=>{
  const env={VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"codex/pickup-and-control-room",
    JIC_WEB_PICKUP_TEST:"true",NEXT_PUBLIC_JIC_TEST_FIREBASE_API_KEY:"test-only"};
  const before={...process.env};
  t.after(()=>{for(const key of Object.keys(env)){
    if(before[key]===undefined)delete process.env[key];else process.env[key]=before[key];
  }});
  const orderNumber="JIC-ON-261229100000-1234";
  const order={orderNumber,totalMinor:23000,currency:"LKR",status:"ready",privateField:"strip-me"};
  const body={requestId:"ca100000-0000-4000-8000-000000000002",productId:"erp-1",quantity:1,totalMinor:23000};
  const upstream=t.mock.method(globalThis,"fetch",async()=>Response.json({status:"success",order}));
  const send=(data,headers={})=>handleTestPickup(new Request("https://preview.invalid/api/jic-staging/pickup",{
    method:"POST",body:JSON.stringify(data),headers:{origin:"https://preview.invalid","sec-fetch-site":"same-origin",
      "content-type":"application/json",authorization:"Bearer test.only.fixture",cookie:"private=never-forward",...headers}}));
  Object.assign(process.env,env,{VERCEL_ENV:"production"});
  assert.equal((await send(body)).status,404);
  Object.assign(process.env,env,{JIC_WEB_PICKUP_TEST:"false"});
  assert.equal((await send(body)).status,404);
  Object.assign(process.env,env);
  assert.equal((await send(body,{origin:"https://other.invalid"})).status,403);
  assert.equal((await send(body,{authorization:""})).status,401);
  assert.equal((await send({...body,customerPhone:"private"})).status,422);
  assert.equal(upstream.mock.callCount(),0);
  const receipt=await (await send(body)).json();
  assert.equal(receipt.orderNumber,orderNumber);
  assert.equal(receipt.privateField,undefined);
  const [url,options]=upstream.mock.calls[0].arguments;
  assert.equal(url,"https://jic-erp-pro.ethiodeploy.app/api/public/orders/create.php");
  assert.equal(options.headers["X-JIC-Channel"],"website");
  assert.equal(options.headers.cookie,undefined);
  assert.equal(options.redirect,"error");
  assert.deepEqual(JSON.parse(options.body),parseTestPickup(body));
  assert.equal((await send({orderNumber})).status,200);
  const [lookup,request]=upstream.mock.calls[1].arguments;
  assert.equal(lookup,"https://jic-erp-pro.ethiodeploy.app/api/public/orders/status.php?orderNo="+orderNumber);
  assert.equal(request.method,"GET");
  assert.equal((await send({...body,totalMinor:21000})).status,503);
});

import {parseFeedback} from "../lib/staging-pickup.ts";
test("pickup feedback only accepts a bounded score and exact order reference",()=>{
  const orderNumber="JIC-ON-261230010203-1234";
  assert.deepEqual(parseFeedback({orderNumber,rating:4}),{orderNumber,rating:4});
  for (const body of [{orderNumber,rating:0},{orderNumber,rating:6},{orderNumber,rating:2.5},{orderNumber,rating:"4"},{orderNumber:"bad",rating:4},{orderNumber,rating:4,comment:"extra"}]) assert.equal(parseFeedback(body),null);
});

import {nativePickupStatus,nativePickupHistory,nativeFeedbackBody,nativePickupTransport} from "../lib/native-pickup.ts";
test("native tracking exposes only the validated order projection",()=>{
 const orderNumber="JIC-ON-261230021310-1234";
 const order={orderNumber,status:"fulfilled",currency:"LKR",totalMinor:23000,pickupStage:"collected",paymentStatus:"paid",invoiceNo:"INV-1",feedback:{rating:null},customerPhone:"private"};
 const valid=nativePickupStatus({status:"success",order},orderNumber);
 assert.equal(valid.order.feedback.rating,null);assert.equal("customerPhone" in valid.order,false);
 assert.equal(nativePickupStatus({status:"success",order:{...order,pickupStage:"ready"}},orderNumber),null);
 assert.equal(nativePickupStatus({status:"success",order},orderNumber.replace("1234","1235")),null);
 assert.deepEqual(nativeFeedbackBody({orderNumber,rating:5}),{orderNumber,rating:5});
 assert.equal(nativeFeedbackBody({orderNumber,rating:5,uid:"other"}),null);
});
test("native tracking cannot activate on a preview",async()=>{
 const saved={...process.env};try{process.env.VERCEL_ENV="preview";process.env.JIC_PICKUP_ENABLED="true";process.env.JIC_PICKUP_EDGE_LIMITED="true";process.env.JIC_PICKUP_TRACKING_ENABLED="true";
 assert.equal((await nativePickupTransport(new Request("https://example.test/api/pickup/status?orderNo=JIC-ON-261230021310-1234"),"status")).status,503);
 }finally{for(const key of ["VERCEL_ENV","JIC_PICKUP_ENABLED","JIC_PICKUP_EDGE_LIMITED","JIC_PICKUP_TRACKING_ENABLED"])if(saved[key]===undefined)delete process.env[key];else process.env[key]=saved[key];}
});

test("native history validates bounded unique orders and pagination without personal data",()=>{
 const order={orderNumber:"JIC-ON-261230021310-1234",status:"preparing",currency:"LKR",totalMinor:23000,pickupStage:"accepted",paymentStatus:"unpaid",invoiceNo:null,customerPhone:"private"};
 const doc={status:"success",orders:[order],nextBefore:null};
 assert.equal(nativePickupHistory(doc).orders.length,1);
 assert.equal("customerPhone" in nativePickupHistory(doc).orders[0],false);
 assert.equal(nativePickupHistory({...doc,orders:[order,order]}),null);
 assert.equal(nativePickupHistory({...doc,nextBefore:order.orderNumber}),null);
 assert.equal(nativePickupHistory({...doc,orders:[{...order,totalMinor:0}]}),null);
 assert.equal(nativePickupHistory({...doc,orders:Array(21).fill(order)}),null);
});

test("native request recovery is restricted to the fixed authenticated GET",async(t)=>{
 const envKeys=["VERCEL_ENV","JIC_PICKUP_ENABLED","JIC_PICKUP_EDGE_LIMITED","JIC_PICKUP_TRACKING_ENABLED"];
 const saved=Object.fromEntries(envKeys.map(k=>[k,process.env[k]]));
 const requestId="12345678-1234-1234-1234-123456789777";
 const orderNumber="JIC-ON-261230021310-1234";
 const order={orderNumber,status:"pending_payment",currency:"LKR",totalMinor:23000,pickupStage:"submitted",paymentStatus:"unpaid",invoiceNo:null,customerPhone:"private"};
 const upstream=t.mock.method(globalThis,"fetch",async()=>Response.json({status:"success",order}));
 const send=(query=requestId,headers={})=>nativePickupTransport(new Request("https://example.test/api/pickup/recover?requestId="+query,{headers:{authorization:"Bearer test.only.fixture",...headers}}),"recover");
 try{
  Object.assign(process.env,{VERCEL_ENV:"production",JIC_PICKUP_ENABLED:"true",JIC_PICKUP_EDGE_LIMITED:"true",JIC_PICKUP_TRACKING_ENABLED:"true"});
  assert.equal((await send("invalid")).status,422);
  assert.equal((await send(requestId,{origin:"https://example.test"})).status,403);
  assert.equal((await send(requestId,{authorization:""})).status,401);
  assert.equal(upstream.mock.callCount(),0);
  const result=await (await send()).json();
  assert.equal(result.order.orderNumber,orderNumber);
  assert.equal("customerPhone" in result.order,false);
  const [url,options]=upstream.mock.calls[0].arguments;
  assert.equal(url,"https://erp.janushanicecream.lk/api/public/orders/recover.php?requestId="+requestId);
  assert.equal(options.method,"GET");
  assert.equal(options.headers["X-JIC-Channel"],"android");
 }finally{for(const k of envKeys)if(saved[k]===undefined)delete process.env[k];else process.env[k]=saved[k];}
});

test("native request retirement accepts only the exact authenticated request ID",async(t)=>{
 const envKeys=["VERCEL_ENV","JIC_PICKUP_ENABLED","JIC_PICKUP_EDGE_LIMITED","JIC_PICKUP_TRACKING_ENABLED"];
 const saved=Object.fromEntries(envKeys.map(k=>[k,process.env[k]]));
 const requestId="12345678-1234-1234-1234-123456789778";
 const upstream=t.mock.method(globalThis,"fetch",async()=>Response.json({status:"abandoned",requestId,privateField:"hidden"}));
 const send=(data,headers={})=>nativePickupTransport(new Request("https://example.test/api/pickup/abandon",{method:"POST",headers:{authorization:"Bearer test.only.fixture","content-type":"application/json",...headers},body:JSON.stringify(data)}),"abandon");
 try{
  Object.assign(process.env,{VERCEL_ENV:"production",JIC_PICKUP_ENABLED:"true",JIC_PICKUP_EDGE_LIMITED:"true",JIC_PICKUP_TRACKING_ENABLED:"true"});
  assert.equal((await send({requestId,extra:"bad"})).status,422);
  assert.equal((await send({requestId},{origin:"https://example.test"})).status,403);
  assert.equal(upstream.mock.callCount(),0);
  assert.deepEqual(await (await send({requestId})).json(),{status:"abandoned",requestId});
  const [url,options]=upstream.mock.calls[0].arguments;
  assert.equal(url,"https://erp.janushanicecream.lk/api/public/orders/abandon.php");
  assert.equal(options.method,"POST");assert.deepEqual(JSON.parse(options.body),{requestId});
 }finally{for(const k of envKeys)if(saved[k]===undefined)delete process.env[k];else process.env[k]=saved[k];}
});
