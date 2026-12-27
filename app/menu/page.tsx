import Link from "next/link";
import Image from "next/image";
import { ShopProvider } from "@/components/ShopProvider";
import ProductUniverse from "@/components/ProductUniverse";
import { hostedStagingMenu } from "@/lib/menu";
import FestivalExperience from "@/components/FestivalExperience";

export const metadata = {
  title: "Menu",
  description: "Explore the Janushan Ice Cream menu and check availability for pickup in Nelukkulam, Vavuniya.",
  alternates: { canonical: "/menu" }
};

export default function MenuPage() {
  return <ShopProvider><main className="menu-page">
    <nav aria-label="Menu navigation" className="jic-rail">
      <Link href="/" aria-label="Janushan Ice Cream home">
        <Image src="/brand/janushan-logo.png" width={56} height={56} alt="" priority />
        <span>Janushan<br/>Ice Cream</span>
      </Link>
      {!hostedStagingMenu && <Link href="/#discover">Plan a pickup <span aria-hidden="true">↗</span></Link>}
    </nav>
    <FestivalExperience />
    <ProductUniverse reviewBuild={process.env.VERCEL_ENV === "preview"} />
  </main></ShopProvider>;
}
