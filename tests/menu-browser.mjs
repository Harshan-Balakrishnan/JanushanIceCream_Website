// CI only. Use an isolated local Next server and synthetic public ERP data.
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
if(process.env.GITHUB_ACTIONS!=='true') throw Error('Run on the isolated CI runner');
const site='http://127.0.0.1:3000';
const driver='http://127.0.0.1:9515';
let version=0;
const fixture=createServer((req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1:8790');
  res.setHeader('Access-Control-Allow-Origin',site);
  res.setHeader('Cache-Control','no-store');
  if(url.searchParams.has('photo')){
    const id=Number(url.searchParams.get('photo'));
    if(id===3){res.writeHead(404).end();return}
    res.setHeader('Content-Type','image/webp');
    res.end(readFileSync('public/products/'+(id===1?'waffle-cone':'ice-chock')+'.webp'));return;
  }
  res.setHeader('Content-Type','application/json');
  if(url.pathname.endsWith('festival.php')){
    const time=n=>new Date(Date.now()+n).toISOString().split('.')[0]+'Z';
    res.end(JSON.stringify({schemaVersion:1,theme:'pongal',generatedAt:time(0),expiresAt:time(280000)}));return;
  }
  if(version===2){res.writeHead(503).end('{}');return}
  const items=[
    {id:1,name:'Waffle cone',ta:'வாப்பிள்',si:'කෝන්',category:'Cones',priceMinor:version?22500:20000,available:version===0,photo:(version?'f':'a').repeat(64)},
    {id:2,name:'Ice Chock',category:'Bars',priceMinor:12000,available:true,photo:'b'.repeat(64)},
    {id:3,name:'Test flavour',category:'Cups',priceMinor:14500,available:false,photo:'c'.repeat(64)}
  ];
  res.end(JSON.stringify({schema:2,channel:'website',items:version===3?[]:items}));
});
await new Promise((resolve,reject)=>fixture.once('error',reject).listen(8790,'127.0.0.1',resolve));
const next=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','--hostname','127.0.0.1','--port','3000'],{
 env:{...process.env,VERCEL_ENV:'preview',NEXT_PUBLIC_JIC_LOCAL_MENU:'true',NEXT_TELEMETRY_DISABLED:'1'},stdio:'inherit'});
const cd=spawn('chromedriver',['--port=9515'],{stdio:'inherit'});
let sid;
async function command(path,data,method=data?'POST':'GET'){
 const r=await fetch(driver+path,{method,headers:{'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(60000)});
 const {value}=await r.json();
 if(!r.ok)throw Error(value.message);
 return value;
}
async function waitFor(check,label,ms=25000){
 const end=Date.now()+ms;
 while(Date.now()<end){if(await check())return;await sleep(180)}
 throw Error('Timed out at '+label);
}
const run=script=>command('/session/'+sid+'/execute/sync',{script,args:[]});
const until=expr=>waitFor(()=>run('return Boolean('+expr+')'),expr);
const click=selector=>run('document.querySelector('+JSON.stringify(selector)+').click()');
const navigate=path=>command('/session/'+sid+'/url',{url:site+path});
const search=value=>run('const input=document.querySelector(".treat-search input"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(input,'+JSON.stringify(value)+');input.dispatchEvent(new Event("input",{bubbles:true}))');
try{
 await waitFor(()=>fetch(site+'/menu').then(r=>r.ok).catch(()=>false),'Next.js',70000);
 const manifestResponse=await fetch(site+'/manifest.webmanifest');
 assert.equal(manifestResponse.status,200,'Manifest resolves without conflicting routes');
 const manifest=await manifestResponse.json();
 assert.equal(manifest.name,'Janushan Ice Cream');assert.equal(manifest.lang,'en-LK');
 const session=await command('/session',{capabilities:{alwaysMatch:{browserName:'chrome','goog:chromeOptions':{args:['--headless','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--no-first-run']}}}});
 sid=session.sessionId;
 const resize=width=>command('/session/'+sid+'/goog/cdp/execute',{cmd:'Emulation.setDeviceMetricsOverride',params:{width,height:850,deviceScaleFactor:1,mobile:width<600}});
 await resize(375);
 await navigate('/');
 await until('document.querySelector(".nav-cta")?.offsetWidth > 0');
 assert.ok(await run('return !!document.querySelector(".scoop-stage .premium-cone")'));
 // The real in-page GLB must render; a separate modal is not the experience.
 await waitFor(()=>run('return document.querySelector("[data-harsh-hero]")?.dataset.harshState==="ready"'),'Harsh GLB rendered',45000);
 await run('document.querySelector("button[aria-label=\'Wave to Harsh\']").scrollIntoView({block:"center",behavior:"instant"})');
 await click('button[aria-label="Wave to Harsh"]');
 await until('document.querySelector("[data-show=true] canvas")');
 await until('document.querySelector("[data-harsh-hero]")?.dataset.gesture==="Wave"');
 assert.equal(await run('return document.querySelectorAll("[data-harsh-hero] canvas").length'),1);
 assert.ok(await run('return !document.body.innerText.includes("Meet Harsh") && !document.querySelector("dialog[open]")'));
 for(const w of [320,375,768,1366]){
   await resize(w);await sleep(150);
   assert.equal(await run('return document.querySelector("#home").scrollTop'),0,'Greeting clipped by internal scroll at '+w);
   assert.ok(await run('const f=document.querySelector("[data-harsh-hero]");const b=f.getBoundingClientRect(),c=f.querySelector("canvas"),r=c.getBoundingClientRect();return b.width>=95&&b.right<=innerWidth&&b.left>=0&&Math.abs(r.width-r.height)<2&&Math.abs(r.width-b.width)<2&&getComputedStyle(c).backgroundColor==="rgba(0, 0, 0, 0)"&&getComputedStyle(c).visibility==="visible"&&document.documentElement.scrollWidth<=innerWidth'), 'Hero overflow at '+w);
 }
 // Move from the short second word into the empty area beside it.
 const move=async(x,y)=>command('/session/'+sid+'/actions',{actions:[{type:'pointer',id:'mouse',parameters:{pointerType:'mouse'},actions:[{type:'pointerMove',origin:'viewport',x,y,duration:0}]}]});
 const [left,right,y]=await run('const words=[...document.querySelectorAll("#home h1 button > span")].map(el=>el.getBoundingClientRect());return [Math.round(words[1].left+15), Math.round(words[0].right-15), Math.round(words[1].top+words[1].height/2)]');
 await move(left,y);
 await until('document.querySelector("#home [data-show=true]")');
 assert.ok(await run('return [...document.querySelectorAll("#home h1 b")].length===3 && [...document.querySelectorAll("#home h1 b")].every(b=>getComputedStyle(b).color==="rgb(255, 220, 121)")'));
 await move(right,y);
 assert.ok(await run('const hidden=document.querySelector("#home [data-show=false]");return !!hidden && getComputedStyle(hidden).opacity==="0" && [...document.querySelectorAll("#home h1 b")].every(b=>getComputedStyle(b).color!=="rgb(255, 220, 121)") && getComputedStyle(document.querySelector(".scoop-stage")).transform==="none"'), 'Title stayed active or cone moved');
 await resize(375);
 assert.ok(await run('return document.querySelector("#locations .map-badge").innerText.toLowerCase().includes("janushan ice cream company")'));
 await click('.nav-cta');
 await until('location.pathname==="/menu" && document.querySelectorAll(".treat").length===3');
 await until('document.documentElement.dataset.occasion==="pongal"');
 await until('document.querySelector(".treat img")?.naturalWidth > 0');
 await until('document.querySelector(".treat:nth-child(3) [data-fallback=true]")');
 assert.ok(await run('return document.querySelector(".treat:nth-child(3) .treat-photo-unavailable")?.textContent==="Photo unavailable"'));
 await click('.treat:nth-child(3)');
 await until('document.querySelector("dialog[open] .treat-photo-unavailable")');
 assert.ok(await run('const a=document.querySelector("dialog[open] a[href^=\\\"https://wa.me/94776015041?text=\\\"]");return !!a && decodeURIComponent(a.href).includes("Test flavour")'),'Contextual WhatsApp enquiry on unavailable product');
 await click('.treat-close');
 await until('!document.querySelector("dialog[open]")');
 for(const w of [320,375,768,1366]){
   await resize(w);await sleep(200);
   assert.ok(await run('return document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll(".treat")].every(e=>e.getBoundingClientRect().right<=innerWidth)'), 'Menu overflow at '+w);
 }
 assert.ok(await run('return !!document.querySelector(".menu-lockup canvas") && !document.querySelector(".harsh-greeting")'));
 for (let i=1;i<=3;i++){
   await run('document.querySelector(".treat:nth-child('+i+')").focus()');
   await until('document.querySelector(".treat:focus .treat-guest canvas[data-drawn]")');
   const gesture=await run('return document.querySelector(".menu-lockup [data-harsh-hero]").dataset.gesture');
   assert.ok(i===3 ? gesture==='Glance' : ['Point','Wink','Present','Happy'].includes(gesture), 'Unexpected gesture '+gesture);
   assert.ok(await run('const e=document.querySelector(".treat:focus"),g=e.querySelector(".treat-guest").getBoundingClientRect();return document.querySelectorAll(".treat-guest canvas").length===1 && g.top>=e.querySelector(".treat-photo").getBoundingClientRect().bottom-1 && g.bottom<=e.querySelector("strong").getBoundingClientRect().top+1'));
 }
 await click('.stock-filter input');await until('document.querySelectorAll(".treat").length===2');
 await click('.stock-filter input');await until('document.querySelectorAll(".treat").length===3');
 await search('வாப்பிள்');await until('document.querySelectorAll(".treat").length===1');
 for(const w of [320,768,1366]){
   await resize(w);await sleep(150);
   assert.ok(await run('const card=document.querySelector(".treat:only-child");return card.offsetWidth>=innerWidth*.72 && card.scrollWidth<=card.clientWidth+1 && card.querySelector(".treat-view").offsetHeight>=44 && getComputedStyle(card.querySelector("img")).objectFit==="contain"'), 'Single product layout at '+w);
 }
 await search('කෝන්');await until('document.querySelectorAll(".treat").length===1');
 await search('CONES   waffle');await until('document.querySelectorAll(".treat").length===1');
 await search('unlisted');await until('document.querySelector(".treat-empty button")');
 await click('.treat-empty button');await until('document.querySelectorAll(".treat").length===3');
 await click('.treat-tabs button:nth-child(2)');await until('document.querySelectorAll(".treat").length===1');
 await click('.treat-tabs button');await until('document.querySelectorAll(".treat").length===3');
 await run('const s=document.querySelector(".treat-tools select");s.value="low";s.dispatchEvent(new Event("change",{bubbles:true}))');
 await until('document.querySelector(".treat strong")?.textContent==="Ice Chock"');
 await resize(375);await click('.treat:nth-child(3)');
 await until('document.querySelector("dialog[open]")?.textContent.includes("200")');
 await until('document.querySelector("dialog .treat-guest canvas[data-drawn]")');
 await click('.save-treat');
 await until('document.querySelector(".save-treat[aria-pressed=true]") && document.querySelector("[data-harsh-hero]").dataset.gesture==="Jump"');
 assert.ok(await run('const btn=document.querySelector(".save-treat"),g=document.querySelector("dialog .treat-guest");return btn.getBoundingClientRect().right<=g.getBoundingClientRect().left && document.querySelector("dialog").scrollWidth<=document.querySelector("dialog").clientWidth+1'));
 version=1;await run('window.dispatchEvent(new Event("online"))');
 await until('document.querySelector("dialog[open]")?.textContent.includes("225")');
 await until('document.querySelector("dialog[open]")?.textContent.includes("Sold out")');
 assert.ok(await run('const a=[...document.querySelectorAll("dialog a")].find(e=>e.href.startsWith("https://wa.me/94776015041?text="));return document.querySelector("dialog img").src.includes("ffff") && !!a && decodeURIComponent(a.href).includes("Waffle cone") && !document.querySelector("dialog .pickup-quantity")'),'Sold-out product keeps an enquiry, not an order quantity');
 await until('document.querySelector("[data-harsh-hero]").dataset.gesture==="Glance"');
 await click('.treat-close');await until('!document.querySelector("dialog")');
 await click('.saved-filter');
 await until('document.querySelectorAll(".treat").length===1 && document.querySelector(".treat strong")?.textContent==="Waffle cone"');
 await click('.stock-filter input');await until('document.querySelector(".treat-empty button")');
 await click('.treat-empty button');await until('document.querySelectorAll(".treat").length===3');
 version=2;await run('window.dispatchEvent(new Event("online"))');
 await until('!document.querySelector(".treat") && document.body.innerText.includes("temporarily unavailable")');
 version=3;await run('window.dispatchEvent(new Event("online"))');
 await until('document.body.innerText.includes("No treats published")');
 assert.ok(await run('return !document.querySelector(".treat-review, .treat")'));
 console.log('Passed menu navigation, 4 viewport sizes, multilingual search, sorting, filters, missing photo, price/stock update, unavailability and empty menu');
}finally{
 if(sid)await command('/session/'+sid,null,'DELETE').catch(()=>{});
 fixture.close();cd.kill();next.kill();
}
