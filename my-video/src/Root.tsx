import { Composition } from "remotion";
import { NewComposition } from "./NewComposition";
import { MyComposition } from "./Composition";
import { UgcOsTrailer, UGC_OS_TRAILER } from "./UgcOsTrailer";
import { CtaVideo } from "./templates/CtaVideo";
import { AnimatedIntro } from "./templates/AnimatedIntro";
import { AnimatedOutro } from "./templates/AnimatedOutro";
import { ProductShowcase } from "./templates/ProductShowcase";
import { AffiliateProductShowcase } from "./templates/AffiliateProductShowcase";
import { ProductComparison } from "./templates/ProductComparison";
import { BeforeAfter } from "./templates/BeforeAfter";
import { BookTrailer } from "./templates/BookTrailer";
import { DataVisualization } from "./templates/DataVisualization";
import { DashboardShowcase } from "./templates/DashboardShowcase";
import { FeatureExplainer } from "./templates/FeatureExplainer";
import { CampaignRecap } from "./templates/CampaignRecap";
import { SocialProof } from "./templates/SocialProof";
import { UgcProductAd } from "./templates/UgcProductAd";
import { TikTokProductShort } from "./templates/TikTokProductShort";
import { InstagramReel } from "./templates/InstagramReel";
import { YouTubeShort } from "./templates/YouTubeShort";
import { FacelessVideo } from "./templates/FacelessVideo";
import { SubtitleOverlay } from "./templates/SubtitleOverlay";
import { ClippingHighlight } from "./templates/ClippingHighlight";
import { ProductPriceOverlay } from "./templates/ProductPriceOverlay";
import { UgcOsProductShowcase } from "./templates/UgcOsProductShowcase";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <MyComposition />
      <Composition id="NewComposition" component={NewComposition} durationInFrames={600} fps={30} width={1280} height={720} />
      <Composition id={UGC_OS_TRAILER.id} component={UgcOsTrailer} durationInFrames={UGC_OS_TRAILER.durationInFrames} fps={UGC_OS_TRAILER.fps} width={UGC_OS_TRAILER.width} height={UGC_OS_TRAILER.height} />
      <Composition id="CtaVideo" component={CtaVideo} durationInFrames={150} fps={30} width={1920} height={1080} />
      <Composition id="AnimatedIntro" component={AnimatedIntro} durationInFrames={120} fps={30} width={1920} height={1080} />
      <Composition id="AnimatedOutro" component={AnimatedOutro} durationInFrames={120} fps={30} width={1920} height={1080} />
      <Composition id="ProductShowcase" component={ProductShowcase} durationInFrames={300} fps={30} width={1920} height={1080} />
      <Composition id="AffiliateProductShowcase" component={AffiliateProductShowcase} durationInFrames={300} fps={30} width={1920} height={1080} />
      <Composition id="ProductComparison" component={ProductComparison} durationInFrames={300} fps={30} width={1920} height={1080} />
      <Composition id="BeforeAfter" component={BeforeAfter} durationInFrames={180} fps={30} width={1920} height={1080} />
      <Composition id="BookTrailer" component={BookTrailer} durationInFrames={300} fps={30} width={1920} height={1080} />
      <Composition id="DataVisualization" component={DataVisualization} durationInFrames={240} fps={30} width={1920} height={1080} />
      <Composition id="DashboardShowcase" component={DashboardShowcase} durationInFrames={240} fps={30} width={1920} height={1080} />
      <Composition id="FeatureExplainer" component={FeatureExplainer} durationInFrames={240} fps={30} width={1920} height={1080} />
      <Composition id="CampaignRecap" component={CampaignRecap} durationInFrames={240} fps={30} width={1920} height={1080} />
      <Composition id="SocialProof" component={SocialProof} durationInFrames={240} fps={30} width={1920} height={1080} />
      <Composition id="UgcProductAd" component={UgcProductAd} durationInFrames={240} fps={30} width={1920} height={1080} />
      <Composition id="TikTokProductShort" component={TikTokProductShort} durationInFrames={180} fps={30} width={1080} height={1920} />
      <Composition id="InstagramReel" component={InstagramReel} durationInFrames={180} fps={30} width={1080} height={1920} />
      <Composition id="YouTubeShort" component={YouTubeShort} durationInFrames={180} fps={30} width={1080} height={1920} />
      <Composition id="FacelessVideo" component={FacelessVideo} durationInFrames={300} fps={30} width={1920} height={1080} />
      <Composition id="SubtitleOverlay" component={SubtitleOverlay} durationInFrames={150} fps={30} width={1920} height={1080} />
      <Composition id="ClippingHighlight" component={ClippingHighlight} durationInFrames={180} fps={30} width={1920} height={1080} />
      <Composition id="ProductPriceOverlay" component={ProductPriceOverlay} durationInFrames={150} fps={30} width={1080} height={1920} />
      <Composition id="UgcOsProductShowcase" component={UgcOsProductShowcase} durationInFrames={900} fps={30} width={480} height={854} />
    </>
  );
};
