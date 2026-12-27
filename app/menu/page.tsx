import { ShopProvider } from "@/components/ShopProvider";
import ProductUniverse from "@/components/ProductUniverse";
import FestivalExperience from "@/components/FestivalExperience";

export const metadata = { title: "Menu | Janushan Ice Cream", alternates: { canonical: "/menu" } };
export default function MenuPage() {
  return <ShopProvider><main className="menu-page">
    <nav aria-label="Menu navigation"><a href="/">← Janushan Ice Cream</a><a href="/#discover">Plan a pickup</a></nav>
    <FestivalExperience /><ProductUniverse />
  </main></ShopProvider>;
}
