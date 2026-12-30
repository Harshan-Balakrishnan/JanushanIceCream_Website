"use strict";
const {validateCatalogue}=require("./catalogue-v1.cjs");
const MAX_ITEMS=500, MAX_AGE_MS=15*60*1000, MAX_FUTURE_MS=60*1000, MAX_BYTES=500000;
function exact(obj,keys){return obj&&typeof obj==="object"&&!Array.isArray(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));}
function id(value){return typeof value==="string"&&value.trim()===value&&value.length>0&&value.length<=128&&!/[\/\u0000-\u001f]/.test(value);}
function key(sku,locationId){return JSON.stringify([sku,locationId]);}
function validatePublication(value,now=Date.now()){
  if(!exact(value,["mode","projection","bindings"])||value.mode!=="erp-preview"||!exact(value.bindings,["website","android"]))throw new Error("Invalid publication");
  const p=validateCatalogue(value.projection);
  if(p.items.length>MAX_ITEMS||new TextEncoder().encode(JSON.stringify(value)).length>MAX_BYTES)throw new Error("Publication exceeds snapshot limit");
  const age=now-Date.parse(p.generatedAt);
  if(!Number.isFinite(age)||age>MAX_AGE_MS||age< -MAX_FUTURE_MS)throw new Error("Catalogue publication is stale or future-dated");
  const rows=new Set(p.items.map(x=>key(x.sku,x.locationId)));
  for(const channel of ["website","android"]){
    const bindings=value.bindings[channel];
    if(!Array.isArray(bindings)||bindings.length>MAX_ITEMS)throw new Error("Invalid bindings");
    const ids=new Set(),pairs=new Set();
    for(const b of bindings){
      if(!exact(b,["productId","sku","locationId"])||!id(b.productId)||typeof b.sku!=="string"||typeof b.locationId!=="string")throw new Error("Invalid binding");
      const ref=key(b.sku,b.locationId);
      if(ids.has(b.productId)||pairs.has(ref)||!rows.has(ref))throw new Error("Duplicate or missing binding");
      ids.add(b.productId);pairs.add(ref);
    }
  }
  return value;
}
function channelIndex(publication,channel,now=Date.now()){
  validatePublication(publication,now);
  if(!["website","android"].includes(channel))throw new Error("Unknown channel");
  const rows=new Map(publication.projection.items.map(x=>[key(x.sku,x.locationId),x]));
  return new Map(publication.bindings[channel].map(x=>[x.productId,rows.get(key(x.sku,x.locationId))]));
}
function projectWebsiteProducts(editorial,publication,now=Date.now()){
  const idx=channelIndex(publication,"website",now);
  return editorial.flatMap(p=>{
    const row=idx.get(p.id);
    if(!row||!row.active||row.priceMinor===null||p.active!==true)return [];
    return [{...p,name:row.name,price:row.priceMinor/100,availability:row.availability==="unknown"?undefined:row.availability}];
  });
}
function indicativeBasket(publication,channel,lines,now=Date.now()){
  const idx=channelIndex(publication,channel,now);
  if(!Array.isArray(lines)||!lines.length||lines.length>50)throw new Error("Invalid basket");
  const q=new Map();
  for(const line of lines){
    if(!exact(line,["productId","quantity"])||!id(line.productId)||!Number.isSafeInteger(line.quantity)||line.quantity<1||line.quantity>50)throw new Error("Invalid basket line");
    const total=(q.get(line.productId)||0)+line.quantity;if(total>50)throw new Error("Quantity limit");q.set(line.productId,total);
  }
  let subtotalMinor=0;
  const result=[];
  for(const [productId,quantity] of q){
    const row=idx.get(productId);
    if(!row||!row.active||row.priceMinor===null||!["in-stock","low-stock"].includes(row.availability))throw new Error("Availability must be confirmed");
    const lineMinor=row.priceMinor*quantity;
    if(!Number.isSafeInteger(lineMinor)||!Number.isSafeInteger(subtotalMinor+lineMinor))throw new Error("Amount exceeds safe range");
    subtotalMinor+=lineMinor;result.push({productId,sku:row.sku,locationId:row.locationId,quantity,unitPriceMinor:row.priceMinor,lineMinor});
  }
  return {currency:"LKR",catalogueVersion:publication.projection.catalogueVersion,indicativeOnly:true,stockReserved:false,subtotalMinor,lines:result};
}
function blocksCheckout({mode,publicationExists}){return publicationExists===true||!(mode===undefined||mode===""||mode==="legacy");}
module.exports={validatePublication,channelIndex,projectWebsiteProducts,indicativeBasket,blocksCheckout,MAX_AGE_MS};
