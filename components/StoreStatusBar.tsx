"use client";

import { useCatalogCollection } from "@/hooks/useCatalogCollection";
import {
  defaultStoreSettings,
  type StoreSettings,
} from "@/lib/catalog";

const defaultSettings = defaultStoreSettings[0];

function callNumber(value: string) {
  return value.replace(/\D/g, "").replace(/^0/, "94");
}

export default function StoreStatusBar() {
  const { items, live } = useCatalogCollection<StoreSettings>(
    "storeSettings",
    defaultStoreSettings
  );
  const settings = items[0] ?? defaultSettings;
  const status = live && items.length > 0 && ["open", "limited", "closed"].includes(settings.status) ? settings.status : "unknown";
  const orderingAvailable = status !== "unknown" && settings.orderEnabled === true && status !== "closed";
  const statusLabel = {
    open: "Open and serving",
    limited: "Limited availability",
    closed: "Temporarily closed",
    unknown: "Hours and availability unconfirmed",
  }[status];
  const orderPhone = typeof settings.orderPhone === "string" && settings.orderPhone.trim() ? settings.orderPhone : defaultSettings.orderPhone;
  const number = callNumber(orderPhone);
  const message = status === "unknown" ? "Please confirm current hours and availability directly with Janushan." : settings.message?.trim() || defaultSettings.message;
  const hours = status === "unknown" ? undefined : settings.hours?.trim();

  return (
    <section
      className={`store-status-bar is-${status}`}
      aria-label="Today's Janushan Ice Cream availability"
    >
      <div className="store-status-copy">
        <span className="store-status-pill">
          <i aria-hidden="true" />
          {statusLabel}
        </span>
        <p>{message}</p>
        {hours && <small>{hours}</small>}
      </div>

      {orderingAvailable ? (
        <a
          className="store-status-action"
          href={`tel:+${number}`}
        >
          Call {orderPhone} <span aria-hidden="true">↗</span>
        </a>
      ) : (
        <span className="store-status-closed">
          {status === "closed" ? "Please check back soon" : "Call to confirm"}
        </span>
      )}

      {live && status !== "unknown" && <span className="store-status-live">Live update</span>}
    </section>
  );
}
