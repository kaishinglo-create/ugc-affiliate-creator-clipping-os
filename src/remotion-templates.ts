import { z } from 'zod';

export type RemotionFormat = '9:16' | '16:9' | '1:1' | '4:5';

export interface RemotionTemplateDefinition {
  id: string;
  name: string;
  category: string;
  compositionId: string;
  version: string;
  supportedFormats: RemotionFormat[];
  defaultProps: Record<string, unknown>;
  durationFrames: number;
  fps: number;
  width: number;
  height: number;
  requiredMedia: string[];
  supportedFeatures: string[];
  status: 'AVAILABLE' | 'DECLARED';
}

const formatSize: Record<RemotionFormat, { width: number; height: number }> = {
  '16:9': { width: 1920, height: 1080 },
  '9:16': { width: 1080, height: 1920 },
  '1:1': { width: 1080, height: 1080 },
  '4:5': { width: 1080, height: 1350 },
};

function def(t: Omit<RemotionTemplateDefinition, 'width' | 'height' | 'fps' | 'durationFrames'> & { durationFrames?: number; fps?: number; width?: number; height?: number }): RemotionTemplateDefinition {
  const base = formatSize[t.supportedFormats[0] ?? '16:9'];
  return { fps: 30, durationFrames: 900, width: base.width, height: base.height, ...t };
}

// Registry: AVAILABLE = real composition exists in my-video; DECLARED = contract defined, composition pending.
export const REMOTION_TEMPLATE_REGISTRY: RemotionTemplateDefinition[] = [
  def({ id: 'ugc-product-trailer', name: 'UGC Product Trailer', category: 'promo', compositionId: 'UgcOsTrailer', version: '1.0.0', supportedFormats: ['16:9'], defaultProps: {}, durationFrames: 900, requiredMedia: ['dashboardReference'], supportedFeatures: ['branding','captions','cta','dashboard-reference'], status: 'AVAILABLE' }),
  def({ id: 'ugc-product-ad', name: 'UGC Product Advertisement', category: 'ads', compositionId: 'UgcProductAd', version: '1.0.0', supportedFormats: ['9:16','16:9','1:1'], defaultProps: { productName: '', headline: '', cta: '' }, requiredMedia: ['productImage'], supportedFeatures: ['product','cta','price-overlay'], status: 'AVAILABLE' }),
  def({ id: 'tiktok-product-short', name: 'TikTok Product Short', category: 'short-form', compositionId: 'TikTokProductShort', version: '1.0.0', supportedFormats: ['9:16'], defaultProps: { hook: '', cta: '' }, requiredMedia: ['productVideo'], supportedFeatures: ['hook','captions','cta'], status: 'AVAILABLE' }),
  def({ id: 'instagram-reel', name: 'Instagram Reel', category: 'short-form', compositionId: 'InstagramReel', version: '1.0.0', supportedFormats: ['9:16'], defaultProps: { hook: '', cta: '' }, requiredMedia: ['productVideo'], supportedFeatures: ['hook','captions','cta'], status: 'AVAILABLE' }),
  def({ id: 'youtube-short', name: 'YouTube Short', category: 'short-form', compositionId: 'YouTubeShort', version: '1.0.0', supportedFormats: ['9:16'], defaultProps: { hook: '', cta: '' }, requiredMedia: ['productVideo'], supportedFeatures: ['hook','captions','cta'], status: 'AVAILABLE' }),
  def({ id: 'faceless-video', name: 'Faceless Video', category: 'creator', compositionId: 'FacelessVideo', version: '1.0.0', supportedFormats: ['9:16','16:9'], defaultProps: { script: '' }, requiredMedia: ['backgroundVideo'], supportedFeatures: ['captions','voiceover','broll'], status: 'AVAILABLE' }),
  def({ id: 'affiliate-product-showcase', name: 'Affiliate Product Showcase', category: 'affiliate', compositionId: 'AffiliateProductShowcase', version: '1.0.0', supportedFormats: ['16:9','9:16','1:1'], defaultProps: { productName: '', benefits: [] }, requiredMedia: ['productImage'], supportedFeatures: ['product','benefits','cta'], status: 'AVAILABLE' }),
  def({ id: 'product-comparison', name: 'Product Comparison', category: 'affiliate', compositionId: 'ProductComparison', version: '1.0.0', supportedFormats: ['16:9','1:1'], defaultProps: { leftName: '', rightName: '' }, requiredMedia: ['productImage'], supportedFeatures: ['comparison','cta'], status: 'AVAILABLE' }),
  def({ id: 'before-after', name: 'Before / After', category: 'ads', compositionId: 'BeforeAfter', version: '1.0.0', supportedFormats: ['9:16','1:1','16:9'], defaultProps: {}, requiredMedia: ['beforeImage','afterImage'], supportedFeatures: ['comparison'], status: 'AVAILABLE' }),
  def({ id: 'book-trailer', name: 'Book Trailer', category: 'kdp', compositionId: 'BookTrailer', version: '1.0.0', supportedFormats: ['16:9','9:16'], defaultProps: { bookTitle: '', author: '' }, requiredMedia: ['bookCover'], supportedFeatures: ['cover','cta'], status: 'AVAILABLE' }),
  def({ id: 'cta-video', name: 'CTA Video', category: 'ads', compositionId: 'CtaVideo', version: '1.0.0', supportedFormats: ['16:9'], defaultProps: { headline: 'Ready to scale your UGC?', cta: 'Start now', brand: 'UGC OS' }, durationFrames: 150, requiredMedia: [], supportedFeatures: ['cta','branding'], status: 'AVAILABLE' }),
  def({ id: 'data-visualization', name: 'Data Visualization', category: 'analytics', compositionId: 'DataVisualization', version: '1.0.0', supportedFormats: ['16:9','1:1'], defaultProps: { title: '', metrics: [] }, requiredMedia: [], supportedFeatures: ['charts','labels'], status: 'AVAILABLE' }),
  def({ id: 'dashboard-showcase', name: 'Dashboard Showcase', category: 'product', compositionId: 'DashboardShowcase', version: '1.0.0', supportedFormats: ['16:9'], defaultProps: {}, requiredMedia: ['dashboardReference'], supportedFeatures: ['dashboard-reference','branding'], status: 'AVAILABLE' }),
  def({ id: 'animated-intro', name: 'Animated Intro', category: 'branding', compositionId: 'AnimatedIntro', version: '1.0.0', supportedFormats: ['16:9'], defaultProps: { brandName: 'UGC OS', tagline: 'Create. Scale. Dominate.' }, durationFrames: 120, requiredMedia: [], supportedFeatures: ['branding'], status: 'AVAILABLE' }),
  def({ id: 'animated-outro', name: 'Animated Outro', category: 'branding', compositionId: 'AnimatedOutro', version: '1.0.0', supportedFormats: ['16:9','9:16','1:1'], defaultProps: { cta: '' }, requiredMedia: ['logo'], supportedFeatures: ['logo','cta'], status: 'AVAILABLE' }),
  def({ id: 'subtitle-overlay', name: 'Subtitle Overlay', category: 'clipping', compositionId: 'SubtitleOverlay', version: '1.0.0', supportedFormats: ['9:16','16:9'], defaultProps: {}, requiredMedia: ['sourceVideo','captions'], supportedFeatures: ['captions'], status: 'AVAILABLE' }),
  def({ id: 'clipping-highlight', name: 'Clipping Highlight', category: 'clipping', compositionId: 'ClippingHighlight', version: '1.0.0', supportedFormats: ['9:16','16:9'], defaultProps: { hook: '' }, requiredMedia: ['sourceVideo'], supportedFeatures: ['hook','captions','branding'], status: 'AVAILABLE' }),
  def({ id: 'product-price-overlay', name: 'Product Price Overlay', category: 'affiliate', compositionId: 'ProductPriceOverlay', version: '1.0.0', supportedFormats: ['9:16','1:1'], defaultProps: { productName: '', priceLabel: '' }, requiredMedia: ['productImage'], supportedFeatures: ['price-overlay','cta'], status: 'AVAILABLE' }),
  def({ id: 'social-proof', name: 'Social Proof', category: 'ads', compositionId: 'SocialProof', version: '1.0.0', supportedFormats: ['9:16','1:1','16:9'], defaultProps: { quotes: [] }, requiredMedia: [], supportedFeatures: ['quotes','branding'], status: 'AVAILABLE' }),
  def({ id: 'feature-explainer', name: 'Feature Explainer', category: 'product', compositionId: 'FeatureExplainer', version: '1.0.0', supportedFormats: ['16:9','9:16'], defaultProps: { featureName: '', benefits: [] }, requiredMedia: [], supportedFeatures: ['explainer','cta'], status: 'AVAILABLE' }),
  def({ id: 'campaign-recap', name: 'Campaign Recap', category: 'analytics', compositionId: 'CampaignRecap', version: '1.0.0', supportedFormats: ['16:9','1:1'], defaultProps: { campaignName: '', metrics: [] }, requiredMedia: [], supportedFeatures: ['charts','branding'], status: 'AVAILABLE' }),
  def({ id: 'ugc-os-product-showcase', name: 'UGC OS Product Showcase (30s Portrait)', category: 'product', compositionId: 'UgcOsProductShowcase', version: '1.0.0', supportedFormats: ['9:16'], defaultProps: { variant: 'A' }, durationFrames: 900, requiredMedia: [], supportedFeatures: ['german-copy','subtitles','screenshots','voice-optional'], status: 'AVAILABLE' }),
];

export function listRemotionTemplates(): RemotionTemplateDefinition[] {
  return [...REMOTION_TEMPLATE_REGISTRY];
}

export function getRemotionTemplate(id: string): RemotionTemplateDefinition | undefined {
  return REMOTION_TEMPLATE_REGISTRY.find((t) => t.id === id);
}

export const remotionTemplateSelectionSchema = z.object({
  templateId: z.string().min(1),
  format: z.enum(['9:16', '16:9', '1:1', '4:5']).optional(),
});
