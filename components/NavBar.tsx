"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

const links = [
  ["Pickup", "#discover"],
  ["Menu", "/menu"],
  ["Flavours", "#flavours"],
  ["Our Story", "#story"],
  ["Gallery", "#gallery"],
  ["Find Us", "#locations"],
  ["Contact", "#contact"],
] as const;

export default function NavBar() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const legacy = () => { if (window.location.hash === "#menu") window.location.replace("/menu"); };
    legacy();
    window.addEventListener("hashchange", legacy);
    return () => window.removeEventListener("hashchange", legacy);
  }, []);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      menuButtonRef.current?.focus();
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  return (
    <header className="nav-wrap">
      <nav className="nav" aria-label="Primary navigation">
        <a className="brand-mark" href="#home" aria-label="Janushan Ice Cream home" onClick={() => setOpen(false)}>
          <Image src="/brand/janushan-logo.png" alt="" width={54} height={54} priority />
          <span>JANUSHAN ICE CREAM</span>
        </a>
        <div className="nav-links">
          {links.filter(([,href]) => href !== "/menu").map(([label, href]) => <a key={href} href={href}>{label}</a>)}
        </div>
        <Link className="nav-cta" href="/menu" aria-label="Browse the JIC menu">Menu <span aria-hidden="true">↗</span></Link>
        <button
          ref={menuButtonRef}
          className="nav-menu-button"
          type="button"
          aria-expanded={open}
          aria-controls="mobile-navigation"
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          onClick={() => setOpen((value) => !value)}
        >
          <span />
          <span />
        </button>
      </nav>
      <div id="mobile-navigation" className={`mobile-navigation ${open ? "open" : ""}`} aria-hidden={!open}>
        {links.map(([label, href], index) => (
          <a key={href} href={href} tabIndex={open ? 0 : -1} onClick={() => setOpen(false)}>
            <small>{String(index + 1).padStart(2, "0")}</small>
            <span>{label}</span>
          </a>
        ))}
      </div>
    </header>
  );
}
