import React from 'react';
import { TikTokProductShort } from './TikTokProductShort';
export type YouTubeShortProps = { hook?: string; productName?: string; cta?: string };
export const YouTubeShort: React.FC<YouTubeShortProps> = (p) => <TikTokProductShort {...p} hook={p.hook ?? 'You need to see this'} cta={p.cta ?? 'Subscribe + shop'} />;
