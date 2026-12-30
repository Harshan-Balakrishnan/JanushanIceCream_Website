"use client";

import { useShop } from "@/components/ShopProvider";
import { displayPhone } from "@/lib/pickup";

export default function StoreStatusBar() {
  const { phone, settings, notice, restricted, preview } = useShop();
  const paused = notice?.state === "paused" || settings?.status === "closed";
  const title = paused ? "Shop pickup is paused" :
    notice?.state === "busy" ? "Longer waits for pickup" :
    notice?.state === "call_first" ? "Call before collecting" :
    settings?.status === "limited" ? "Limited availability" :
    restricted || preview ? "Check before you visit" : "Plan your pickup";
  const advice = paused ? "If you already arranged a collection, call the shop to check your time." :
    notice || restricted || preview ? "Call us for current hours, flavours and collection times." :
    (typeof settings?.message === "string" && settings.message.trim()) || "Call ahead to confirm flavours and a collection time.";
  return (
    <section id="discover" className="pickup-desk" aria-labelledby="pickup-title">
      <div className="pickup-copy" role="status">
        <span>Nelukkulam · Vavuniya</span>
        <h2 id="pickup-title">{title}</h2>
        <p>{advice}</p>
        {!paused && typeof settings?.hours === "string" && settings.hours.trim() && <p>{settings.hours}</p>}
      </div>
      <div className="pickup-links">
        <a href="/menu">Browse menu <span aria-hidden="true">→</span></a>
        <a href={`tel:${phone}`}>Call {displayPhone(phone)}</a>
        <a href="#locations">Directions</a>
      </div>
    </section>
  );
}
