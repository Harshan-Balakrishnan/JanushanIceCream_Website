"use client";

import ErpPromotionRibbon from "@/components/ErpPromotionRibbon";
import { createPortal } from "react-dom";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { useCatalogCollection } from "@/hooks/useCatalogCollection";
import type { Promotion } from "@/lib/catalog";

import { isPromotionLive, promotionBoundary } from "@/lib/promotion-window";

function formatPromotionDate(value?: string) {
  if (!value) return "";
  const date = new Date(promotionBoundary(value));
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-LK", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Colombo",
  }).format(date);
}

function StarTrail({children}: {children: React.ReactNode}) {
  const [found, setFound] = useState<string[]>([]);
  const places = [["home","intro"],["discover","pickup"],["locations","shop map"]];
  const missing = places.find(([id]) => !found.includes(id));
  return <>
    {places.map(([id,label]) => {
      const place = document.getElementById(id);
      if (!place || found.includes(id)) return null;
      return createPortal(<button className="jic-find" aria-label={"Collect gold star at " + label}
        onClick={() => setFound(all => all.includes(id) ? all : [...all,id])}>★</button>,place,id);
    })}
    <p role="status">{missing ? <>Find Harsh’s golden stars · {found.length}/3 · <a href={"#"+missing[0]}>Look near the {missing[1]}</a></> : "All three found! Copy your code for JIC."}</p>
    {!missing && children}
  </>;
}

export default function PromotionRibbon() {
  return process.env.NEXT_PUBLIC_JIC_ERP_PROMOTION_URL ? <ErpPromotionRibbon /> : <LegacyPromotionRibbon />;
}

function LegacyPromotionRibbon() {
  const { items } = useCatalogCollection<Promotion>("promotions", []);
  const [now, setNow] = useState<number | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const [paused, setPaused] = useState(false);

  const livePromotions = useMemo(
    () =>
      items
        .filter((promotion) => now !== null && isPromotionLive(promotion, now))
        .sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0)),
    [items, now]
  );

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setActiveIndex((current) =>
      livePromotions.length
        ? Math.min(current, livePromotions.length - 1)
        : 0
    );
    setCopied(false);
  }, [livePromotions.length]);

  useEffect(() => {
    if (livePromotions.length < 2 || paused || livePromotions[activeIndex]?.codeDisplay === "hunt") return;

    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % livePromotions.length);
    }, 7000);

    return () => window.clearInterval(timer);
  }, [livePromotions, activeIndex, paused]);

  if (now === null || !livePromotions.length) return null;

  const p = livePromotions[Math.min(activeIndex, livePromotions.length - 1)];
  const promoCode = p.promoCode?.trim();
  const badge = p.badge?.trim() || "SPECIAL OFFER";
  const offerText = p.offerText?.trim();
  const terms = p.terms?.trim();
  const startLabel = formatPromotionDate(p.startDate);
  const endLabel = formatPromotionDate(p.endDate);

  async function copyPromoCode() {
    if (!promoCode) return;
    try {
      await navigator.clipboard.writeText(promoCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function goTo(index: number) {
    setActiveIndex(index);
    setCopied(false);
  }

  const reward = (

            <div className="promo-code-card" aria-label="Promotion promo code">
              <div>
                <small>USE PROMO CODE</small>
                <strong>{promoCode}</strong>
              </div>
              <button
                type="button"
                className="promo-code-copy"
                onClick={() => void copyPromoCode()}
                aria-label={copied ? "Promo code copied" : "Copy promo code"}
              >
                <span aria-hidden="true">{copied ? "✓" : "⧉"}</span>
                {copied ? "Copied" : "Copy"}
              </button>
            </div>

  );
  return (
    <section
      className="promo-ribbon section"
      id="promotions"
      aria-labelledby="promo-heading"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="promo-ribbon-inner">
        <div className="promo-copy" aria-live="polite">
          <span className="promo-kicker">{badge}</span>

          <h2 id="promo-heading">
            <span className="promo-heading-accent">{p.title}</span>
            <span className="promo-heading-script">
              Sweet Moments for Everyone! <b aria-hidden="true">♥</b>
            </span>
          </h2>

          {offerText && <div className="promo-offer-text">{offerText}</div>}

          <p>{p.description}</p>

          {promoCode && (p.codeDisplay === "hunt" ?
            <StarTrail key={p.id + promoCode}>{reward}</StarTrail> : reward)}

          {(startLabel || endLabel) && (
            <p className="promo-validity">
              {startLabel && endLabel
                ? <>Valid from <strong>{startLabel}</strong> to <strong>{endLabel}</strong></>
                : endLabel
                  ? <>Valid until <strong>{endLabel}</strong></>
                  : <>Available from <strong>{startLabel}</strong></>}
            </p>
          )}

          {p.cta && (
            <a
              className="button button-primary promo-cta"
              href={p.ctaUrl?.trim() || "/menu"}
            >
              {p.cta}
              <span aria-hidden="true">→</span>
            </a>
          )}

          {terms && <p className="promo-terms">{terms}</p>}

          <div className="promo-benefits" aria-label="Promotion highlights">
            <span><b aria-hidden="true">✦</b><small>Special Offers</small></span>
            <i aria-hidden="true" />
            <span><b aria-hidden="true">☆</b><small>Seasonal Treats</small></span>
            <i aria-hidden="true" />
            <span><b aria-hidden="true">♧</b><small>Sweet Surprises</small></span>
          </div>

          {livePromotions.length > 1 && (
            <div className="promo-carousel-controls" aria-label="Promotion selection">
              <button
                type="button"
                onClick={() => goTo((activeIndex - 1 + livePromotions.length) % livePromotions.length)}
                aria-label="Previous promotion"
              >
                ←
              </button>

              <div className="promo-dots">
                {livePromotions.map((promotion, index) => (
                  <button
                    key={promotion.id}
                    type="button"
                    className={index === activeIndex ? "is-active" : ""}
                    onClick={() => goTo(index)}
                    aria-label={"Show promotion " + (index + 1)}
                    aria-current={index === activeIndex ? "true" : undefined}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={() => goTo((activeIndex + 1) % livePromotions.length)}
                aria-label="Next promotion"
              >
                →
              </button>
            </div>
          )}
        </div>

        <div className="promo-mascot-stage">
          <span className="promo-mascot-aura" aria-hidden="true" />
          <span className="promo-mascot-spark spark-one" aria-hidden="true">✦</span>
          <span className="promo-mascot-spark spark-two" aria-hidden="true">✦</span>
          <span className="promo-mascot-spark spark-three" aria-hidden="true">✦</span>
          <Image
            className="promo-mascot"
            src="/brand/mascot-promo.png"
            alt="Harsh mascot presenting the Janushan Ice Cream promotion board"
            width={1374}
            height={1145}
          />
          <span className="promo-mascot-caption" aria-hidden="true">
            Stay tuned for more sweet surprises!
          </span>
        </div>
      </div>
    </section>
  );
}
