import Link from 'next/link';
import { notFound } from 'next/navigation';
import ArTryOn from '@/components/ArTryOn';
import { withBase } from '@/lib/basePath';
import { getProduct, listProductIds } from '@/lib/products';

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateStaticParams() {
  return listProductIds().map((id) => ({ id }));
}

// Required for `output: 'export'` — only the SKUs in products.json are built.
export const dynamicParams = false;

export default async function TryOnPage({ params }: PageProps) {
  const { id } = await params;
  const product = getProduct(id);
  if (!product || !product.tryOn) notFound();

  return (
    <main className="container">
      <h1 className="title">Try on: {product.name}</h1>
      <p className="subtitle">
        Allow camera access, then hold your hand in front of the camera. The ring
        will track your ring finger in real time.
      </p>

      <ArTryOn
        glb={withBase(product.glb)}
        ringAnchor={product.ringAnchor}
        ringScaleK={product.ringScaleK}
      />

      <div className="btn-row" style={{ marginTop: 16 }}>
        <Link className="btn btn-secondary" href={`/product/${id}`}>
          Back to product
        </Link>
      </div>
    </main>
  );
}
