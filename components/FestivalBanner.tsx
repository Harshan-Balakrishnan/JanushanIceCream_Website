import type { CSSProperties } from "react";
import { FESTIVAL_THEMES, type FestivalTheme } from "@/lib/festival-theme";

/** Presentation only: safe to render without initializing Firebase. */
export default function FestivalBanner({ theme }: { theme: FestivalTheme }) {
  const festival = FESTIVAL_THEMES[theme];
  return (
    <section className={`festival-banner festival-${theme}`} style={{ "--festival-accent": festival.accent } as CSSProperties} aria-label={`${festival.label} greeting`}>
      <span className="festival-spark festival-spark-one" aria-hidden="true">✦</span>
      <div><span className="festival-eyebrow">CELEBRATE WITH JANUSHAN</span><p>{festival.greeting}</p></div>
      <span className="festival-spark festival-spark-two" aria-hidden="true">✧</span>
    </section>
  );
}
