"use client";

import { useState } from "react";
import { useShop } from "@/components/ShopProvider";
import { displayPhone, enquiryUrl, jicChatUrl, jicWhatsApp } from "@/lib/pickup";

export function PickupEnquiry({ name, available, soldOut }: {
  name: string; available: boolean; soldOut: boolean;
}) {
  const { phone, notice, restricted } = useShop();
  const [quantity, setQuantity] = useState(1);
  const canChooseQuantity = available && !restricted && !soldOut;
  // Contact is not checkout. Keep the approved WhatsApp destination even when stock is unknown.
  const link = enquiryUrl(jicWhatsApp, name, canChooseQuantity ? quantity : 1) ?? jicChatUrl;
  return (
    <div className="pickup-enquiry">
      {canChooseQuantity && (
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
        <a className="button button-primary" href={link} target="_blank" rel="noopener noreferrer">Ask on WhatsApp ↗</a>
        <a className="button button-ghost" href={`tel:${phone}`}>Call {displayPhone(phone)}</a>
      </div>
      <small className="modal-order-note">
        {soldOut ? "Sold out. Contact the shop to ask when it will be back." :
          notice?.state === "paused" ? "Shop pickup is paused. Contact JIC about an existing collection." :
          "Review the draft in WhatsApp before sending. The shop confirms availability, price and collection time."}
      </small>
    </div>
  );
}
