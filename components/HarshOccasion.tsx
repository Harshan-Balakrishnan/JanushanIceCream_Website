"use client";

import { getImageProps } from "next/image";
import { useEffect, useRef } from "react";
import { renderHarshPaper } from "@/lib/harsh";
import type { FestivalTheme } from "@/lib/festival-theme";

const side = 480;

export function HarshOccasion({ theme }: { theme: FestivalTheme }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || theme === "christmas") return;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return;
    const photo = new Image();
    const source = getImageProps({
      src: "/brand/harsh/" + theme + ".png", width: 240, height: 240, alt: "Harsh"
    }).props.src;
    photo.onload = () => {
      context.drawImage(photo, 0, 0, side, side);
      const pixels = context.getImageData(0, 0, side, side);
      renderHarshPaper(pixels.data, side, theme);
      context.putImageData(pixels, 0, 0);
      canvas.dataset.ready = "true";
    };
    photo.onerror = () => {
      // The banner copy and menu link remain usable when a photo cannot load.
      canvas.dataset.ready = "false";
    };
    const observer = typeof IntersectionObserver === "function"
      ? new IntersectionObserver(entries => {
          if (!entries.some(entry => entry.isIntersecting)) return;
          observer?.disconnect();
          photo.src = source;
        }, {rootMargin:"160px"})
      : null;
    if (observer) observer.observe(canvas);
    else photo.src = source;
    return () => {
      observer?.disconnect();
      photo.onload = photo.onerror = null;
    };
  }, [theme]);
  if (theme === "christmas") return <span className="festival-spark" aria-hidden="true">✦</span>;
  return <canvas ref={ref} width={side} height={side} role="img" aria-label="Harsh" className="festival-harsh" />;
}
