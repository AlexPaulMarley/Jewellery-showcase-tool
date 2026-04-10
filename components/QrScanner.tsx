'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

const READER_ID = 'qr-reader';

/**
 * Wraps html5-qrcode and routes to /product/[id] when a QR is decoded.
 *
 * The QR payload is expected to be one of:
 *   - a full URL containing /product/<id> (preferred — also works when opened directly)
 *   - a bare product id (e.g. "sku-001")
 */
export default function QrScanner() {
  const router = useRouter();
  const scannerRef = useRef<unknown>(null);
  const handledRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(true);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        // Dynamic import — html5-qrcode touches `window` and only runs client-side.
        const mod = await import('html5-qrcode');
        if (cancelled) return;

        const Html5Qrcode = mod.Html5Qrcode;
        const scanner = new Html5Qrcode(READER_ID, { verbose: false });
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 260, height: 260 } },
          (decodedText: string) => {
            if (handledRef.current) return;
            const id = extractProductId(decodedText);
            if (!id) return;
            handledRef.current = true;
            // Stop in the background; navigation should not wait on it.
            scanner.stop().catch(() => {});
            router.push(`/product/${id}`);
          },
          () => {
            // Per-frame decode failures are normal; ignore.
          },
        );
        if (!cancelled) setStarting(false);
      } catch (err) {
        if (cancelled) return;
        const message =
          err instanceof Error ? err.message : 'Failed to start camera.';
        setError(
          message.includes('NotAllowed') || message.includes('Permission')
            ? 'Camera permission was denied. Allow camera access and reload the page.'
            : message,
        );
        setStarting(false);
      }
    })();

    return () => {
      cancelled = true;
      const scanner = scannerRef.current as
        | { stop: () => Promise<void>; clear: () => void }
        | null;
      if (scanner) {
        scanner.stop().catch(() => {}).finally(() => {
          try {
            scanner.clear();
          } catch {
            /* ignore */
          }
        });
      }
    };
  }, [router]);

  return (
    <div>
      <div
        id={READER_ID}
        style={{
          width: '100%',
          maxWidth: 480,
          margin: '0 auto',
          background: '#000',
          borderRadius: 16,
          overflow: 'hidden',
          aspectRatio: '1 / 1',
        }}
      />
      {starting && !error && (
        <p style={{ color: 'var(--muted)', textAlign: 'center', marginTop: 12 }}>
          Starting camera&hellip;
        </p>
      )}
      {error && <div className="error">{error}</div>}
    </div>
  );
}

function extractProductId(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  // Try to parse as URL first.
  try {
    const url = new URL(trimmed);
    const match = url.pathname.match(/\/product\/([^/?#]+)/);
    if (match) return decodeURIComponent(match[1]);
  } catch {
    // not a URL — fall through
  }

  // Bare id like "sku-001"
  if (/^[a-z0-9_-]+$/i.test(trimmed)) return trimmed;

  return null;
}
