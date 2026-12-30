"use client";

import HarshHero from "./HarshHero";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { useCatalogCollection } from "@/hooks/useCatalogCollection";
import { menuOrigin, hostedStagingMenu, productionMenu } from "@/lib/menu";
import { erpPreviewEnabled, useErpPreview } from "@/hooks/useErpPreview";
import { PickupEnquiry } from "@/components/PickupEnquiry";
import { useShop } from "@/components/ShopProvider";
import { defaultProducts, type Product } from "@/lib/catalog";

const TestPickup = dynamic(()=>import("./TestPickup"),{ssr:false});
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

// One small canvas only while the pointer or keyboard focus is on a card.
// Use the header's already loaded model, including the reduced-motion pose.
type Gesture = "Glance" | "Happy" | "Wink" | "Point" | "Jump" | "Present";
const browsing: Gesture[] = ["Point", "Wink", "Happy", "Present"];

function ProductGreeting({gesture}: {gesture: Gesture}) {
  const surface = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const node = surface.current;
    const source = node?.closest(".jic-list")?.querySelector("[data-harsh-hero]");
    if (!node || !source) return;
    const show = () => {
      if (source.getAttribute("data-harsh-state") === "ready") {
        source.dispatchEvent(new CustomEvent("jic-wave", { detail: { surface: node, gesture } }));
      }
    };
    const observer = new MutationObserver(show);
    observer.observe(source, {attributes:true, attributeFilter:["data-harsh-state"]});
    show();
    return () => observer.disconnect();
  }, [gesture]);
  return <canvas ref={surface} width={208} height={208} aria-hidden="true" />;
}

function Details({product, live, onClose, saved, toggle, temporary}: {
  product: Product; live: boolean; onClose: () => void; saved: boolean; toggle: () => void; temporary: boolean;
}) {
  const [celebrate, setCelebrate] = useState(false);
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
        <div className="detail-tools">
          <button type="button" aria-pressed={saved} onClick={() => { setCelebrate(!saved); toggle(); }} className="save-treat">
            <span aria-hidden="true">{saved ? "♥" : "♡"}</span> {saved ? "Saved" : "Save favourite"}
          </button>
          <span className="treat-guest" aria-hidden="true">
            <ProductGreeting gesture={availability === "sold-out" ? "Glance" : celebrate ? "Jump" : "Wink"} />
          </span>
        </div>
        <div className="save-note" role="status">{temporary ? "Favourites last for this visit only." : "Favourites are saved on this device."}</div>
        <small>{category(product)}</small>
        <h2 id="treat-title">{product.name}</h2>
        {product.nameTa && product.nameTa !== product.name && <p lang="ta">{product.nameTa}</p>}
        {product.nameSi && product.nameSi !== product.name && <p lang="si">{product.nameSi}</p>}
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

// Store only product IDs. Never cache contact details, prices or stock locally.
const favouriteKey = "jic.menu.saved.v1." + (hostedStagingMenu ? "staging" : productionMenu ? "erp-shop" : erpPreviewEnabled ? "preview" : "shop");
function readSaved(): string[] {
  const ids: unknown = JSON.parse(localStorage.getItem(favouriteKey) || "[]");
  return Array.isArray(ids) ? [...new Set(ids.filter(id => typeof id === "string"))] : [];
}

function searchText(input: string) {
  return input.normalize("NFC").toLowerCase().trim().replace(/\s+/g, " ");
}

export default function ProductUniverse({reviewBuild = false}: {reviewBuild?: boolean}) {
  const {phone} = useShop();
  const source = useCatalogCollection<Product>("products", defaultProducts);
  const {items, live, state} = useErpPreview(source.items, source.live, source.state);
  const [filter, setFilter] = useState("");
  const [query, setQuery] = useState("");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sort, setSort] = useState("featured");
  const [greeting, setGreeting] = useState<{id:string; gesture:Gesture} | null>(null);
  const turn = useRef(0);
  const [saved, setSaved] = useState<string[]>([]);
  const [savedOnly, setSavedOnly] = useState(false);
  const [temporary, setTemporary] = useState(false);
  useEffect(() => {
    function sync() {
      try { setSaved(readSaved()); } catch { setTemporary(true); }
    }
    sync();
    const update = (event: StorageEvent) => { if (!event.key || event.key === favouriteKey) sync(); };
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, []);
  function toggleSaved(id: string) {
    const next = saved.includes(id) ? saved.filter(key=>key!==id) : [...saved,id];
    setSaved(next);
    try { localStorage.setItem(favouriteKey, JSON.stringify(next)); setTemporary(false); }
    catch { setTemporary(true); }
  }
  function showAll() {
    setQuery(""); setFilter(""); setAvailableOnly(false); setSavedOnly(false); setSort("featured");
  }
  function greet(p: Product) {
    const gesture = p.availability === "sold-out" ? "Glance" : saved.includes(p.id) ? "Happy" : browsing[turn.current++ % browsing.length];
    setGreeting({id:p.id, gesture});
  }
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
  const favourites = useMemo(() => new Set(saved), [saved]);
  const savedCount = products.filter(product=>favourites.has(product.id)).length;
  const selected = products.find(p => p.id === selection);
  useEffect(() => {
    if (selection && !selected) setSelection("");
    if (filter && !categories.includes(filter)) setFilter("");
  }, [selection, selected, filter, categories]);
  const visible = useMemo(() => {
    const terms = searchText(query).split(" ").filter(Boolean);
    return products.filter(product =>
      (!savedOnly || favourites.has(product.id)) &&
      (!live || !availableOnly || product.availability === "in-stock" || product.availability === "low-stock") &&
      (!filter || category(product) === filter) && terms.every(term =>
        [product.name, product.nameTa, product.nameSi, category(product), product.eyebrow, product.blurb]
          .some(v => typeof v === "string" && searchText(v).includes(term)))
    ).sort((a,b) => {
      if (sort === "low") return a.price - b.price;
      if (sort === "high") return b.price - a.price;
      if (sort === "name") return a.name.localeCompare(b.name);
      return Number(!!b.featured)-Number(!!a.featured) || (a.sortOrder||0)-(b.sortOrder||0);
    });
  }, [filter, products, query, sort, live, availableOnly, savedOnly, favourites]);
  const loading = state === "loading" && !products.length;
  return <section className="jic-list" id="menu" aria-labelledby="menu-title">
    <div className="treat-heading">
      <div className="menu-lockup"><div><p>NELUKKULAM · VAVUNIYA</p><h1 id="menu-title">The JIC <em>menu</em></h1></div><HarshHero /></div>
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
    {hostedStagingMenu && process.env.NEXT_PUBLIC_JIC_TEST_FIREBASE_API_KEY && process.env.NEXT_PUBLIC_JIC_PICKUP_TEST === "true" &&
      <TestPickup product={live && products.length===1?products[0]:undefined} />}
    {gallery && <p className="treat-review" role="status">Photo preview · Prices and availability are hidden until the shop menu connects.</p>}
    <div className="menu-browse">
    <div role="group" aria-label="Product categories" className="treat-tabs">
      {categories.map(c => <button key={c} type="button" aria-pressed={filter === c} onClick={() => setFilter(c)}>{c || "All treats"}</button>)}
    </div>
    <div className="menu-results">
    {(savedCount > 0 || savedOnly) && <button type="button" className="saved-filter" aria-pressed={savedOnly}
      onClick={()=>setSavedOnly(!savedOnly)}><span aria-hidden="true">♥</span> Favourites ({savedCount})</button>}
    {visible.length>0 && (filter || query || availableOnly || savedOnly || sort!=="featured") &&
      <button className="clear-menu" type="button" onClick={showAll}>Reset</button>}
    <p className="treat-count" role="status">{loading ? "Loading the menu…" : products.length ?
      visible.length+" of "+products.length+(products.length===1?" treat":" treats") : live ? "No treats published yet" : "Menu temporarily unavailable"}</p>
    {live && products.length > 0 && <label className="stock-filter"><input type="checkbox" checked={availableOnly} onChange={event=>setAvailableOnly(event.target.checked)} /> In stock only</label>}
    </div>
    </div>
    {visible.length > 0 ? <div className="treat-grid" data-results={visible.length}>
      {visible.map(p => <button type="button" className="treat"
        onPointerEnter={e=>{ if(e.pointerType !== "touch") greet(p); }}
        onPointerLeave={()=>setGreeting(current=>current?.id===p.id ? null : current)}
        onFocus={event=>{ if(event.currentTarget.matches(":focus-visible")) greet(p); }}
        onBlur={()=>setGreeting(current=>current?.id===p.id ? null : current)}
        onPointerMove={event=>{
          if(event.pointerType!=="mouse" || visible.length === 1)return;
          const card=event.currentTarget, box=card.getBoundingClientRect();
          card.style.setProperty("--yaw", ((event.clientX-box.left)/box.width*10-5)+"deg");
          card.style.setProperty("--pitch", (5-(event.clientY-box.top)/box.height*10)+"deg");
        }} key={p.id} aria-haspopup="dialog" onClick={()=>{setGreeting(null);setSelection(p.id);}}>
        <ProductPhoto product={p} large={visible.length === 1} />
        <span className="treat-meta">
          <span className="treat-label">
            <small>{favourites.has(p.id) && <span className="saved-heart" aria-label="Saved">♥ </span>}{category(p)}</small>
            <span className="treat-guest" aria-hidden="true">
              {!selection && greeting?.id===p.id && <ProductGreeting gesture={greeting.gesture} />}
            </span>
          </span>
          <strong>{p.name}</strong>
          {visible.length === 1 && <>
            {p.nameTa && p.nameTa !== p.name && <span lang="ta">{p.nameTa}</span>}
            {p.nameSi && p.nameSi !== p.name && <span lang="si">{p.nameSi}</span>}
          </>}
          <span className="treat-price">{live ? "Rs. "+money.format(p.price) : "Price on enquiry"}</span>
          {!gallery && <span className="treat-status" data-stock={live ? p.availability : undefined}>{stock(live ? p.availability : undefined)}</span>}
          {visible.length === 1 && <span className="treat-view">View details <span aria-hidden="true">→</span></span>}
        </span>
        <span className="treat-more" aria-hidden="true">↗</span>
      </button>)}
    </div> : loading ? <div className="treat-grid" aria-hidden="true">{[1,2,3,4].map(i=><div key={i} className="treat-placeholder"/>)}</div> :
      <div className="treat-empty">{products.length ? <>
        <p>{savedOnly && !savedCount ? "Open a product and tap Save favourite to keep it here." : "Try a different name or clear your filters."}</p>
        <button type="button" onClick={showAll}>Show all products</button>
      </> : <>
        <p>{live ? "Call the shop to ask what’s available today." : "We couldn’t confirm the latest menu. Please try again or call the shop."}</p>
        {!live && <button type="button" onClick={()=>window.location.reload()}>Try again</button>}
        {!hostedStagingMenu && <a href={"tel:"+phone}>Call the shop</a>}
      </>}</div>}
    {visible.length>0 && !hostedStagingMenu && <p className="treat-foot">Collect at Nelukkulam. Please confirm your order with the shop before you travel.</p>}
    {selected && <Details key={selected.id} product={selected} live={live} saved={favourites.has(selected.id)}
      temporary={temporary} toggle={()=>toggleSaved(selected.id)} onClose={()=>setSelection("")} />}
  </section>;
}
