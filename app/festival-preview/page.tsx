import { notFound } from "next/navigation";
import FestivalBanner from "@/components/FestivalBanner";
import { FESTIVAL_THEMES, type FestivalTheme } from "@/lib/festival-theme";

export const metadata = { title: "Festival design preview", robots: { index: false, follow: false } };

export default function FestivalPreview() {
  if (process.env.NODE_ENV === "production" && process.env.VERCEL_ENV !== "preview") notFound();
  return (
    <main style={{ maxWidth: 900, margin: "0 auto", padding: "6rem 1.5rem", color: "white" }}>
      <h1>Festival design preview</h1>
      <p>Preview Harsh and the seasonal colours here. This page does not publish or schedule a festival.</p>
      <div style={{ display: "grid", gap: "1.5rem", marginTop: "2rem" }}>
        {(Object.keys(FESTIVAL_THEMES) as FestivalTheme[]).map((theme) => (
          <div key={theme}><h2>{FESTIVAL_THEMES[theme].label}</h2><FestivalBanner theme={theme} /></div>
        ))}
      </div>
    </main>
  );
}
