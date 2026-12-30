"use client";

import { useShop } from "@/components/ShopProvider";
import { displayPhone, shopPhone, jicChatUrl, jicWhatsApp } from "@/lib/pickup";
import type { LocationItem } from "@/lib/catalog";

const JANUSHAN_MAP_URL =
  "https://www.google.com/maps/place/Janushan+Ice+Cream+Company/@8.7563192,80.4539652,21z/data=!4m22!1m15!4m14!1m6!1m2!1s0x3afc3fb68cd083c1:0xb1c2af8533ecebef!2sJanushan+Ice+Cream+Company,+Vavuniya,+Sri+Lanka!2m2!1d80.4542663!2d8.7563918!1m6!1m2!1s0x3afc3fb68cd083c1:0xb1c2af8533ecebef!2sJanushan+Ice+Cream+Company,+Vavuniya,+Sri+Lanka!2m2!1d80.4542663!2d8.7563918!3m5!1s0x3afc3fb68cd083c1:0xb1c2af8533ecebef!8m2!3d8.7563918!4d80.4542663!16s%2Fg%2F11g232gmjp?entry=ttu&g_ep=EgoyMDI2MTAwNi4wIKXMDSoASAFQAw%3D%3D";

const fallback: LocationItem[] = [
  {
    id: "vavuniya",
    name: "Vavuniya",
    address: "No. 256/4, Kali Kovil Lane, Nelukkulam, Vavuniya, Sri Lanka",
    phone: "+94 77 601 5041",
    whatsapp: "+94 77 601 5041",
    mapUrl: JANUSHAN_MAP_URL,
    active: true,
    sortOrder: 1,
  },
];

function safeMapLink(value: unknown) {
  try {
    const url = new URL(String(value));
    if (url.protocol === "https:" && !url.username && !url.password &&
        ["maps.app.goo.gl","maps.google.com","www.google.com","google.com"].includes(url.hostname) &&
        (url.hostname.startsWith("maps.") || url.pathname.startsWith("/maps"))) return url.href;
  } catch { /* Use the shop pin. */ }
  return JANUSHAN_MAP_URL;
}

export default function FindJanushan() {
  const { phone, location } = useShop();
  const loc = location ?? fallback[0];
  const maps = safeMapLink(loc.mapUrl);

  // Use the business ID from the directions link, centred on the same shop.
  const embed =
    "https://www.google.com/maps?cid=12808993276831788015&ll=8.7563918,80.4542663&z=18&output=embed";
  const tel = shopPhone(loc.phone) ?? phone;

  return (
    <section className="find-world section" id="locations">
      <div className="find-head">
        <p className="section-kicker">CRAVING JIC?</p>
        <h2>
          Find your next <em>scoop.</em>
        </h2>
        <p>
          Call or WhatsApp us to check flavours and collection times before you travel.
        </p>
      </div>

      <div className="find-layout">
        <article className="location-card">
          <span className="location-index">01 · JANUSHAN ICE CREAM</span>
          <h3>{loc.name}</h3>
          <p>{loc.address}</p>

          <div className="location-actions">
            <a
              className="button button-primary"
              href={maps}
              target="_blank"
              rel="noreferrer"
            >
              Get Directions ↗
            </a>
            <a className="button button-ghost" href={`tel:${tel}`}>
              Call Us
            </a>
            <a className="button button-ghost" href={jicChatUrl} target="_blank" rel="noopener noreferrer">WhatsApp Us</a>
          </div>

          <div className="location-contact-grid">
            <a href={`tel:${tel}`}>
              <small>PHONE</small>
              <strong>{displayPhone(tel)}</strong>
            </a>
            <a href={jicChatUrl} target="_blank" rel="noopener noreferrer">
              <small>WHATSAPP</small>
              <strong>{displayPhone(jicWhatsApp)}</strong>
            </a>
          </div>
        </article>

        <div className="map-shell">
          <iframe
            title="Janushan Ice Cream Company location in Vavuniya"
            src={embed}
            loading="lazy"
            referrerPolicy="no-referrer"
            allowFullScreen
          />
          <a className="map-badge" href={maps} target="_blank" rel="noopener noreferrer">
            <span aria-hidden="true">JIC</span>
            <strong>Janushan Ice Cream Company ↗</strong>
          </a>
        </div>
      </div>
    </section>
  );
}
