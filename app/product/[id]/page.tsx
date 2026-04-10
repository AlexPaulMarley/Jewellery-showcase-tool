import Link from 'next/link';
import { notFound } from 'next/navigation';
import ModelViewer from '@/components/ModelViewer';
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

export default async function ProductPage({ params }: PageProps) {
  const { id } = await params;
  const product = getProduct(id);
  if (!product) notFound();

  return (
    <main className="container">
      <h1 className="title">{product.name}</h1>
      <p className="subtitle">{product.description}</p>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <ModelViewer src={withBase(product.glb)} alt={product.name} />
      </div>

      <div className="btn-row" style={{ marginTop: 16 }}>
        {product.tryOn && (
          <Link className="btn" href={`/try-on/${id}`}>
            Try it on
          </Link>
        )}
        <Link className="btn btn-secondary" href="/scan">
          Scan another
        </Link>
      </div>
    </main>
  );
}
