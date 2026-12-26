"use client";

import { useState } from "react";
import { useShop } from "@/components/ShopProvider";
import { displayPhone, enquiryUrl } from "@/lib/pickup";

export function PickupEnquiry({ name, available, soldOut }: {
  name: string; available: boolean; soldOut: boolean;
}) {
  const { phone, whatsapp, notice, restricted } = useShop();
  const [quantity, setQuantity] = useState(1);
  const link = available && !restricted && !soldOut ? enquiryUrl(whatsapp, name, quantity) : null;
  return (
    <div className="pickup-enquiry">
      {link && (
        <div className="pickup-quantity" role="group" aria-label="Enquiry quantity">
          <span>Quantity</span>
          <button type="button" aria-label="Decrease quantity" disabled={quantity === 1}
            onClick={() => setQuantity(n => Math.max(1, n - 1))}>−</button>
          <output aria-live="polite">{quantity}</output>
          <button type="button" aria-label="Increase quantity" disabled={quantity === 50}
            onClick={() => setQuantity(n => Math.min(50, n + 1))}>+</button>
        </div>
      )}
      <div className="modal-actions">
        {link && <a className="button button-primary" href={link} target="_blank" rel="noopener noreferrer">Ask on WhatsApp ↗</a>}
        <a className={link ? "button button-ghost" : "button button-primary"} href={`tel:${phone}`}>Call {displayPhone(phone)}</a>
      </div>
      <small className="modal-order-note">
        {soldOut ? "Sold out. Call to ask when it will be back." :
          notice?.state === "paused" ? "Shop pickup is paused. Call about an existing collection." :
          link ? "Review the draft in WhatsApp before sending. The shop will confirm availability, price and collection time." :
          "Call the shop to confirm availability, price and a collection time."}
      </small>
    </div>
  );
}
