import Link from 'next/link';
import QrScanner from '@/components/QrScanner';

export const metadata = {
  title: 'Scan a product — Jewellery Showcase',
};

export default function ScanPage() {
  return (
    <main className="container">
      <h1 className="title">Scan a QR code</h1>
      <p className="subtitle">
        Point your camera at a product QR code. You&rsquo;ll be taken to the 3D viewer
        as soon as it&rsquo;s detected.
      </p>

      <QrScanner />

      <div style={{ marginTop: 24 }}>
        <Link className="btn btn-secondary" href="/">
          Back
        </Link>
      </div>
    </main>
  );
}
