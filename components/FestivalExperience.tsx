"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { useCatalogCollection } from "@/hooks/useCatalogCollection";
import { defaultStoreSettings, type StoreSettings } from "@/lib/catalog";
import { activeFestival, FESTIVAL_THEMES, type FestivalTheme } from "@/lib/festival-theme";

export function FestivalBanner({ theme }: { theme: FestivalTheme }) {
  const festival = FESTIVAL_THEMES[theme];
  return (
    <section className={`festival-banner festival-${theme}`} style={{ "--festival-accent": festival.accent } as CSSProperties} aria-label={`${festival.label} greeting`}>
      <span className="festival-spark festival-spark-one" aria-hidden="true">✦</span>
      <div><span className="festival-eyebrow">CELEBRATE WITH JANUSHAN</span><p>{festival.greeting}</p></div>
      <span className="festival-spark festival-spark-two" aria-hidden="true">✧</span>
    </section>
  );
}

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
