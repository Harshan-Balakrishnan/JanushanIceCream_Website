"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { useShop } from "@/components/ShopProvider";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { Product } from "@/lib/catalog";
import { matchScoop, type ScoopMood } from "@/lib/scoop-match";

const moods: ReadonlyArray<{id:ScoopMood; emoji:string; label:string; detail:string}> = [
  {id:"classic",emoji:"🍦",label:"Keep it classic",detail:"Simple favourites"},
  {id:"fruit",emoji:"🥭",label:"Something fruity",detail:"Bright flavour notes"},
  {id:"chocolate",emoji:"🍫",label:"Chocolate mood",detail:"Rich menu favourites"},
  {id:"celebrate",emoji:"✨",label:"Make it special",detail:"A little celebration"},
  {id:"surprise",emoji:"🎁",label:"Surprise me",detail:"A menu pick"},
];

export default function ScoopFinder({products,live,onChoose}:{products:Product[];live:boolean;onChoose:(p:Product)=>void}) {
  const { phone } = useShop();
  const [mood,setMood] = useState<ScoopMood>("surprise");
  const reduceMotion = useReducedMotion();
  const pick = useMemo(() => matchScoop(products,mood,live),[products,mood,live]);
  return (
    <section className="jic-match" aria-labelledby="jic-match-title">
      <div className="jic-match-orbit" aria-hidden="true"><i/><i/><i/></div>
      <div className="jic-match-copy">
        <span className="jic-match-eyebrow"><span aria-hidden="true">✦</span> JANU MATCH <span className="jic-match-label">SMART MENU GUIDE</span></span>
        <h3 id="jic-match-title">Your mood.<br/><em>Your scoop.</em></h3>
        <p>Not sure what to try? Pick the kind of treat you’re craving and discover a suggestion from today’s published JIC menu.</p>
        <div className="jic-match-moods" role="group" aria-label="Select your ice cream preference">
          {moods.map(m => <button key={m.id} type="button" aria-pressed={mood===m.id} className={mood===m.id?"is-chosen":""} onClick={()=>setMood(m.id)}>
            <span className="jic-match-emoji" aria-hidden="true">{m.emoji}</span><span><strong>{m.label}</strong><small>{m.detail}</small></span>
          </button>)}
        </div>
      </div>
      <div className="jic-match-stage" aria-live="polite">
        <div className="jic-match-stage-label"><span className={live?"is-live":""} aria-hidden="true"/> {live?"PUBLISHED MENU":"MENU UNCONFIRMED"}</div>
        <AnimatePresence mode="wait">
          {pick ? <motion.div className="jic-match-pick" key={mood+":"+pick.id} initial={reduceMotion?false:{opacity:0,y:12,scale:.97}} animate={{opacity:1,y:0,scale:1}} exit={reduceMotion?{opacity:1}:{opacity:0,y:-8,scale:.99}} transition={{duration:reduceMotion?0:.32}}>
            <div className="jic-match-image"><Image src={pick.image} alt={pick.name} fill sizes="(max-width: 650px) 80vw, 300px" unoptimized={pick.image.startsWith("http")}/></div>
            <div><span className="jic-match-result-kicker">A SCOOP TO EXPLORE</span><h4>{pick.name}</h4><p>Rs. {new Intl.NumberFormat("en-LK").format(pick.price)}/- · Confirm availability with JIC</p>
              <button type="button" className="button button-primary" onClick={()=>onChoose(pick)}>Explore this treat <span aria-hidden="true">↗</span></button>
            </div>
          </motion.div>:<motion.div className="jic-match-empty" key={live?"no-match":"not-live"} initial={reduceMotion?false:{opacity:0}} animate={{opacity:1}} transition={{duration:reduceMotion?0:.2}}>
            <span aria-hidden="true">🍨</span><h4>{live?"No matching treat right now":"Let’s confirm today’s menu"}</h4>
            <p>{live?"Try another mood or explore the full menu.":"We won’t guess your price or availability while the live catalogue is unavailable."}</p>
            <a className="button button-ghost" href={`tel:${phone}`}>Ask Janushan</a>
          </motion.div>}
        </AnimatePresence>
        <p className="jic-match-note">Suggestions use published menu descriptions only, not AI-generated product claims. Confirm ingredients, allergens and stock with our team.</p>
      </div>
    </section>
  );
}
