"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import styles from "./HarshHero.module.css";

export default function HarshHero({ peek = false }: { peek?: boolean }) {
  const stage = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(!peek);
  const timer = useRef<number | undefined>(undefined);
  function greet() {
    window.clearTimeout(timer.current);
    setVisible(true);
    stage.current?.dispatchEvent(new Event("jic-wave"));
    timer.current = window.setTimeout(() => setVisible(false), 2670);
  }
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    let active = true;
    let cleanup: (() => void) | undefined;
    // A local versioned renderer; no customer data is shared and no modal is used.
    const viewer = "/brand/harsh/viewer.js?v=2";
    import(/* webpackIgnore: true */ viewer)
      .then(({ mountHarsh }) => {
        if (active) cleanup = mountHarsh(element, { hero: true, peek });
      })
      .catch(() => {
        if (active) element.dataset.harshState = "fallback";
      });
    return () => {
      active = false;
      cleanup?.();
    };
  }, [peek]);

  return (
    <>
    {peek && <button type="button" className={styles.trigger} aria-label="Wave to Harsh"
      onPointerEnter={event => { if (event.pointerType === "mouse") greet(); }}
      onFocus={event => { if (event.currentTarget.matches(":focus-visible")) greet(); }}
      onClick={greet} />}
    <div className={peek ? styles.peek : styles.menu} data-show={visible}>
    <div ref={stage} className={styles.stage} data-harsh-hero data-harsh-state="loading" aria-hidden="true">
      <div className={styles.glow} />
      <canvas className={styles.mascot} width={560} height={560} />
      <Image src="/brand/mascot-peek.png" alt="" width={560} height={560} className={styles.fallback} unoptimized />
    </div>
    </div>
    </>
  );
}
