"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./MeetHarsh.module.css";

export default function MeetHarsh() {
  const dialog = useRef<HTMLDialogElement>(null);
  const player = useRef<HTMLIFrameElement>(null);
  const launch = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const panel = dialog.current;
    const page = document.getElementById("main-content");
    const button = launch.current;
    const scrollY = window.scrollY;
    const previousDisplay = page?.style.display ?? "";
    panel?.showModal();
    const onPlayerMessage = (event: MessageEvent) => {
      if (event.origin === window.location.origin && event.source === player.current?.contentWindow && event.data === "jic:harsh-close") {
        setOpen(false);
      }
    };
    window.addEventListener("message", onPlayerMessage);
    // Keep state mounted but stop the hero and catalogue painting behind 3D.
    if (page) page.style.display = "none";
    return () => {
      window.removeEventListener("message", onPlayerMessage);
      if (page) page.style.display = previousDisplay;
      panel?.close();
      window.scrollTo({ top: scrollY, behavior: "instant" });
      button?.focus({ preventScroll: true });
    };
  }, [open]);

  return (
    <>
      <button ref={launch} type="button" className={styles.launch}
        aria-haspopup="dialog" onClick={() => setOpen(true)}>Meet Harsh</button>
      {open && createPortal(
        <dialog ref={dialog} className={styles.panel} aria-labelledby="harsh-title"
          onCancel={event => { event.preventDefault(); setOpen(false); }}
          onClick={event => { if (event.target === dialog.current) setOpen(false); }}>
          <header className={styles.bar}>
            <strong id="harsh-title">Meet Harsh</strong>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close Harsh">×</button>
          </header>
          <iframe ref={player} className={styles.player} title="Harsh in 3D" src="/brand/harsh/index.html" />
        </dialog>, document.body
      )}
    </>
  );
}
