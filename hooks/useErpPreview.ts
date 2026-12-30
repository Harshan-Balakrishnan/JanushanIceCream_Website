"use client";
import { useEffect, useMemo, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db, firebaseConfigured } from "@/lib/firebase";
import { projectWebsiteProducts } from "../contracts/publication-v1.cjs";
import { defaultProducts, type Product } from "@/lib/catalog";
import { menuOrigin, readMenu, hostedStagingMenu, productionMenuRequested, productionMenu } from "@/lib/menu";
import { readBoundedJson } from "@/lib/bounded-json.mjs";

type State = "loading" | "live" | "unavailable" | "unconfigured";
const legacyPreviewSetting = process.env.NEXT_PUBLIC_JIC_ERP_PREVIEW;
const legacyPreviewEnabled = legacyPreviewSetting === "true";
const apiPreviewEnabled = process.env.NEXT_PUBLIC_JIC_ERP_API_PREVIEW === "true";
const previewConfigConflict = (legacyPreviewEnabled && apiPreviewEnabled) || (productionMenuRequested && (!productionMenu || legacyPreviewEnabled || apiPreviewEnabled));
export const erpPreviewEnabled = legacyPreviewEnabled || apiPreviewEnabled || productionMenuRequested;

function catalogueEndpoint(): string | null {
  const raw = process.env.NEXT_PUBLIC_JIC_ERP_API_BASE_URL?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    const secure = url.protocol === "https:";
    const localDevelopment = process.env.NODE_ENV !== "production" &&
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname);
    if ((!secure && !localDevelopment) || url.username || url.password || url.search || url.hash ||
        (url.pathname !== "" && url.pathname !== "/")) return null;
    return `${url.origin}/api/public/catalogue.php`;
  } catch {
    return null;
  }
}

export function useErpPreview(editorial: Product[], editorialLive: boolean, editorialState: State) {
  const [publication,setPublication] = useState<unknown>(null);
  const [state,setState] = useState<State>("loading");
  const [now,setNow] = useState(Date.now);

  useEffect(() => {
    if (previewConfigConflict) {
      setPublication(null);
      setState("unconfigured");
      return;
    }
    if (apiPreviewEnabled || menuOrigin) {
      const endpoint = menuOrigin ? menuOrigin + "/api/public/menu.php?channel=website" : catalogueEndpoint();
      if (!endpoint) {
        setPublication(null);
        setState("unconfigured");
        return;
      }

      let disposed = false;
      let inFlight = false;
      let activeController: AbortController | null = null;

      const refresh = async () => {
        if (disposed || inFlight || document.hidden) return;
        inFlight = true;
        const controller = new AbortController();
        activeController = controller;
        const timeout = window.setTimeout(() => controller.abort(), 8_000);
        try {
          const response = await fetch(endpoint, {
            method: "GET",
            headers: { Accept: "application/json" },
            credentials: hostedStagingMenu ? "same-origin" : "omit",
            cache: "no-store",
            redirect: "error",
            signal: controller.signal,
          });
          if (!response.ok) throw new Error("ERP catalogue unavailable.");
          const contentType = (response.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
          if (contentType !== "application/json") throw new Error("ERP catalogue returned an unsupported response.");
          const parsed = await readBoundedJson(response);
          if (!disposed) {
            setPublication(parsed);
            setState("live");
            setNow(Date.now());
          }
        } catch {
          if (!disposed) {
            setPublication(null);
            setState("unavailable");
          }
        } finally {
          window.clearTimeout(timeout);
          if (activeController === controller) activeController = null;
          inFlight = false;
        }
      };

      void refresh();
      document.addEventListener("visibilitychange", refresh);
      window.addEventListener("online", refresh);
      const poll = window.setInterval(() => { void refresh(); }, menuOrigin ? 15_000 : 60_000);
      const freshness = window.setInterval(() => setNow(Date.now()), 15_000);
      return () => {
        disposed = true;
        activeController?.abort();
        document.removeEventListener("visibilitychange", refresh);
        window.removeEventListener("online", refresh);
        window.clearInterval(poll);
        window.clearInterval(freshness);
      };
    }

    if (!legacyPreviewEnabled) return;
    if (!firebaseConfigured || !db) {setState("unconfigured");return;}
    const timer=window.setInterval(()=>setNow(Date.now()),15_000);
    const unsubscribe=onSnapshot(doc(db,"catalogue_publication","current"),{includeMetadataChanges:true}, snap=>{
      setNow(Date.now());
      if(!snap.exists()||snap.metadata.fromCache||snap.metadata.hasPendingWrites){
        setPublication(null);setState("unavailable");return;
      }
      setPublication(snap.data());setState("live");
    },()=>{setPublication(null);setState("unavailable");});
    return ()=>{window.clearInterval(timer);unsubscribe();};
  }, []);

  return useMemo(() => {
    if (previewConfigConflict) {
      return {items:[] as Product[],live:false,state:"unconfigured" as const};
    }
    if (menuOrigin) {
      if (state !== "live") return {items: [] as Product[],live:false,state};
      try { return {items:readMenu(publication,menuOrigin),live:true,state:"live" as const}; }
      catch { return {items:[] as Product[],live:false,state:"unavailable" as const}; }
    }
    if (apiPreviewEnabled) {
      if (state !== "live") {
        return {items:[] as Product[],live:false,state:state==="loading"?"loading":state==="unconfigured"?"unconfigured":"unavailable"} as const;
      }
      // The ERP API owns the current name, price and availability. Local/Firebase
      // editorial records supply presentation-only imagery and descriptions.
      const editorialForDisplay = editorial.length ? editorial : defaultProducts;
      try {
        return {items:projectWebsiteProducts(editorialForDisplay,publication,now),live:true,state:"live" as const};
      } catch {
        return {items:[] as Product[],live:false,state:"unavailable" as const};
      }
    }
    if (!legacyPreviewEnabled) return {items:editorial,live:editorialLive,state:editorialState};
    if (!editorialLive || state!=="live") return {items:[] as Product[],live:false,state:state==="loading"?"loading":state==="unconfigured"?"unconfigured":"unavailable"} as const;
    try {return {items:projectWebsiteProducts(editorial,publication,now),live:true,state:"live" as const};}
    catch {return {items:[] as Product[],live:false,state:"unavailable" as const};}
  },[editorial,editorialLive,editorialState,publication,state,now]);
}
