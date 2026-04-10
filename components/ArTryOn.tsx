'use client';

import { useEffect, useRef, useState } from 'react';
import HandTracker from './HandTracker';
import RingOverlay from './RingOverlay';
import type { RingAnchor } from './RingOverlay';

interface ArTryOnProps {
  glb: string;
  ringAnchor: RingAnchor;
  ringScaleK: number;
}

type Status = 'idle' | 'starting' | 'running' | 'error';

const TARGET_FPS = 30;
const FRAME_INTERVAL_MS = 1000 / TARGET_FPS;

/**
 * Owns the entire WebAR pipeline:
 *   - getUserMedia (front camera)
 *   - MediaPipe HandLandmarker (via HandTracker)
 *   - three.js overlay (via RingOverlay)
 *
 * The video element and the WebGL canvas are stacked absolutely; both are
 * mirrored via CSS so the front camera feels natural to the user. We do NOT
 * also flip landmark x — that would correct twice.
 */
export default function ArTryOn({ glb, ringAnchor, ringScaleK }: ArTryOnProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [status, setStatus] = useState<Status>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;
    let tracker: HandTracker | null = null;
    let overlay: RingOverlay | null = null;
    let rafId = 0;
    let lastFrameTs = 0;
    let resizeObs: ResizeObserver | null = null;

    async function start() {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!video || !canvas || !container) return;

      try {
        setStatus('starting');

        // 1. Camera. Front-facing so the user sees their own hand.
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30, max: 30 },
          },
          audio: false,
        });
        if (cancelled) return;

        video.srcObject = stream;
        video.playsInline = true;
        video.muted = true;
        await video.play();

        // 2. MediaPipe.
        tracker = new HandTracker();
        await tracker.init();
        if (cancelled) return;

        // 3. Three.js overlay.
        overlay = new RingOverlay(canvas, { ringAnchor, ringScaleK });
        await overlay.loadRing(glb);
        if (cancelled) return;

        // Keep canvas size in sync with the rendered video element.
        const sync = () => {
          if (!overlay || !container) return;
          const rect = container.getBoundingClientRect();
          overlay.resize(rect.width, rect.height);
        };
        sync();
        resizeObs = new ResizeObserver(sync);
        resizeObs.observe(container);

        setStatus('running');

        // 4. Render loop. Throttled to ~30fps.
        const tick = () => {
          rafId = requestAnimationFrame(tick);
          if (!tracker || !overlay || !video) return;
          if (video.readyState < 2) return;

          const now = performance.now();
          if (now - lastFrameTs < FRAME_INTERVAL_MS) return;
          lastFrameTs = now;

          const result = tracker.detect(video, now);
          overlay.update(result, now);
          overlay.render();
        };
        rafId = requestAnimationFrame(tick);
      } catch (err) {
        if (cancelled) return;
        console.error(err);
        const message = err instanceof Error ? err.message : String(err);
        setErrorMsg(
          message.includes('NotAllowed') || message.includes('Permission')
            ? 'Camera permission was denied. Allow camera access and reload the page.'
            : message,
        );
        setStatus('error');
      }
    }

    start();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      resizeObs?.disconnect();
      overlay?.dispose();
      tracker?.dispose();
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
      const v = videoRef.current;
      if (v) v.srcObject = null;
    };
  }, [glb, ringAnchor, ringScaleK]);

  return (
    <div>
      <div
        ref={containerRef}
        style={{
          position: 'relative',
          width: '100%',
          aspectRatio: '3 / 4',
          background: '#000',
          borderRadius: 16,
          overflow: 'hidden',
        }}
      >
        <video
          ref={videoRef}
          playsInline
          muted
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            // Front camera mirrored for natural self-view.
            transform: 'scaleX(-1)',
          }}
        />
        <canvas
          ref={canvasRef}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            // Mirror the overlay to match the video. Do NOT also flip landmark x.
            transform: 'scaleX(-1)',
            pointerEvents: 'none',
          }}
        />
        {status !== 'running' && status !== 'error' && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--muted)',
              background: 'rgba(0,0,0,0.4)',
            }}
          >
            {status === 'starting' ? 'Starting camera & loading model…' : 'Tap "Start" to begin'}
          </div>
        )}
      </div>
      {errorMsg && <div className="error">{errorMsg}</div>}
      <p style={{ color: 'var(--muted)', fontSize: 14, marginTop: 12 }}>
        Hold your hand in front of the camera and spread your fingers slightly. The ring
        will appear on your ring finger.
      </p>
    </div>
  );
}
