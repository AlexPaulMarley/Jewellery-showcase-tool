'use client';

import { useEffect, useState } from 'react';

interface ModelViewerProps {
  src: string;
  alt: string;
  poster?: string;
}

/**
 * Thin client wrapper around Google's <model-viewer> web component.
 * Imports it dynamically because the package touches `window` at module load.
 */
export default function ModelViewer({ src, alt, poster }: ModelViewerProps) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    import('@google/model-viewer')
      .then(() => {
        if (!cancelled) setReady(true);
      })
      .catch((err) => {
        // Don't crash the page if the viewer fails to load — show a fallback below.
        console.error('Failed to load <model-viewer>:', err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!ready) {
    return (
      <div
        style={{
          width: '100%',
          aspectRatio: '1 / 1',
          background: '#000',
          borderRadius: 16,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--muted)',
        }}
      >
        Loading 3D viewer&hellip;
      </div>
    );
  }

  return (
    // @ts-expect-error — custom element, typed in /types/model-viewer.d.ts
    <model-viewer
      src={src}
      alt={alt}
      poster={poster}
      camera-controls
      auto-rotate
      shadow-intensity="1"
      exposure="1"
      ar
      ar-modes="webxr scene-viewer quick-look"
      style={{
        width: '100%',
        aspectRatio: '1 / 1',
        background: '#000',
        borderRadius: 16,
      }}
    />
  );
}
