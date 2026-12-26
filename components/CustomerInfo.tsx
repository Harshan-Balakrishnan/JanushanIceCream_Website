"use client";

import { useShop } from "@/components/ShopProvider";
import { displayPhone } from "@/lib/pickup";

export default function CustomerInfo() {
  const { phone } = useShop();
  const faqs = [
    {
      q: "Where is Janushan Ice Cream?",
      a: "You can find us at No. 256/4, Kali Kovil Lane, Nelukkulam, Vavuniya, Sri Lanka.",
    },
    {
      q: "How can I place an order?",
      a: `Call ${displayPhone(phone)} to ask about pickup. Please wait for the shop to confirm availability and a collection time.`,
    },
    {
      q: "What flavours are available?",
      a: "Our featured flavours include Strawberry, Mango, Chocolate, Vanilla and Mix Fruit. Availability can change, so call us for today's options.",
    },
    {
      q: "How can I check today's opening hours?",
      a: `Call ${displayPhone(phone)} before visiting to confirm today’s hours.`,
    },
  ];

  return (
    <section className="customer-info section" id="faq" aria-labelledby="customer-info-title">
      <div className="customer-info-head">
        <p className="section-kicker">QUICK ANSWERS</p>
        <h2 id="customer-info-title">Before you take your <em>first scoop.</em></h2>
        <p>Everything you need to know before visiting or placing a quick order.</p>
      </div>
      <div className="faq-list">
        {faqs.map((item, index) => (
          <details key={item.q} className="faq-item">
            <summary>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <strong>{item.q}</strong>
              <i aria-hidden="true">+</i>
            </summary>
            <p>{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
