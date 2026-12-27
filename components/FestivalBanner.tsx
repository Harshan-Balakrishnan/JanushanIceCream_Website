import type { CSSProperties } from "react";
import { HarshOccasion } from "@/components/HarshOccasion";
import { FESTIVAL_THEMES, type FestivalTheme } from "@/lib/festival-theme";

/** Presentation only: safe to render without initializing Firebase. */
export default function FestivalBanner({ theme, showMenu = false }: { theme: FestivalTheme; showMenu?: boolean }) {
  const festival = FESTIVAL_THEMES[theme];
  return (
    <section className={`festival-banner festival-${theme}`} style={{ "--festival-accent": festival.accent } as CSSProperties} aria-label={`${festival.label} greeting`}>
      <HarshOccasion key={theme} theme={theme} />
      <div><span className="festival-eyebrow">JIC · A SCOOP OF HAPPINESS</span><p>{festival.greeting}</p>
        {showMenu && <a className="festival-menu" href="#menu">Explore the menu →</a>}
      </div>
      <span className="festival-spark festival-spark-two" aria-hidden="true">✧</span>
    </section>
  );
}
