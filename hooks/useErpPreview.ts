"use client";
import { useEffect, useMemo, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db, firebaseConfigured } from "@/lib/firebase";
import { projectWebsiteProducts } from "../contracts/publication-v1.cjs";
import type { Product } from "@/lib/catalog";

type State = "loading" | "live" | "unavailable" | "unconfigured";
const previewSetting = process.env.NEXT_PUBLIC_JIC_ERP_PREVIEW;
export const erpPreviewEnabled = previewSetting !== undefined && previewSetting !== "" && previewSetting !== "false";

export function useErpPreview(editorial: Product[], editorialLive: boolean, editorialState: State) {
  const [publication,setPublication] = useState<unknown>(null);
  const [state,setState] = useState<State>("loading");
  const [now,setNow] = useState(Date.now);
  useEffect(() => {
    if (!erpPreviewEnabled) return;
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
  },[]);
  return useMemo(() => {
    if (!erpPreviewEnabled) return {items:editorial,live:editorialLive,state:editorialState};
    if (!editorialLive || state!=="live") return {items:[] as Product[],live:false,state:state==="loading"?"loading":state==="unconfigured"?"unconfigured":"unavailable"} as const;
    try {return {items:projectWebsiteProducts(editorial,publication,now),live:true,state:"live" as const};}
    catch {return {items:[] as Product[],live:false,state:"unavailable" as const};}
  },[editorial,editorialLive,editorialState,publication,state,now]);
}
