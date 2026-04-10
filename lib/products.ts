import productsJson from '@/data/products.json';

export type RingAnchor = 'base' | 'mid';

export interface Product {
  name: string;
  description: string;
  glb: string;
  tryOn: boolean;
  ringAnchor: RingAnchor;
  ringScaleK: number;
}

const products = productsJson as Record<string, Product>;

export function getProduct(id: string): Product | null {
  return products[id] ?? null;
}

export function listProductIds(): string[] {
  return Object.keys(products);
}
