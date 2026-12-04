"use strict";
const AVAILABILITY = new Set(["unknown","in-stock","low-stock","sold-out"]);
function validText(v, max) { return typeof v === "string" && v.trim().length > 0 && v.length <= max; }
function exactKeys(obj, keys) { return obj && typeof obj === "object" && !Array.isArray(obj) && Object.keys(obj).length === keys.length && keys.every(k => Object.hasOwn(obj,k)); }
function validateCatalogue(value) {
  if (!exactKeys(value,["schemaVersion","catalogueVersion","generatedAt","items"]) ||
      value.schemaVersion !== 1 || !validText(value.catalogueVersion,128) ||
      typeof value.generatedAt !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(value.generatedAt) ||
      !Number.isFinite(Date.parse(value.generatedAt)) || !Array.isArray(value.items)) throw new Error("Invalid catalogue envelope");
  const seen = new Set();
  for (const item of value.items) {
    if (!exactKeys(item,["sku","locationId","name","currency","priceMinor","active","availability"]) ||
      !validText(item.sku,80) || !validText(item.locationId,80) || !validText(item.name,180) ||
      item.currency !== "LKR" || !(item.priceMinor === null || (Number.isSafeInteger(item.priceMinor) && item.priceMinor >= 0)) ||
      typeof item.active !== "boolean" || !AVAILABILITY.has(item.availability)) throw new Error("Invalid catalogue item");
    if ((!item.active || item.priceMinor === null) && item.availability !== "unknown" && item.availability !== "sold-out") throw new Error("Non-sellable product cannot advertise stock");
    const key = JSON.stringify([item.sku,item.locationId]);
    if (seen.has(key)) throw new Error("Duplicate SKU/location");
    seen.add(key);
  }
  return value;
}
module.exports={validateCatalogue};
