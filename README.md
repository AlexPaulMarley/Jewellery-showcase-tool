# Jewellery Showcase Tool

A Next.js + WebAR app that lets users:

1. **Scan** a product QR code on their phone.
2. **View** an interactive 3D GLB model of the jewellery.
3. **Try on** rings via the front camera, with the model locked to the user's
   ring finger by MediaPipe Hand Landmarker hand tracking.

Built for hosting on Vercel.

## Stack

- **Next.js 15** (App Router) + React 19
- **`@google/model-viewer`** — static 3D viewer (orbit, lighting, AR Quick Look on iOS)
- **`html5-qrcode`** — QR code scanning
- **`@mediapipe/tasks-vision`** — `HandLandmarker` (Tasks Vision API) for 21 hand landmarks per hand
- **`three`** — WebGL overlay that renders the GLB ring on top of the camera feed

## Project layout

```
app/
  page.tsx                 Landing page
  scan/page.tsx            QR scanner
  product/[id]/page.tsx    3D viewer (model-viewer)
  try-on/[id]/page.tsx     WebAR try-on
components/
  QrScanner.tsx            html5-qrcode wrapper
  ModelViewer.tsx          <model-viewer> wrapper
  ArTryOn.tsx              Owns video + canvas + lifecycle
  HandTracker.ts           MediaPipe HandLandmarker wrapper
  RingOverlay.ts           three.js scene + ring pose math
  LowPassFilter.ts         EMA + slerp smoothing
lib/
  products.ts              Manifest accessor
  math.ts                  vec3 helpers
data/
  products.json            Product manifest, keyed by SKU
public/
  models/                  Place your .glb files here
```

## Adding products

Edit `data/products.json`:

```json
{
  "sku-001": {
    "name": "Classic Solitaire",
    "description": "…",
    "glb": "/models/ring-001.glb",
    "tryOn": true,
    "ringAnchor": "base",
    "ringScaleK": 0.0025
  }
}
```

Then drop the corresponding `.glb` file under `public/models/`. The static
`/product/[id]` and `/try-on/[id]` routes are pre-rendered for each id via
`generateStaticParams`.

QR codes should encode a URL like `https://<your-app>.vercel.app/product/sku-001`
so they also work when opened directly.

## Local development

```bash
npm install
npm run dev:https     # next dev --experimental-https — required for camera APIs
```

Then open `https://localhost:3000` on your phone's browser (same Wi-Fi). Camera
APIs only work over HTTPS or `localhost`.

Alternatively expose `npm run dev` via [`ngrok`](https://ngrok.com/):

```bash
ngrok http 3000
```

## How the WebAR ring tracking works

(See `components/RingOverlay.ts` for the implementation.)

1. **Camera**: `getUserMedia({ facingMode: 'user' })` — front camera, 1280×720,
   30 fps. The video element is mirrored via CSS `transform: scaleX(-1)` so the
   user sees a natural mirror image.
2. **MediaPipe**: `HandLandmarker.createFromOptions(...)` with `runningMode: 'VIDEO'`
   and `numHands: 2`. The model and WASM bundle load from a CDN. We try the
   GPU delegate first and fall back to CPU on failure.
3. **Per-frame detection**: `handLandmarker.detectForVideo(video, performance.now())`
   inside `requestAnimationFrame`, throttled to ~30 fps. It returns 21 landmarks
   per hand in two coordinate spaces:
   - `landmarks` — normalized image coords `[0..1]`
   - `worldLandmarks` — meters, hand-local frame, origin at the wrist
4. **Ring anchor**: the ring sits on landmarks 13 (MCP) and 14 (PIP) for "base"
   placement, biased slightly toward PIP, or between 14/15 for "mid".
5. **Position** (from normalized landmarks): convert to NDC and place the ring
   in an `OrthographicCamera` covering `(-1..1, -1..1)`. Working in NDC
   eliminates FOV/aspect matching with the underlying video.
6. **Orientation** (from world landmarks):
   - `fingerDir = normalize(P15 − P14)`
   - `across   = normalize(P17 − P5)` (pinkyMCP − indexMCP, across the palm)
   - `palmNormal = normalize(across × fingerDir)`
   - `sideways  = normalize(fingerDir × palmNormal)`  ← ring band axis
   - Build a `Matrix4` basis from `(sideways, fingerDir, palmNormal)` and
     extract a quaternion.
7. **Scale**: pixel distance between landmarks 14 and 15 is a finger-thickness
   proxy; multiply by the per-product `ringScaleK` constant.
8. **Smoothing**: position and scale go through an EMA
   (`s_t = α x_t + (1 − α) s_{t-1}`, α ≈ 0.5); rotation goes through `Quaternion.slerp`.
   Without this the ring jitters by a few pixels every frame.
9. **Hide on miss**: if no hand is detected for >300 ms the ring is hidden.

## Verification checklist

1. `npm run dev:https`, open `https://localhost:3000` in desktop Chrome.
2. Visit `/product/sku-001` — the 3D viewer should render with orbit controls.
3. Deploy to Vercel (or run via `ngrok`) and open `/scan` on a real phone.
4. Generate a test QR code pointing at `https://<host>/product/sku-001`. Scan it.
5. Tap "Try on" — verify camera permission prompt, mirrored video, ring tracks
   the ring finger, hides when the hand leaves frame, rotates with finger
   pitch/roll.
6. Performance: Chrome remote-device DevTools — confirm ~30 fps and inference
   under ~80 ms. Toggle GPU/CPU delegate to confirm the fallback path works.
