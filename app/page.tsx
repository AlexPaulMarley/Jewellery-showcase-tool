import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="container">
      <h1 className="title">Jewellery Showcase</h1>
      <p className="subtitle">
        Scan a product QR code to view a 3D model in your browser, then virtually
        try a ring on with your phone&rsquo;s camera.
      </p>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Get started</h2>
        <p style={{ color: 'var(--muted)' }}>
          Point your camera at a product QR code, or open a sample product directly.
        </p>
        <div className="btn-row">
          <Link className="btn" href="/scan">
            Scan QR code
          </Link>
          <Link className="btn btn-secondary" href="/product/sku-001">
            Sample product
          </Link>
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>How it works</h3>
        <ol style={{ color: 'var(--muted)', lineHeight: 1.6, paddingLeft: 18 }}>
          <li>Scan a QR code linked to a piece of jewellery.</li>
          <li>Inspect the 3D model with touch orbit and lighting.</li>
          <li>Tap &ldquo;Try on&rdquo; to overlay the ring on your finger using your front camera.</li>
        </ol>
      </div>
    </main>
  );
}
