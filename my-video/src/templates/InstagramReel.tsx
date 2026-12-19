import React from 'react';
import { TikTokProductShort } from './TikTokProductShort';
export type InstagramReelProps = { hook?: string; productName?: string; cta?: string };
export const InstagramReel: React.FC<InstagramReelProps> = (p) => <TikTokProductShort {...p} hook={p.hook ?? 'New reel: this product is wild'} cta={p.cta ?? 'Shop now'} />;
