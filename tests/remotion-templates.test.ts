import { describe, it, expect } from 'vitest';
import { getRemotionTemplate, listRemotionTemplates, REMOTION_TEMPLATE_REGISTRY } from '../src/remotion-templates.js';

describe('remotion template registry', () => {
  it('contains the 20 required template definitions (+ available trailer)', () => {
    expect(listRemotionTemplates().length).toBeGreaterThanOrEqual(20);
  });

  it('has unique IDs and composition IDs', () => {
    const ids = REMOTION_TEMPLATE_REGISTRY.map((t) => t.id);
    const comp = REMOTION_TEMPLATE_REGISTRY.map((t) => t.compositionId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(comp).size).toBe(comp.length);
  });

  it('marks templates with real compositions as AVAILABLE', () => {
    const available = REMOTION_TEMPLATE_REGISTRY.filter((t) => t.status === 'AVAILABLE');
    expect(available.length).toBeGreaterThanOrEqual(20);
    expect(getRemotionTemplate('ugc-product-trailer')?.compositionId).toBe('UgcOsTrailer');
    expect(getRemotionTemplate('cta-video')?.compositionId).toBe('CtaVideo');
  });

  it('covers required categories/formats', () => {
    const ids = new Set(REMOTION_TEMPLATE_REGISTRY.map((t) => t.id));
    for (const required of ['ugc-product-ad','tiktok-product-short','instagram-reel','youtube-short','faceless-video','affiliate-product-showcase','product-comparison','before-after','book-trailer','cta-video','data-visualization','dashboard-showcase','animated-intro','animated-outro','subtitle-overlay','clipping-highlight','product-price-overlay','social-proof','feature-explainer','campaign-recap']) {
      expect(ids.has(required)).toBe(true);
    }
  });
});
