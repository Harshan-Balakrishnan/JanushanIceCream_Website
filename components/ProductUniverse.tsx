"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { useCatalogCollection } from "@/hooks/useCatalogCollection";
import { menuOrigin, hostedStagingMenu } from "@/lib/menu";
import { erpPreviewEnabled, useErpPreview } from "@/hooks/useErpPreview";
import { PickupEnquiry } from "@/components/PickupEnquiry";
import { useShop } from "@/components/ShopProvider";
import { defaultProducts, type Product } from "@/lib/catalog";

const money = new Intl.NumberFormat("en-LK", { maximumFractionDigits: 2 });
function category(p: Product) {
  if (typeof p.menuCategory === "string" && p.menuCategory.trim()) return p.menuCategory.trim();
  const text = p.name.toLowerCase();
  if (/popsicle|ice pop|ice chock|chock/.test(text)) return "Ice pops & chock";
  if (/cone|waffle/.test(text)) return "Cones & waffles";
  if (/special|mega/.test(text)) return "Specials";
  if (/cup|ml|litre|liter|kg/.test(text)) return "Cups & tubs";
  return "Other";
}
function stock(value: Product["availability"]) {
  switch (value) {
    case "in-stock": return "In stock";
    case "low-stock": return "Limited today";
    case "sold-out": return "Sold out";
    default: return "Check with the shop";
  }
}
function ProductPhoto({ product, large = false }: { product: Product; large?: boolean }) {
  const [failed, setFailed] = useState("");
  const src = typeof product.image === "string" ? product.image.trim() : "";
  const safe = /^(?:\/(?!\/)|https:\/\/)/i.test(src) ||
    (process.env.NODE_ENV === "development" && src.startsWith("http://127.0.0.1:8790/api/public/menu.php?"));
  const fallback = !safe || src === failed || src === "/brand/janushan-logo.png";
  return <span className="treat-photo" data-fallback={fallback}>
    <Image src={fallback ? "/brand/janushan-logo.png" : src} alt="" fill
      sizes={large ? "(max-width: 660px) 90vw, 440px" : "(max-width: 700px) 45vw, (max-width: 1200px) 32vw, 310px"}
      unoptimized={!fallback && (/^https?:/i.test(src) || src.startsWith("/api/jic-staging/"))}
      onError={() => { if (!fallback) setFailed(src); }} />
  </span>;
}

function Details({product, live, onClose}: {product: Product; live: boolean; onClose: () => void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const firstPrice = useRef(product.price);
  const availability = live ? product.availability : undefined;
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    node.showModal();
    return () => {
      document.body.style.overflow = original;
      node.close();
    };
  }, []);
  return <dialog className="treat-info" ref={dialog} aria-labelledby="treat-title"
    onCancel={onClose} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="treat-content">
      <button type="button" className="treat-close" onClick={onClose} aria-label="Close product details">×</button>
      <ProductPhoto product={product} large />
      <div className="treat-copy">
        <small>{category(product)}</small>
        <h2 id="treat-title">{product.name}</h2>
        <div role="status">
          <strong>{live ? "Rs. " + money.format(product.price) : "Price on enquiry"}</strong>
          <span>{stock(availability)}</span>
          {live && firstPrice.current !== product.price && <p>The price changed while you were looking. The latest price is shown.</p>}
        </div>
        {typeof product.blurb === "string" && <p>{product.blurb}</p>}
        {live && !hostedStagingMenu && <PickupEnquiry name={product.name} available={availability === "in-stock" || availability === "low-stock"}
          soldOut={availability === "sold-out"} />}
      </div>
    </div>
  </dialog>;
}

export default function ProductUniverse({reviewBuild = false}: {reviewBuild?: boolean}) {
  const {phone} = useShop();
  const source = useCatalogCollection<Product>("products", defaultProducts);
  const {items, live, state} = useErpPreview(source.items, source.live, source.state);
  const [filter, setFilter] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("featured");
  const [selection, setSelection] = useState("");
  // A Vercel review build may have no shop credentials. Never replace a published
  // menu (including an empty menu) or display an illustration in an ERP session.
  const [confirmed, setConfirmed] = useState(false);
  useEffect(() => { if (live) setConfirmed(true); }, [live]);
  const gallery = reviewBuild && !menuOrigin && !erpPreviewEnabled && !live && !confirmed && items.length === 0;
  const catalogue = gallery ? defaultProducts : items;
  const products = useMemo(() => catalogue.filter(p => p && p.active !== false &&
    typeof p.name === "string" && p.name.trim() && Number.isFinite(p.price) && p.price >= 0), [catalogue]);
  const categories = useMemo(() => ["", ...new Set(products.map(category))], [products]);
  const selected = products.find(p => p.id === selection);
  useEffect(() => {
    if (selection && !selected) setSelection("");
    if (filter && !categories.includes(filter)) setFilter("");
  }, [selection, selected, filter, categories]);
  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return products.filter(product =>
      (!filter || category(product) === filter) && (!term ||
        [product.name, product.nameTa, product.nameSi, category(product), product.eyebrow, product.blurb]
          .some(v => typeof v === "string" && v.toLowerCase().includes(term)))
    ).sort((a,b) => {
      if (sort === "low") return a.price - b.price;
      if (sort === "high") return b.price - a.price;
      if (sort === "name") return a.name.localeCompare(b.name);
      return Number(!!b.featured)-Number(!!a.featured) || (a.sortOrder||0)-(b.sortOrder||0);
    });
  }, [filter, products, query, sort]);
  const loading = state === "loading" && !products.length;
  return <section className="jic-list" id="menu" aria-labelledby="menu-title">
    <div className="sundae-sky" aria-hidden="true">
      <div className="cone-orbit">
        <svg className="harsh-greeting" viewBox="0 0 180 192" fill="url(#jic-cream)" stroke="#071438" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
        <defs>
          <radialGradient id="jic-cream" cx=".37" cy=".27" r=".8"><stop stopColor="#fff"/><stop offset=".65" stopColor="#fff5df"/><stop offset="1" stopColor="#efae58"/></radialGradient>
          <linearGradient id="jic-waffle"><stop stopColor="#b86013"/><stop offset=".44" stopColor="#ffcf6a"/><stop offset="1" stopColor="#dc781b"/></linearGradient>
          <pattern id="jic-check" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M0 0L16 16M0 16L16 0" stroke="#a95518" strokeWidth="1.5"/></pattern>
        </defs>
        <ellipse cx="86" cy="184" rx="52" ry="5" fill="#001446" opacity=".4" stroke="none"/>
        <g><path d="M75 140L61 170H47L60 132M95 138L109 169H123L107 133"/>
        {[0,1].map(i=><g key={i} transform={i?"translate(170 0) scale(-1 1)":""}><path d="M67 162Q48 153 32 170Q21 189 68 181Z" fill="#104abb"/><path d="M32 170Q44 162 51 179L29 178Z"/><path d="M29 177Q49 181 68 175L69 182Q23 190 29 177Z" fill="white"/><path d="M48 163L57 174" stroke="#ed193d" strokeWidth="6"/></g>)}</g>
        <path d="M47 101Q23 116 34 132Q46 144 53 129L45 121L58 114Z"/>
        <g className="harsh-wave"><path d="M116 108Q146 110 148 86L162 88Q159 128 117 124Z"/>
        <path d="M149 94Q140 89 137 79Q135 71 144 75L147 78L145 62Q148 56 152 63L155 73L158 56Q163 52 165 59L164 73L172 64Q179 63 176 71L170 81Q178 80 175 87Q166 100 149 94Z"/></g>
        <path d="M43 98L85 163L127 98Z" fill="url(#jic-waffle)"/><path d="M43 98L85 163L127 98Z" fill="url(#jic-check)"/>
        <path d="M36 91Q85 107 131 89Q131 113 85 122Q39 113 36 91Z" fill="#0a39a6"/>
        <path d="M113 101Q135 93 139 106Q133 116 119 111Q118 126 105 130Q101 113 113 101Z" fill="#ec1538"/>
        <g className="harsh-head">
        <path d="M35 84Q19 69 39 51Q34 32 74 25Q92 21 93 14Q80 23 79 15Q83 1 103 5Q123 9 115 33Q136 39 130 55Q150 70 133 87Q133 108 116 97Q88 110 57 98Q40 111 35 84Z"/>
        <path d="M115 33Q110 51 91 44Q82 39 91 34M39 51Q50 42 64 43" fill="none"/>
        {[60,107].map(x=><g key={x}><path d={`M${x-8} 54q8 -7 15 -2`} fill="none"/><g className="harsh-eye"><ellipse cx={x} cy="67" rx="9" ry="12" fill="white"/><ellipse cx={x+1} cy="68" rx="6" ry="9" fill="#164bba"/><circle cx={x+3} cy="64" r="3" fill="white" stroke="none"/></g><ellipse cx={x+(x===60?-9:9)} cy="81" rx="7" ry="3.6" fill="#ff9283" stroke="none"/></g>)}
        <path d="M70 81Q84 87 98 80Q85 107 70 81Z" fill="#aa0c25"/><path d="M80 90Q84 87 89 90" stroke="#ff7167"/>
        </g></svg>{Array.from({length:16},(_,i)=><b key={i} style={{transform:"rotateY("+i*22.5+"deg) translateZ(112px) rotate("+i*29+"deg)"}} />)}
      </div>
    </div>
    <div className="treat-heading">
      <div><p>NELUKKULAM · VAVUNIYA</p><h1 id="menu-title">The JIC <em>menu</em></h1></div>
      <div className="treat-tools">
        <label className="treat-search">
          <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
          <input aria-label="Search products" type="search" placeholder="Search the menu" autoComplete="off"
            value={query} onChange={e => setQuery(e.target.value)} />
        </label>
        <select aria-label="Sort products" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="featured">Featured</option>
          {live && <><option value="low">Lowest price</option><option value="high">Highest price</option></>}
          <option value="name">Name A–Z</option>
        </select>
      </div>
    </div>
    {hostedStagingMenu && <p className="treat-review" role="status">PRIVATE STAGING · Synthetic ERP menu, no real orders or travel.</p>}
    {gallery && <p className="treat-review" role="status">Photo preview · Prices and availability are hidden until the shop menu connects.</p>}
    <div role="group" aria-label="Product categories" className="treat-tabs">
      {categories.map(c => <button key={c} type="button" aria-pressed={filter === c} onClick={() => setFilter(c)}>{c || "All treats"}</button>)}
    </div>
    <p className="treat-count" role="status">{loading ? "Loading the menu…" : products.length ?
      visible.length+" of "+products.length+" treats" : live ? "No treats published yet" : "Menu temporarily unavailable"}</p>
    {visible.length > 0 ? <div className="treat-grid">
      {visible.map(p => <button type="button" className="treat" onPointerMove={event=>{
          if(event.pointerType!=="mouse")return;
          const card=event.currentTarget, box=card.getBoundingClientRect();
          card.style.setProperty("--yaw", ((event.clientX-box.left)/box.width*10-5)+"deg");
          card.style.setProperty("--pitch", (5-(event.clientY-box.top)/box.height*10)+"deg");
        }} key={p.id} aria-haspopup="dialog" onClick={()=>setSelection(p.id)}>
        <ProductPhoto product={p} />
        <span className="treat-meta">
          <small>{category(p)}</small>
          <strong>{p.name}</strong>
          <span className="treat-price">{live ? "Rs. "+money.format(p.price) : "Price on enquiry"}</span>
          {!gallery && <span className="treat-status" data-stock={live ? p.availability : undefined}>{stock(live ? p.availability : undefined)}</span>}
        </span>
        <span className="treat-more" aria-hidden="true">↗</span>
      </button>)}
    </div> : loading ? <div className="treat-grid" aria-hidden="true">{[1,2,3,4].map(i=><div key={i} className="treat-placeholder"/>)}</div> :
      <div className="treat-empty">{products.length ? <>
        <p>Try a different name or category.</p>
        <button type="button" onClick={()=>{setFilter("");setQuery("");setSort("featured");}}>Show all products</button>
      </> : <>
        <p>{live ? "Call the shop to ask what’s available today." : "We couldn’t confirm the latest menu. Please try again or call the shop."}</p>
        {!live && <button type="button" onClick={()=>window.location.reload()}>Try again</button>}
        {!hostedStagingMenu && <a href={"tel:"+phone}>Call the shop</a>}
      </>}</div>}
    {visible.length>0 && !hostedStagingMenu && <p className="treat-foot">Collect at Nelukkulam. Please confirm your order with the shop before you travel.</p>}
    {selected && <Details key={selected.id} product={selected} live={live} onClose={()=>setSelection("")} />}
  </section>;
}
