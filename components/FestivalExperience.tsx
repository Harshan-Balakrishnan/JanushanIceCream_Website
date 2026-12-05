"use client";

import { useEffect, useState } from "react";
import { useCatalogCollection } from "@/hooks/useCatalogCollection";
import { defaultStoreSettings, type StoreSettings } from "@/lib/catalog";
import { activeFestival } from "@/lib/festival-theme";
import FestivalBanner from "@/components/FestivalBanner";

export default function FestivalExperience() {
  const { items, live } = useCatalogCollection<StoreSettings>("storeSettings", defaultStoreSettings);
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const theme = live && items[0] ? activeFestival(items[0], now) : null;
  if (!theme) return null;
  return <FestivalBanner theme={theme} />;
}
