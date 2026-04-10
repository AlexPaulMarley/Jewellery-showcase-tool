import type {
  HandLandmarker as HandLandmarkerType,
  HandLandmarkerResult,
} from '@mediapipe/tasks-vision';

const WASM_BASE =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

/**
 * Wraps the MediaPipe HandLandmarker (Tasks Vision API).
 *
 * Lifecycle:
 *   const tracker = new HandTracker();
 *   await tracker.init();                        // loads WASM + model
 *   const result = tracker.detect(video, ts);    // call inside requestAnimationFrame
 *   tracker.dispose();                           // on unmount
 */
export default class HandTracker {
  private landmarker: HandLandmarkerType | null = null;
  private lastTimestamp = -1;

  async init(): Promise<void> {
    // Dynamic import keeps the (heavy) MediaPipe bundle out of the SSR graph.
    const { FilesetResolver, HandLandmarker } = await import(
      '@mediapipe/tasks-vision'
    );

    const vision = await FilesetResolver.forVisionTasks(WASM_BASE);

    // Try GPU delegate first, fall back to CPU if it fails.
    try {
      this.landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: MODEL_URL,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
    } catch (gpuErr) {
      console.warn('HandLandmarker GPU delegate failed, falling back to CPU:', gpuErr);
      this.landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: MODEL_URL,
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
    }
  }

  detect(video: HTMLVideoElement, timestampMs: number): HandLandmarkerResult | null {
    if (!this.landmarker) return null;
    // detectForVideo requires strictly increasing timestamps.
    if (timestampMs <= this.lastTimestamp) {
      timestampMs = this.lastTimestamp + 1;
    }
    this.lastTimestamp = timestampMs;
    return this.landmarker.detectForVideo(video, timestampMs);
  }

  dispose(): void {
    this.landmarker?.close();
    this.landmarker = null;
  }
}
