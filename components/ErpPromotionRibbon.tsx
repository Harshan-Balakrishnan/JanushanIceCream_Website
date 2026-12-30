"use client";
import { useEffect, useState } from "react";
import { parsePromotionSnapshot, type PromotionLanguage, type PromotionSnapshot } from "@/lib/promotion-publication";

const languages = { en: "English", ta: "தமிழ்", si: "සිංහල" } as const;
const labels = {
  en: { language: "Campaign language", play: "Play Harsh's matching game", reset: "Play again", done: "All matched!", close: "Close game", tile: "Tile" },
  ta: { language: "மொழி", play: "ஹர்ஷின் பொருத்தும் விளையாட்டு", reset: "மீண்டும் விளையாடு", done: "அனைத்தும் பொருந்தின!", close: "மூடு", tile: "அட்டை" },
  si: { language: "භාෂාව", play: "හර්ෂ්ගේ ගැළපීමේ ක්‍රීඩාව", reset: "නැවත ක්‍රීඩා කරන්න", done: "සියල්ල ගැළපේ!", close: "වසන්න", tile: "කාඩ්පත" },
};
const icons = ["🍦", "🍓", "🍫", "🍨"];
function freshDeck() {
  const out = [...icons, ...icons];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
function MatchingGame({language}: {language: PromotionLanguage}) {
  const l = labels[language];
  const [deck, setDeck] = useState<string[]>(freshDeck);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matches, setMatches] = useState<number[]>([]);
  useEffect(() => {
    if (flipped.length !== 2) return;
    const [a,b] = flipped;
    const timer = window.setTimeout(() => {
      if (deck[a] === deck[b]) setMatches(m => [...m, a, b]);
      setFlipped([]);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [flipped, deck]);
  return <div style={{marginTop:"1rem"}}>
    <div style={{display:"grid",gridTemplateColumns:"repeat(4,minmax(0,1fr))",gap:".5rem"}}>
      {deck.map((icon,i) => {
        const open = flipped.includes(i) || matches.includes(i);
        return <button key={i} type="button" disabled={open || flipped.length===2}
          onClick={() => setFlipped(f => [...f,i])} aria-label={l.tile+" "+(i+1)+(open?" "+icon:"")}
          style={{minHeight:48,border:"1px solid #00008b",borderRadius:12,background:"white",color:"#00008b",fontSize:"1.4rem"}}>{open?icon:"?"}</button>;
      })}
    </div>
    <p role="status">{matches.length===deck.length?l.done:matches.length/2+" / "+deck.length/2}</p>
    <button type="button" className="promo-code-copy" onClick={() => {setFlipped([]);setMatches([]);setDeck(freshDeck());}}>{l.reset}</button>
  </div>;
}

export default function ErpPromotionRibbon() {
  const [snapshot,setSnapshot] = useState<PromotionSnapshot|null>(null);
  const [language,setLanguage] = useState<PromotionLanguage>("en");
  const [playing,setPlaying] = useState(false);
  useEffect(() => {
    let url: URL;
    try {
      url = new URL(process.env.NEXT_PUBLIC_JIC_ERP_PROMOTION_URL || "");
      const local = process.env.NODE_ENV === "development" && url.origin === "http://127.0.0.1:8790";
      if ((!local && url.protocol !== "https:") || url.username || url.password || url.search || url.hash || url.pathname !== "/api/public/promotion.php") return;
    } catch { return; }
    let stopped = false;
    let request: AbortController | null = null;
    let expiration: number | undefined;
    async function refresh() {
      if (stopped || request) return;
      const controller = new AbortController();
      request = controller;
      const timeout = window.setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(url, { signal:controller.signal, cache:"no-store", credentials:"omit", redirect:"error", headers:{Accept:"application/json"} });
        const next = response.ok ? parsePromotionSnapshot(await response.json()) : null;
        if (stopped) return;
        setSnapshot(next);
        if (!next?.funZone) setPlaying(false);
        window.clearTimeout(expiration);
        if (next) expiration=window.setTimeout(() => {setSnapshot(null);setPlaying(false);}, Math.max(0,next.expiresAt-Date.now()));
      } catch {
        if (!stopped) {setSnapshot(null);setPlaying(false);}
      } finally {
        window.clearTimeout(timeout);
        request=null;
      }
    }
    void refresh();
    const timer=window.setInterval(() => void refresh(),30000);
    return () => {stopped=true;request?.abort();window.clearInterval(timer);window.clearTimeout(expiration);};
  }, []);
  if (!snapshot?.campaign) return null;
  const l=labels[language];
  return <section className="promo-ribbon section" id="promotions" aria-labelledby="erp-promo-heading">
    <div className="promo-ribbon-inner"><div className="promo-copy" lang={language}>
      <label>{l.language} <select value={language} onChange={e => setLanguage(e.target.value as PromotionLanguage)}>
        {Object.entries(languages).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <h2 id="erp-promo-heading"><span className="promo-heading-accent">{snapshot.campaign.title[language]}</span></h2>
      <p>{snapshot.campaign.message[language]}</p>
      {snapshot.funZone && <><button type="button" className="promo-code-copy" aria-expanded={playing} onClick={() => setPlaying(v=>!v)}>{playing?l.close:l.play}</button>{playing && <MatchingGame language={language}/>}</>}
    </div></div>
  </section>;
}
