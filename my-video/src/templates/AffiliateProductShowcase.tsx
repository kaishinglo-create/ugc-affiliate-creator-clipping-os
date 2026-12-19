import React from 'react';
import { ProductShowcase, type ProductShowcaseProps } from './ProductShowcase';
export type AffiliateProductShowcaseProps = ProductShowcaseProps;
export const AffiliateProductShowcase: React.FC<AffiliateProductShowcaseProps> = (p) => <ProductShowcase {...p} />;
