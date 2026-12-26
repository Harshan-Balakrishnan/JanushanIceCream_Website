import StoreStatusBar from "@/components/StoreStatusBar";
import ProductUniverse from "@/components/ProductUniverse";
import FlavourUniverse from "@/components/FlavourUniverse";
import StoryTimeline from "@/components/StoryTimeline";
import ScoopWall from "@/components/ScoopWall";
import PromotionRibbon from "@/components/PromotionRibbon";
import FindJanushan from "@/components/FindJanushan";
import ContactExperience from "@/components/ContactExperience";
import CustomerInfo from "@/components/CustomerInfo";

export default function DiscoverPreview() {
  return (
    <>
      <StoreStatusBar />

      <ProductUniverse />

      <FlavourUniverse />


      <StoryTimeline />

      <PromotionRibbon />

      <ScoopWall />

      <FindJanushan />

      <CustomerInfo />

      <ContactExperience />
    </>
  );
}
