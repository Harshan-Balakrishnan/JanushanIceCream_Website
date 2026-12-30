"use client";

import { useShop } from "@/components/ShopProvider";
import { displayPhone, jicChatUrl, jicWhatsApp } from "@/lib/pickup";

export default function ContactExperience() {
  const { phone } = useShop();
  return (
    <section className="contact-world section" id="contact">
      <div className="contact-glow" />
      <div className="contact-copy">
        <p className="section-kicker">SAY HELLO</p>
        <h2>
          Have something <em>sweet</em> in mind?
        </h2>
        <p>
          For product enquiries, shop information, availability or orders,
          reach Janushan Ice Cream directly. Call or message us on WhatsApp to confirm price, availability and a pickup time.
        </p>
        <div className="contact-quick-links">
          <a className="button button-primary" href={`tel:${phone}`}>Call the shop {displayPhone(phone)}</a>
          <a className="button button-ghost" href={jicChatUrl} target="_blank" rel="noopener noreferrer">WhatsApp Janushan</a>
          <a className="button button-ghost" href="https://www.google.com/search?q=Janushan+Ice+Cream+Vavuniya" target="_blank" rel="noreferrer">Leave a Google Review ↗</a>
        </div>
      </div>

      <div className="contact-cards">
        <a
          href={jicChatUrl} target="_blank" rel="noopener noreferrer"
          className="contact-card"
        >
          <span>01</span>
          <small>WHATSAPP</small>
          <strong>{displayPhone(jicWhatsApp)}</strong>
          <i>↗</i>
        </a>

        <a
          href={`tel:${phone}`}
          className="contact-card"
        >
          <span>02</span>
          <small>PICKUP ENQUIRIES</small>
          <strong>{displayPhone(phone)}</strong>
          <i>↗</i>
        </a>

        <a
          href="mailto:ramayabalan08@gmail.com"
          className="contact-card"
        >
          <span>03</span>
          <small>EMAIL</small>
          <strong>ramayabalan08@gmail.com</strong>
          <i>↗</i>
        </a>
      </div>
    </section>
  );
}