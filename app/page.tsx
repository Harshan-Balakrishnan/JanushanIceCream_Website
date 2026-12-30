import { ShopProvider, FloatingCall } from "@/components/ShopProvider";
import NavBar from "@/components/NavBar";
import EntranceExperience from "@/components/EntranceExperience";
import DiscoverPreview from "@/components/DiscoverPreview";
import CinematicFooter from "@/components/CinematicFooter";
import StructuredData from "@/components/StructuredData";
import FestivalExperience from "@/components/FestivalExperience";

export default function Home() {
  return (
    <ShopProvider>
      <main>
      <StructuredData />
      <NavBar />
      <FestivalExperience />
      <EntranceExperience />
      <DiscoverPreview />
      <CinematicFooter />
      <FloatingCall />
      </main>
    </ShopProvider>
  );
}
