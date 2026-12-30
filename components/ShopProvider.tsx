"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useCatalogCollection } from "@/hooks/useCatalogCollection";
import { defaultStoreSettings, type LocationItem, type StoreSettings } from "@/lib/catalog";
import { jicWhatsApp, erpOrigin, parsePickup, shopPhone, displayPhone, type PickupNotice } from "@/lib/pickup";
import { readBoundedJson } from "@/lib/bounded-json.mjs";

const defaultPhone = defaultStoreSettings[0].orderPhone;
const base = erpOrigin(process.env.NEXT_PUBLIC_JIC_ERP_API_BASE_URL);
const enabled = process.env.NEXT_PUBLIC_JIC_PICKUP_PREVIEW === "true";
const Shop = createContext<{
  phone: string;
  settings?: StoreSettings;
  location?: LocationItem;
  whatsapp: string | null;
  notice: PickupNotice | null;
  restricted: boolean;
  preview: boolean;
}>({ phone: defaultPhone, whatsapp: null, notice: null, restricted: true, preview: enabled });

export const useShop = () => useContext(Shop);

export function ShopProvider({ children }: { children: ReactNode }) {
  const store = useCatalogCollection<StoreSettings>("storeSettings", defaultStoreSettings);
  const locations = useCatalogCollection<LocationItem>("locations", []);
  const settings = store.live ? store.items.find(item => item.id === "current") ??
    (store.items.length === 1 ? store.items[0] : undefined) : undefined;
  const location = locations.live ? locations.items.find(item => item.id === "vavuniya") ??
    (locations.items.length === 1 ? locations.items[0] : undefined) : undefined;
  const phone = shopPhone(settings?.orderPhone) ?? defaultPhone;
  const whatsapp = locations.items.length === 1 && shopPhone(location?.whatsapp) === jicWhatsApp ? jicWhatsApp : null;
  const [notice, setNotice] = useState<PickupNotice | null>(null);

  useEffect(() => {
    if (!enabled || !base) return;
    let active: AbortController | null = null;
    let expiry: number | undefined;
    function clear() {
      active?.abort();
      active = null;
      window.clearTimeout(expiry);
      setNotice(null);
    }
    async function refresh() {
      if (document.hidden || !navigator.onLine) { clear(); return; }
      if (active) return;
      const request = active = new AbortController();
      const timeout = window.setTimeout(() => request.abort(), 7000);
      try {
        const response = await fetch(base + "/api/public/pickup.php", {
          headers: { Accept: "application/json" }, signal: request.signal,
          credentials: "omit", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer",
        });
        if (!response.ok || response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
          throw new Error("Pickup advisory unavailable");
        }
        const data = await readBoundedJson(response, 4096);
        if (request !== active) return;
        const next = parsePickup(data, Date.now());
        window.clearTimeout(expiry);
        setNotice(next);
        if (next) expiry = window.setTimeout(() => setNotice(null), Math.max(0, next.expiresAt - Date.now()));
      } catch {
        if (request === active) setNotice(null);
      } finally {
        window.clearTimeout(timeout);
        if (request === active) active = null;
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 45_000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", clear);
    return () => {
      active?.abort();
      active = null;
      window.clearTimeout(expiry);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", clear);
    };
  }, []);

  const restricted = !settings || settings.orderEnabled !== true ||
    !["limited","open"].includes(settings.status) || notice?.state === "paused";
  return <Shop.Provider value={{ phone, settings, location, whatsapp, notice, restricted, preview: enabled }}>{children}</Shop.Provider>;
}

export function FloatingCall() {
  const { phone } = useShop();
  return (
      <a
        className="floating-call-button"
        href={`tel:${phone}`}
        aria-label={`Call JIC at ${displayPhone(phone)}` }
        title="Call JIC"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6.62 10.79a15.46 15.46 0 0 0 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1C10.61 21 3 13.39 3 4c0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2Z" />
        </svg>
      </a>
  );
}
