"use client";

import { useEffect, useState } from "react";
import { useCatalogCollection } from "@/hooks/useCatalogCollection";
import { defaultStoreSettings, type StoreSettings } from "@/lib/catalog";
import { activeFestival, festivalTheme } from "@/lib/festival-theme";
import { parseFestivalSnapshot, previewFestivalUrl, type PublishedFestival } from "@/lib/festival-publication";
import { readBoundedJson } from "@/lib/bounded-json.mjs";
import FestivalBanner from "@/components/FestivalBanner";

const preview = process.env.NODE_ENV === "development" || process.env.NEXT_PUBLIC_VERCEL_ENV === "preview";
const configured = preview && Boolean(process.env.NEXT_PUBLIC_ERP_FESTIVAL_URL);
const endpoint = configured ? previewFestivalUrl(process.env.NEXT_PUBLIC_ERP_FESTIVAL_URL || "") : null;

export default function FestivalExperience() {
  const { items, live } = useCatalogCollection<StoreSettings>("storeSettings", defaultStoreSettings);
  const [now, setNow] = useState(0);
  const [published, setPublished] = useState<PublishedFestival | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    document.addEventListener("visibilitychange", tick);
    const timer = window.setInterval(tick, 10_000);
    return () => { document.removeEventListener("visibilitychange", tick); window.clearInterval(timer); };
  }, []);
  useEffect(() => {
    if (!endpoint) return;
    let disposed = false;
    let inFlight = false;
    let controller: AbortController | null = null;
    const refresh = async () => {
      if (inFlight) return;
      inFlight = true;
      controller = new AbortController();
      const timeout = window.setTimeout(() => controller?.abort(), 8_000);
      try {
        const response = await fetch(endpoint, { signal: controller.signal, credentials: "omit", cache: "no-store", redirect: "error", headers: { Accept: "application/json" } });
        if (!response.ok) throw new Error("Festival feed unavailable");
        const next = parseFestivalSnapshot(await readBoundedJson(response), Date.now());
        if (!disposed) setPublished(next);
      } catch {
        if (!disposed) setPublished(null);
      } finally {
        window.clearTimeout(timeout);
        inFlight = false;
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 60_000);
    return () => { disposed = true; controller?.abort(); window.clearInterval(timer); };
  }, []);
  useEffect(() => {
    if (!published) return;
    const timer = window.setTimeout(() => setPublished(null), Math.max(0, published.expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [published]);
  const theme = configured
    ? (published && now < published.expiresAt ? festivalTheme(published.theme) : null)
    : (live && items[0] ? activeFestival(items[0], now) : null);
  if (!theme) return null;
  return <FestivalBanner theme={theme} />;
}
