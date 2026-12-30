"use client";
import { useEffect, useRef, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db, firebaseConfigured } from "@/lib/firebase";

type CatalogueState = "loading" | "live" | "unavailable" | "unconfigured";
const commercialCollections = new Set(["products", "promotions", "storeSettings"]);

export function useCatalogCollection<T extends { id: string; active?: boolean }>(name: string, fallback: T[]) {
  const fallbackRef = useRef(fallback);
  fallbackRef.current = fallback;
  const commercial = commercialCollections.has(name);
  const preview = process.env.NODE_ENV !== "production" && name === "products" && !firebaseConfigured;
  const [items, setItems] = useState<T[]>(commercial && !preview ? [] : fallback);
  const [state, setState] = useState<CatalogueState>("loading");

  useEffect(() => {
    const unavailableItems = () => (!commercial || preview ? fallbackRef.current : []);
    if (!firebaseConfigured || !db) {
      setItems(unavailableItems());
      setState("unconfigured");
      return;
    }
    setItems(commercial ? [] : fallbackRef.current);
    setState("loading");
    const q = query(collection(db, name), where("active", "==", true));
    return onSnapshot(q, { includeMetadataChanges: true }, (snap) => {
      if (commercial && (snap.metadata.fromCache || snap.metadata.hasPendingWrites)) {
        // Cached price/availability is not a confirmed commercial promise.
        setItems([]);
        setState("unavailable");
        return;
      }
      const next = snap.docs
        .map((d) => ({ ...d.data(), id: d.id } as T))
        .filter((item) => item.active === true)
        .sort((a, b) => Number((a as T & { sortOrder?: number }).sortOrder ?? 0) - Number((b as T & { sortOrder?: number }).sortOrder ?? 0));
      setItems(next); // A confirmed empty catalogue is authoritative.
      setState(snap.metadata.fromCache ? "unavailable" : "live");
    }, () => {
      setItems(unavailableItems());
      setState("unavailable");
    });
  }, [name, commercial, preview]);

  return { items, live: state === "live", state };
}
