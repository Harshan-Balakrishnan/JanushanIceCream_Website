"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import Image from "next/image";
import Link from "next/link";

import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";

import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  runTransaction,
} from "firebase/firestore";

import {
  getDownloadURL,
  ref,
  uploadBytes,
} from "firebase/storage";

import {
  auth,
  db,
  firebaseConfigured,
  storage,
} from "@/lib/firebase";

import {
  defaultFlavours,
  defaultGallery,
  defaultProducts,
  defaultStoreSettings,
  type Flavour,
  type GalleryItem,
  type LocationItem,
  type Product,
  type Promotion,
  type StoreSettings,
} from "@/lib/catalog";
import { FESTIVAL_THEMES, festivalTheme, validateFestivalSettings } from "@/lib/festival-theme";
import FestivalBanner from "@/components/FestivalBanner";
import { shopPhone, erpOrigin } from "@/lib/pickup";

const ownerBase = process.env.NEXT_PUBLIC_JIC_OWNER_LINK === "true"
  ? erpOrigin(process.env.NEXT_PUBLIC_JIC_ERP_API_BASE_URL) : null;
const cataloguePreview = process.env.NEXT_PUBLIC_JIC_ERP_API_PREVIEW === "true" ||
  process.env.NEXT_PUBLIC_JIC_ERP_PREVIEW === "true";

/* =========================================================
   TYPES
========================================================= */

type Tab =
  | "products"
  | "flavours"
  | "gallery"
  | "promotions"
  | "locations"
  | "store";

type GenericItem =
  | Product
  | Flavour
  | GalleryItem
  | Promotion
  | LocationItem
  | StoreSettings;

type AdminValue =
  | string
  | number
  | boolean
  | undefined;

type AdminItem = Record<string, AdminValue>;

type FieldOption = {
  value: string;
  label: string;
};

type FieldSchema = {
  key: string;
  label: string;
  type?: string;
  options?: FieldOption[];
};

type TabSchema = {
  label: string;
  collection: string;
  fields: FieldSchema[];
};

/* =========================================================
   ADMIN SCHEMAS
========================================================= */

const schemas: Record<Tab, TabSchema> = {
  products: {
    label: "Products",
    collection: "products",
    fields: [
      {
        key: "name",
        label: "Product name",
      },
      {
        key: "price",
        label: "Price (Rs.)",
        type: "number",
      },
      {
        key: "image",
        label: "Image URL",
      },
      {
        key: "eyebrow",
        label: "Eyebrow",
      },
      {
        key: "blurb",
        label: "Description",
      },
      {
        key: "glow",
        label: "Glow colour",
      },
      {
        key: "menuBadge",
        label: "Menu highlight",
        options: [
          { value: "", label: "No label" },
          { value: "new", label: "New" },
          { value: "popular", label: "Popular now" },
          { value: "signature", label: "Signature" },
        ],
      },
      {
        key: "availability",
        label: "Stock status",
        options: [
          { value: "", label: "Call to confirm" },
          { value: "in-stock", label: "Available today" },
          { value: "low-stock", label: "Limited today" },
          { value: "sold-out", label: "Sold out" },
        ],
      },
      {
        key: "sortOrder",
        label: "Sort order",
        type: "number",
      },
    ],
  },

  flavours: {
    label: "Flavours",
    collection: "flavours",
    fields: [
      {
        key: "name",
        label: "Flavour name",
      },
      {
        key: "image",
        label: "Image URL",
      },
      {
        key: "accent",
        label: "Accent colour",
      },
      {
        key: "description",
        label: "Description",
      },
      {
        key: "sortOrder",
        label: "Sort order",
        type: "number",
      },
    ],
  },

  gallery: {
    label: "Gallery",
    collection: "gallery",
    fields: [
      {
        key: "title",
        label: "Title",
      },
      {
        key: "tag",
        label: "Caption",
      },
      {
        key: "image",
        label: "Image URL",
      },
      {
        key: "sortOrder",
        label: "Sort order",
        type: "number",
      },
    ],
  },

  promotions: {
    label: "Promotions",
    collection: "promotions",
    fields: [
      {
        key: "title",
        label: "Title",
      },
      {
        key: "description",
        label: "Description",
      },
      {
        key: "cta",
        label: "Button text",
      },
      {
        key: "promoCode",
        label: "Promo code (optional)",
      },
      {
        key: "ctaUrl",
        label: "Button link (optional)",
      },
      {
        key: "badge",
        label: "Badge (optional)",
      },
      {
        key: "offerText",
        label: "Offer / discount text (optional)",
      },
      {
        key: "startDate",
        label: "Start date & time (optional)",
        type: "datetime-local",
      },
      {
        key: "endDate",
        label: "End date & time (optional)",
        type: "datetime-local",
      },
      {
        key: "terms",
        label: "Terms & conditions (optional)",
      },
      {
        key: "sortOrder",
        label: "Sort order",
        type: "number",
      },
    ],
  },

  locations: {
    label: "Locations",
    collection: "locations",
    fields: [
      {
        key: "name",
        label: "Location name",
      },
      {
        key: "address",
        label: "Address",
      },
      {
        key: "phone",
        label: "Phone",
      },
      {
        key: "whatsapp",
        label: "WhatsApp",
      },
      {
        key: "mapUrl",
        label: "Map URL",
      },
      {
        key: "sortOrder",
        label: "Sort order",
        type: "number",
      },
    ],
  },

  store: {
    label: "Store status",
    collection: "storeSettings",
    fields: [
      {
        key: "status",
        label: "Current status",
        options: [
          { value: "open", label: "Open and serving" },
          { value: "limited", label: "Limited availability" },
          { value: "closed", label: "Temporarily closed" },
        ],
      },
      {
        key: "message",
        label: "Customer message",
      },
      {
        key: "hours",
        label: "Hours / availability note",
      },
      {
        key: "orderPhone",
        label: "Order call number",
      },
      {
        key: "festivalMode",
        label: "Custom festival schedule",
        options: [
          { value: "", label: "Off" },
          { value: "scheduled", label: "Automatically during selected dates" },
        ],
      },
      {
        key: "festivalAutoFixed",
        label: "Recurring Halloween and Christmas themes",
        options: [
          { value: "", label: "Off" },
          { value: "on", label: "Automatically on 31 October and 25 December" },
        ],
      },
      {
        key: "festivalTheme",
        label: "Festival design",
        options: [
          { value: "", label: "Choose a festival" },
          ...Object.entries(FESTIVAL_THEMES).map(([value, theme]) => ({ value, label: theme.label })),
        ],
      },
      { key: "festivalStartDate", label: "Festival date (Sri Lanka)", type: "date" },
      { key: "festivalEndDate", label: "Festival ends (Sri Lanka date)", type: "date" },
      {
        key: "sortOrder",
        label: "Sort order",
        type: "number",
      },
    ],
  },
};

/* =========================================================
   STARTER DATA
========================================================= */

const seedData: Partial<Record<Tab, GenericItem[]>> = {
  products: defaultProducts,
  flavours: defaultFlavours,
  gallery: defaultGallery,
  store: defaultStoreSettings,
};

/* =========================================================
   CREATE EMPTY ITEM
========================================================= */

function changed(original: AdminItem, current: Record<string, unknown>) {
  const keys = new Set([...Object.keys(original), ...Object.keys(current)]);
  keys.delete("id");
  return [...keys].some(key => JSON.stringify(original[key]) !== JSON.stringify(current[key]));
}

function emptyItem(tab: Tab): AdminItem {
  const base: AdminItem = {
    id: "",
    active: true,
    sortOrder: 1,
  };

  schemas[tab].fields.forEach((field) => {
    if (!(field.key in base)) {
      base[field.key] =
        field.type === "number"
          ? 0
          : field.options?.[0]?.value ?? "";
    }
  });

  if (tab === "products") {
    base.featured = false;
    base.price = "";
    base.active = false;
  }

  if (tab === "store") {
    base.id = "current";
    base.active = false;
    base.orderEnabled = false;
  }

  return base;
}

/* =========================================================
   DISPLAY HELPERS
========================================================= */

function getDisplayName(
  item: AdminItem
): string {
  const name = item.name;
  const title = item.title;
  const id = item.id;

  if (
    typeof name === "string" &&
    name
  ) {
    return name;
  }

  if (
    typeof title === "string" &&
    title
  ) {
    return title;
  }

  if (
    typeof id === "string" &&
    id
  ) {
    return id;
  }

  return "Untitled";
}

function getSecondaryText(
  item: AdminItem
): string {
  const price = item.price;
  const address = item.address;
  const description = item.description;
  const tag = item.tag;

  if (
    typeof price === "number" &&
    price
  ) {
    return `Rs. ${price}`;
  }

  if (
    typeof price === "string" &&
    price
  ) {
    return `Rs. ${price}`;
  }

  if (
    typeof address === "string" &&
    address
  ) {
    return address;
  }

  if (
    typeof description === "string" &&
    description
  ) {
    return description;
  }

  if (
    typeof tag === "string" &&
    tag
  ) {
    return tag;
  }

  return "";
}

/* =========================================================
   ADMIN DASHBOARD
========================================================= */

export default function AdminDashboard() {
  const [user, setUser] =
    useState<User | null>(null);

  const [authorized, setAuthorized] =
    useState(false);

  const [loadingAuth, setLoadingAuth] =
    useState(true);

  const [email, setEmail] =
    useState("");

  const [password, setPassword] =
    useState("");

  const [authError, setAuthError] =
    useState("");

  const [tab, setTab] =
    useState<Tab>("products");

  const [items, setItems] =
    useState<AdminItem[]>([]);

  const [editing, setEditing] =
    useState<AdminItem>(
      emptyItem("products")
    );

  const [status, setStatus] =
    useState("");

  const [busy, setBusy] =
    useState(false);

  const schema = schemas[tab];
  const loadVersion = useRef(0);
  const [original, setOriginal] = useState<AdminItem | null>(null);
  const [search, setSearch] = useState("");
  const visible = items.filter(item => [item.id, getDisplayName(item), getSecondaryText(item)]
    .some(value => String(value ?? "").toLowerCase().includes(search.trim().toLowerCase())));
  const publicCount = items.filter(item => item.active === true).length;

  function startEdit(item: AdminItem | null) {
    setOriginal(item);
    setEditing(item ?? emptyItem(tab));
    setStatus("");
  }

  /* =======================================================
     FIREBASE AUTH LISTENER
  ======================================================= */

  useEffect(() => {
    if (
      !firebaseConfigured ||
      !auth ||
      !db
    ) {
      setLoadingAuth(false);
      return;
    }

    let version = 0;
    const unsubscribe = onAuthStateChanged(auth, async next => {
      const attempt = ++version;
      ++loadVersion.current;
      setUser(next);
      setAuthorized(false);
      setItems([]);
      setOriginal(null);
      setLoadingAuth(Boolean(next));
      if (!next) return;
      try {
        const record = await getDocFromServer(doc(db!, "admins", next.uid));
        if (attempt === version) setAuthorized(record.exists());
      } catch {
        if (attempt === version) setAuthorized(false);
      } finally {
        if (attempt === version) setLoadingAuth(false);
      }
    });
    return () => { ++version; unsubscribe(); };
  }, []);

  /* =======================================================
     LOAD FIRESTORE ITEMS
  ======================================================= */

  const loadItems = useCallback(
    async (which: Tab = tab) => {
      if (!db) {
        return;
      }

      const version = ++loadVersion.current;
      try {
        const snap = await getDocsFromServer(collection(db, schemas[which].collection));
        if (version !== loadVersion.current) return;
        const loadedItems = snap.docs.map(itemDoc => ({
          ...itemDoc.data(), id: itemDoc.id,
        } as AdminItem));
        loadedItems.sort((a,b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0));
        setItems(loadedItems);
      } catch {
        if (version !== loadVersion.current) return;
        setItems([]);
        setStatus(
          `Could not load ${schemas[
            which
          ].label.toLowerCase()}. Check Firestore indexes/rules.`
        );
      }
    },
    [tab]
  );

  /* =======================================================
     TAB CHANGE
  ======================================================= */

  useEffect(() => {
    ++loadVersion.current;
    setOriginal(null);
    setItems([]);
    setSearch("");
    setStatus("");
    setEditing(emptyItem(tab));

    if (authorized) {
      void loadItems(tab);
    }
  }, [
    tab,
    authorized,
    loadItems,
  ]);

  /* =======================================================
     LOGIN
  ======================================================= */

  async function login(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setAuthError("");

    if (!auth) {
      return;
    }

    try {
      await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );
    } catch {
      setAuthError(
        "Sign-in failed. Check email/password and Firebase Authentication setup."
      );
    }
  }

  /* =======================================================
     SAVE ITEM
  ======================================================= */

  async function saveItem(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!db) {
      return;
    }

    if (tab === "products" && (!String(editing.price ?? "").trim() ||
        !Number.isFinite(Number(editing.price)) || Number(editing.price) <= 0 ||
        !/^\d+(\.\d{1,2})?$/.test(String(editing.price)))) {
      setStatus("Enter a valid LKR price with up to two decimal places.");
      return;
    }
    if (tab === "locations" && ((editing.phone && !shopPhone(editing.phone)) ||
        (editing.whatsapp && !shopPhone(editing.whatsapp)))) {
      setStatus("Use a Sri Lankan phone number. Use 0776015041 for product messages. A blank number hides product drafts.");
      return;
    }
    if (tab === "store") {
      if (!shopPhone(editing.orderPhone)) {
        setStatus("Enter a valid Sri Lankan shop number before saving.");
        return;
      }
      const issue = validateFestivalSettings({
        festivalMode: editing.festivalMode,
        festivalAutoFixed: editing.festivalAutoFixed,
        festivalTheme: editing.festivalTheme,
        festivalStartDate: editing.festivalStartDate,
        festivalEndDate: editing.festivalEndDate,
      });
      if (issue) {
        setStatus(issue);
        return;
      }
    }

    const rawId = String(
      editing.id ||
        editing.name ||
        editing.title ||
        Date.now()
    );

    const id = original ? String(original.id) :
      rawId
        .toLowerCase()
        .trim()
        .replace(
          /[^a-z0-9]+/g,
          "-"
        )
        .replace(
          /^-|-$/g,
          ""
        ) ||
      String(Date.now());

    const payload: AdminItem = {
      ...editing,
    };

    delete payload.id;

    for (const field of schema.fields) {
      if (
        field.type === "number"
      ) {
        const value =
          payload[field.key];

        payload[field.key] =
          typeof value === "number"
            ? value
            : Number(value || 0);
      }
    }

    setBusy(true);
    setStatus("Saving…");

    try {
      const target = doc(db, schema.collection, id);
      await runTransaction(db, async transaction => {
        const current = await transaction.get(target);
        if (!original && current.exists()) throw new Error("duplicate");
        if (original && (!current.exists() || changed(original, current.data()))) throw new Error("conflict");
        transaction.set(target, payload, { merge: true });
      });
      setOriginal(null);
      setEditing(emptyItem(tab));
      setStatus("Saved. Check the website to confirm the change.");
      await loadItems();
    } catch (error) {
      if (error instanceof Error && error.message === "duplicate") {
        setStatus("That ID is already in use. Select the existing item to edit it.");
      } else if (error instanceof Error && error.message === "conflict") {
        await loadItems();
        setStatus("The record changed elsewhere. Reopen it from the list before saving.");
      } else {
        setStatus("Save failed. Check your connection and admin access.");
      }
    } finally {
      setBusy(false);
    }
  }

  /* =======================================================
     DELETE ITEM
  ======================================================= */

  async function remove(
    id: string
  ) {
    if (
      !db ||
      !confirm(
        "Delete this item? This cannot be undone."
      )
    ) {
      return;
    }

    setBusy(true);

    try {
      const expected = items.find(item => item.id === id);
      const target = doc(db, schema.collection, id);
      await runTransaction(db, async transaction => {
        const current = await transaction.get(target);
        if (!expected || !current.exists() || changed(expected, current.data())) throw new Error("conflict");
        transaction.delete(target);
      });
      if (original?.id === id) startEdit(null);
      await loadItems();
      setStatus("Deleted.");
    } catch {
      await loadItems();
      setStatus("Delete unconfirmed. Review the latest record and your permissions.");
    } finally {
      setBusy(false);
    }
  }

  /* =======================================================
     SEED STARTER DATA
  ======================================================= */

  async function seed() {
    if (
      !db ||
      !seedData[tab]
    ) {
      return;
    }

    if (
      !confirm(
        `Seed the supplied JIC ${schema.label.toLowerCase()} into Firestore? Existing records will be skipped.`
      )
    ) {
      return;
    }

    setBusy(true);

    try {
      const store = db;
      const entries = (seedData[tab] ?? []).map(item => {
        const target = doc(store, schema.collection, item.id);
        const payload = { ...item } as unknown as AdminItem;
        delete payload.id;
        return { target, payload };
      });
      const created = await runTransaction(store, async tx => {
        const current = await Promise.all(entries.map(entry => tx.get(entry.target)));
        let added = 0;
        entries.forEach((entry,index) => {
          if (!current[index].exists()) { tx.set(entry.target, entry.payload); added++; }
        });
        return added;
      });
      await loadItems();
      setStatus(`Added ${created} records. Existing records were kept.`);
    } catch {
      setStatus(
        "Seeding failed. Check admin permissions."
      );
    } finally {
      setBusy(false);
    }
  }

  /* =======================================================
     IMAGE UPLOAD
  ======================================================= */

  async function uploadImage(
    file?: File
  ) {
    if (
      !file ||
      !storage
    ) {
      return;
    }

    setBusy(true);
    setStatus(
      "Uploading image…"
    );

    try {
      const safe =
        file.name
          .toLowerCase()
          .replace(
            /[^a-z0-9.]+/g,
            "-"
          );

      const target = ref(
        storage,
        `website/${schema.collection}/${Date.now()}-${safe}`
      );

      await uploadBytes(
        target,
        file,
        {
          contentType:
            file.type,
        }
      );

      const url =
        await getDownloadURL(
          target
        );

      setEditing(
        (current) => ({
          ...current,
          image: url,
        })
      );

      setStatus(
        "Image uploaded. Save the item to publish it."
      );
    } catch {
      setStatus(
        "Image upload failed. Check Storage rules and admin access."
      );
    } finally {
      setBusy(false);
    }
  }

  /* =======================================================
     IMAGE FIELD CHECK
  ======================================================= */

  const hasImage =
    useMemo(
      () =>
        schema.fields.some(
          (field) =>
            field.key ===
            "image"
        ),
      [schema]
    );

  /* =======================================================
     FIREBASE NOT CONFIGURED
  ======================================================= */

  if (
    !firebaseConfigured
  ) {
    return (
      <AdminShell>
        <div className="admin-empty">
          <h1>
            Firebase setup required
          </h1>

          <p>
            Copy{" "}
            <code>
              .env.example
            </code>{" "}
            to{" "}
            <code>
              .env.local
            </code>{" "}
            and add your Firebase Web App
            values. The public website still
            works with its built-in JIC
            fallback content until Firebase is
            connected.
          </p>

          <Link href="/">
            ← Back to website
          </Link>
        </div>
      </AdminShell>
    );
  }

  /* =======================================================
     AUTH LOADING
  ======================================================= */

  if (loadingAuth) {
    return (
      <AdminShell>
        <div className="admin-empty">
          <p>
            Checking secure admin access…
          </p>
        </div>
      </AdminShell>
    );
  }

  /* =======================================================
     LOGIN SCREEN
  ======================================================= */

  if (!user) {
    return (
      <AdminShell>
        <form
          className="admin-login"
          onSubmit={login}
        >
          <Image
            src="/brand/janushan-logo.png"
            alt="Janushan Ice Cream"
            width={86}
            height={86}
          />

          <p>
            JIC CONTROL ROOM
          </p>

          <h1>
            Admin sign in
          </h1>

          <label>
            Email

            <input
              type="email"
              value={email}
              onChange={(event) =>
                setEmail(
                  event.target.value
                )
              }
              required
            />
          </label>

          <label>
            Password

            <input
              type="password"
              value={password}
              onChange={(event) =>
                setPassword(
                  event.target.value
                )
              }
              required
            />
          </label>

          {authError && (
            <div className="admin-error">
              {authError}
            </div>
          )}

          <button
            className="admin-primary"
            type="submit"
          >
            Sign in
          </button>

          <Link href="/">
            ← Back to website
          </Link>
        </form>
      </AdminShell>
    );
  }

  /* =======================================================
     USER IS NOT ADMIN
  ======================================================= */

  if (!authorized) {
    return (
      <AdminShell>
        <div className="admin-empty">
          <h1>
            Signed in, but not an admin
          </h1>

          <p>
            Add a Firestore document at{" "}
            <code>
              admins/{user.uid}
            </code>{" "}
            to authorize this Firebase account.
            This prevents normal customers from
            changing website content.
          </p>

          <button
            className="admin-primary"
            onClick={() => {
              if (auth) {
                void signOut(
                  auth
                );
              }
            }}
          >
            Sign out
          </button>
        </div>
      </AdminShell>
    );
  }

  /* =======================================================
     MAIN ADMIN DASHBOARD
  ======================================================= */

  return (
    <AdminShell>
      <header className="admin-top">
        <div>
          <small>
            JANUSHAN ICE CREAM
          </small>

          <h1>
            Control Room
          </h1>
        </div>

        <div className="admin-top-actions">
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
          >
            View website ↗
          </a>

          <button
            onClick={() => {
              if (auth) {
                void signOut(
                  auth
                );
              }
            }}
          >
            Sign out
          </button>
        </div>
      </header>

      <section className="control-handoff" aria-label="Business tools">
        <div>
          <small>Website · {publicCount} active of {items.length} {schema.label.toLowerCase()} records</small>
          <p>{cataloguePreview ? "ERP preview supplies menu prices and availability. Edit photos and descriptions here." :
            "Manage website content here. Check recorded sales, stock and pickup queues in the ERP."}</p>
        </div>
        {ownerBase && <a href={ownerBase + "/public/owner_dashboard.php"} target="_blank" rel="noreferrer noopener">
          Owner dashboard · separate sign-in ↗
        </a>}
      </section>
      <div className="admin-layout">

        {/* =================================================
            TABS
        ================================================= */}

        <nav
          className="admin-tabs"
          aria-label="Admin sections"
        >
          {(
            Object.keys(
              schemas
            ) as Tab[]
          ).map((key) => (
            <button
              key={key}
              aria-pressed={tab === key}
              disabled={busy}
              className={
                tab === key
                  ? "active"
                  : ""
              }
              onClick={() =>
                setTab(key)
              }
            >
              {
                schemas[key]
                  .label
              }
            </button>
          ))}
        </nav>

        {/* =================================================
            WORKSPACE
        ================================================= */}

        <section className="admin-workspace">

          {/* HEADER */}

          <div className="admin-section-head">
            <div>
              <small>
                LIVE CONTENT
              </small>

              <h2>
                {schema.label}
              </h2>

              <p>
                Changes here can feed the public
                website without editing code.
              </p>
            </div>

            {seedData[tab] && tab !== "store" && (
              <button
                className="admin-secondary"
                onClick={seed}
                disabled={busy}
              >
                Add missing starters
              </button>
            )}
          </div>

          {/* STATUS */}

          {status && (
            <div className="admin-status" role="status">
              {status}
            </div>
          )}

          <div className="admin-columns">

            {/* ===========================================
                ITEM LIST
            =========================================== */}

            <div className="admin-list">

              <input className="admin-find" type="search" value={search} onChange={e => setSearch(e.target.value)}
                aria-label="Find records" placeholder="Search by name or ID" />
              <div className="admin-list-head">
                <strong>
                  {visible.length} of {items.length} items
                </strong>

                <button
                  disabled={busy}
                  onClick={() => startEdit(null)}
                >
                  + New
                </button>
              </div>

              {visible.length === 0 ? (
                <p className="admin-muted">
                  {search ? "No matching records." : "No records loaded."}
                </p>
              ) : (
                visible.map(
                  (item) => (
                    <article
                      key={String(
                        item.id
                      )}
                      className="admin-item"
                    >

                      {/* THUMBNAIL */}

                      {typeof item.image ===
                        "string" &&
                        item.image && (
                          <span className="admin-thumb">
                            <Image
                              src={
                                item.image
                              }
                              alt=""
                              fill
                              sizes="56px"
                              unoptimized={
                                item.image.startsWith(
                                  "http"
                                )
                              }
                            />
                          </span>
                        )}

                      {/* NAME */}

                      <div>
                        <strong>
                          {
                            getDisplayName(
                              item
                            )
                          }
                        </strong>

                        <small>
                          {
                            getSecondaryText(
                              item
                            )
                          }
                        </small>
                      </div>

                      {/* STATUS */}

                      <span
                        className={
                          item.active !==
                          true
                            ? "off"
                            : "on"
                        }
                      >
                        {item.active !==
                        true
                          ? "Hidden"
                          : "Live"}
                      </span>

                      {/* EDIT */}

                      <button
                        disabled={busy}
                        onClick={() => startEdit(item)}
                      >
                        Edit
                      </button>

                      {/* DELETE */}

                      <button
                        className="danger"
                        disabled={busy}
                        onClick={() => {
                          if (
                            typeof item.id ===
                            "string"
                          ) {
                            void remove(
                              item.id
                            );
                          }
                        }}
                      >
                        Delete
                      </button>
                    </article>
                  )
                )
              )}
            </div>

            {/* ===========================================
                EDITOR
            =========================================== */}

            <form
              className="admin-editor"
              onSubmit={saveItem}
            >

              {/* EDITOR HEADER */}

              <div className="admin-editor-head">
                <div>
                  <small>
                    EDITOR
                  </small>

                  <h3>
                    {original
                      ? `Edit ${getDisplayName(
                          editing
                        )}`
                      : `New ${schema.label.slice(
                          0,
                          -1
                        )}`}
                  </h3>
                </div>
              </div>

              {/* DOCUMENT ID */}

              {tab === "store" && (
                <div className="festival-admin-preview" aria-live="polite">
                  <strong>Festival preview · website only</strong>
                  {festivalTheme(editing.festivalTheme) ? <FestivalBanner theme={festivalTheme(editing.festivalTheme)!} /> : <p>Choose an occasion to preview Harsh and the seasonal colours.</p>}
                  <small>The theme starts 7 days before the festival date. Dates use Sri Lanka time. A scheduled festival takes priority over recurring themes. Saving affects this website only; it does not change the app or ERP.</small>
                </div>
              )}

              <label>
                Document ID

                <input
                  readOnly={Boolean(original) || tab === "store"}
                  value={
                    typeof editing.id ===
                    "string"
                      ? editing.id
                      : ""
                  }
                  onChange={(
                    event
                  ) =>
                    setEditing({
                      ...editing,
                      id: event.target
                        .value,
                    })
                  }
                  placeholder="auto-from-name-if-empty"
                />
              </label>

              {/* =========================================
                  DYNAMIC FIELDS
              ========================================= */}

              {schema.fields.map(
                (field) => {
                  const fieldValue =
                    editing[
                      field.key
                    ];

                  /*
                   * Convert boolean values to strings
                   * because HTML input/textarea values
                   * cannot directly receive boolean values.
                   */

                  const inputValue =
                    typeof fieldValue ===
                    "boolean"
                      ? String(
                          fieldValue
                        )
                      : fieldValue ??
                        "";

                  const isTextarea =
                    field.key ===
                      "blurb" ||
                    field.key ===
                      "description" ||
                    field.key ===
                      "address" ||
                    field.key ===
                      "message";

                  return (
                    <label
                      key={
                        field.key
                      }
                    >
                      {field.label}

                      {isTextarea ? (
                        <textarea
                          value={
                            inputValue
                          }
                          onChange={(
                            event
                          ) =>
                            setEditing({
                              ...editing,
                              [field.key]:
                                event
                                  .target
                                  .value,
                            })
                          }
                        />
                      ) : field.options ? (
                        <select
                          value={inputValue}
                          onChange={(event) =>
                            setEditing({
                              ...editing,
                              [field.key]: event.target.value,
                            })
                          }
                        >
                          {field.options.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          required={field.key === "price"}
                          min={field.key === "price" ? 0.01 : undefined}
                          step={field.key === "price" ? 0.01 : undefined}
                          type={
                            field.type ||
                            "text"
                          }
                          value={
                            inputValue
                          }
                          onChange={(
                            event
                          ) =>
                            setEditing({
                              ...editing,
                              [field.key]:
                                event.target.value,
                            })
                          }
                        />
                      )}
                    </label>
                  );
                }
              )}

              {/* =========================================
                  IMAGE UPLOAD
              ========================================= */}

              {hasImage && (
                <label>
                  Upload image

                  <input
                    type="file"
                    accept="image/*"
                    onChange={(
                      event
                    ) =>
                      void uploadImage(
                        event.target
                          .files?.[0]
                      )
                    }
                  />
                </label>
              )}

              {/* =========================================
                  CHECKBOXES
              ========================================= */}

              <div className="admin-checks">

                {/* ACTIVE */}

                <label>
                  <input
                    type="checkbox"
                    checked={
                      editing.active ===
                      true
                    }
                    onChange={(
                      event
                    ) =>
                      setEditing({
                        ...editing,
                        active:
                          event.target
                            .checked,
                      })
                    }
                  />

                  Visible on website
                </label>

                {/* FEATURED */}

                {tab ===
                  "products" && (
                  <label>
                    <input
                      type="checkbox"
                      checked={
                        editing.featured ===
                        true
                      }
                      onChange={(
                        event
                      ) =>
                        setEditing({
                          ...editing,
                          featured:
                            event
                              .target
                              .checked,
                        })
                      }
                    />

                    Featured
                  </label>
                )}

                {tab === "store" && (
                  <label>
                    <input
                      type="checkbox"
                      checked={editing.orderEnabled === true}
                      onChange={(event) =>
                        setEditing({
                          ...editing,
                          orderEnabled: event.target.checked,
                        })
                      }
                    />

                    Accept call orders
                  </label>
                )}
              </div>

              {/* =========================================
                  SAVE BUTTON
              ========================================= */}

              <button
                className="admin-primary"
                disabled={busy}
                type="submit"
              >
                {busy
                  ? "Working…"
                  : "Save & publish"}
              </button>

            </form>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}

/* =========================================================
   ADMIN SHELL
========================================================= */

function AdminShell({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <main className="admin-shell">
      {children}
    </main>
  );
}
