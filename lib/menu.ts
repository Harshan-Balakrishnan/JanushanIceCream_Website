import type { Product } from "./catalog";

export const localCounter = process.env.NODE_ENV === "development" &&
  process.env.NEXT_PUBLIC_JIC_LOCAL_MENU === "true";
// Only the designated Vercel review branch may show synthetic catalogue data.
export const hostedStagingMenu = process.env.NEXT_PUBLIC_VERCEL_ENV === "preview" &&
  ["codex/pickup-and-control-room","codex/erp-campaign-and-builder"].includes(process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_REF??"");
export const productionMenuRequested=process.env.NEXT_PUBLIC_JIC_PRODUCTION_MENU==="true";
export const productionMenu=productionMenuRequested && process.env.NEXT_PUBLIC_VERCEL_ENV==="production";
export const menuOrigin = localCounter ? "http://127.0.0.1:8790" :
  hostedStagingMenu ? "/api/jic-staging" : productionMenu ? "https://erp.janushanicecream.lk" : null;

export function readMenu(value: unknown, origin: string): Product[] {
  const doc = value as Record<string, unknown>;
  if (!doc || doc.schema !== 2 || doc.channel !== "website" || !Array.isArray(doc.items) || doc.items.length > 500)
    throw Error("Invalid menu");
  const seen = new Set<number>();
  return doc.items.map((item, index) => {
    if (!item || !Number.isSafeInteger(item.id) || item.id <= 0 || seen.has(item.id) ||
        !Number.isSafeInteger(item.priceMinor) || item.priceMinor <= 0 || item.priceMinor > 9999999999 ||
        typeof item.name !== "string" || !item.name.trim() || item.name.length > 360 ||
        typeof item.category !== "string" || item.category.length > 240 || typeof item.available !== "boolean" ||
        !(item.photo === null || (typeof item.photo === "string" && /^[a-f0-9]{64}$/.test(item.photo)))) throw Error("Invalid menu item");
    seen.add(item.id);
    return {
      id: "erp-" + item.id, name: item.name,
      nameTa: typeof item.ta === "string" ? item.ta : "", nameSi: typeof item.si === "string" ? item.si : "",
      menuCategory: item.category, price: item.priceMinor / 100,
      image: item.photo ? origin + "/api/public/menu.php?channel=website&photo=" + item.id + "&v=" + item.photo : "/brand/janushan-logo.png",
      eyebrow: item.category, blurb: "Made in Vavuniya. Ask the shop about today's flavours.",
      glow: "#80caff", active: true, featured: false, sortOrder: index,
      availability: item.available ? "in-stock" : "sold-out"
    };
  });
}
