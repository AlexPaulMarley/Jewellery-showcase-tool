import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { HandLandmarkerResult } from '@mediapipe/tasks-vision';

import {
  cross,
  dist2D,
  mix,
  normalize,
  sub,
  type Vec3,
} from '@/lib/math';
import { QuatSlerp, ScalarEma, Vec3Ema } from './LowPassFilter';

export type RingAnchor = 'base' | 'mid';

export interface RingOverlayOptions {
  ringAnchor: RingAnchor;
  ringScaleK: number;
}

// Hand landmark indices (MediaPipe):
//   0  wrist
//   5  index MCP        17 pinky MCP
//   13 ring MCP         14 ring PIP        15 ring DIP        16 ring TIP
const RING_MCP = 13;
const RING_PIP = 14;
const RING_DIP = 15;
const INDEX_MCP = 5;
const PINKY_MCP = 17;

const HIDE_AFTER_MS = 300;

/**
 * Owns the three.js scene that overlays a ring GLB on the user's ring finger.
 *
 * Coordinate system: an OrthographicCamera covers NDC (-1..1, -1..1), so we
 * place the ring in NDC space directly. This avoids matching FOV / aspect to
 * the underlying video element.
 *
 * Position is computed from `landmarks` (normalized 0..1 in image space).
 * Rotation is built from `worldLandmarks` (meters, origin at wrist) so the
 * basis stays stable regardless of the screen aspect ratio.
 */
export default class RingOverlay {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.OrthographicCamera;

  private ring: THREE.Object3D | null = null;
  private lastSeenTs = 0;

  // Smoothing filters keep the ring from jittering frame-to-frame.
  private readonly posFilter = new Vec3Ema(0.5);
  private readonly scaleFilter = new ScalarEma(0.4);
  private readonly quatFilter = new QuatSlerp(0.4);

  // Reusable scratch quaternion to avoid GC churn in the render loop.
  private readonly tmpQuat = new THREE.Quaternion();

  constructor(
    canvas: HTMLCanvasElement,
    private readonly options: RingOverlayOptions,
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      premultipliedAlpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x000000, 0);

    this.scene = new THREE.Scene();

    // NDC ortho camera: x,y in [-1,1], z in [-10,10].
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
    this.camera.position.set(0, 0, 5);
    this.camera.lookAt(0, 0, 0);

    // Lighting tuned for shiny metal.
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const key = new THREE.DirectionalLight(0xffffff, 1.2);
    key.position.set(0.5, 1, 1);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, 0.4);
    fill.position.set(-1, -0.5, 0.5);
    this.scene.add(fill);
  }

  resize(width: number, height: number): void {
    this.renderer.setSize(width, height, false);
  }

  async loadRing(url: string): Promise<void> {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(url);
    const mesh = gltf.scene;

    // Normalize the model's intrinsic scale: bound it to roughly unit size so
    // RING_SCALE_K stays in a sensible range across models.
    const box = new THREE.Box3().setFromObject(mesh);
    const size = new THREE.Vector3();
    box.getSize(size);
    const longest = Math.max(size.x, size.y, size.z) || 1;
    mesh.scale.setScalar(1 / longest);

    // Centre the geometry on its origin so rotations pivot correctly.
    const centre = new THREE.Vector3();
    box.getCenter(centre).divideScalar(longest);
    mesh.position.sub(centre);

    // Wrap in a group so we can apply our own pose without disturbing the
    // model's normalization transform.
    const wrapper = new THREE.Group();
    wrapper.add(mesh);
    wrapper.visible = false;

    if (this.ring) this.scene.remove(this.ring);
    this.ring = wrapper;
    this.scene.add(wrapper);
  }

  /**
   * Update the ring pose from a HandLandmarker result.
   * Call once per detection. Then call render() once per RAF frame.
   */
  update(result: HandLandmarkerResult | null, nowMs: number): void {
    if (!this.ring) return;

    const landmarks = result?.landmarks ?? [];
    const worldLandmarks = result?.worldLandmarks ?? [];

    if (landmarks.length === 0) {
      // Hide after a short grace period to avoid flicker.
      if (nowMs - this.lastSeenTs > HIDE_AFTER_MS) {
        this.ring.visible = false;
        this.posFilter.reset();
        this.scaleFilter.reset();
        this.quatFilter.reset();
      }
      return;
    }

    // Pick the best hand: prefer the right hand if MediaPipe labelled one,
    // otherwise the first detected.
    const handIdx = pickHand(result?.handedness ?? []);
    const lm = landmarks[handIdx];
    const wlm = worldLandmarks[handIdx] ?? lm;

    this.lastSeenTs = nowMs;
    this.ring.visible = true;

    // --- 1. Position (screen space, from normalized landmarks) -----------
    const baseAnchor =
      this.options.ringAnchor === 'mid'
        ? mix(lm[RING_PIP], lm[RING_DIP], 0.5)
        : mix(lm[RING_MCP], lm[RING_PIP], 0.55); // base, biased toward PIP

    // Convert normalized image coords -> NDC (y is flipped).
    const ndcRaw: Vec3 = {
      x: baseAnchor.x * 2 - 1,
      y: -(baseAnchor.y * 2 - 1),
      z: 0,
    };
    const ndc = this.posFilter.update(ndcRaw);
    this.ring.position.set(ndc.x, ndc.y, 0);

    // --- 2. Orientation (from world landmarks, meters) ------------------
    // Build a right-handed basis on the finger:
    //   fingerDir   = along the finger      (PIP -> DIP)
    //   palmNormal  = out of the palm       (across × fingerDir)
    //   sideways    = ring-axis (through the band)
    const fingerDir = normalize(sub(wlm[RING_DIP], wlm[RING_PIP]));
    const across = normalize(sub(wlm[PINKY_MCP], wlm[INDEX_MCP]));
    let palmNormal = normalize(cross(across, fingerDir));
    if (lengthSq(palmNormal) < 1e-6) {
      // Degenerate case (fingers collinear) — pick an arbitrary normal.
      palmNormal = { x: 0, y: 0, z: 1 };
    }
    const sideways = normalize(cross(fingerDir, palmNormal));

    // THREE world space and MediaPipe world landmarks both have y-down for the
    // image but world landmarks are in a hand-local frame; we feed the basis
    // straight into a rotation matrix and let the smoothed slerp absorb any
    // residual sign issues for the user-facing camera.
    const m = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(sideways.x, sideways.y, sideways.z),
      new THREE.Vector3(fingerDir.x, fingerDir.y, fingerDir.z),
      new THREE.Vector3(palmNormal.x, palmNormal.y, palmNormal.z),
    );
    this.tmpQuat.setFromRotationMatrix(m);
    const smoothQuat = this.quatFilter.update(this.tmpQuat);
    this.ring.quaternion.copy(smoothQuat);

    // --- 3. Scale (from on-screen finger thickness) ---------------------
    // Use the in-image distance between PIP and DIP as a proxy for finger
    // thickness on screen. Multiply by the per-product tuning constant.
    const fingerLenNorm = dist2D(lm[RING_PIP], lm[RING_DIP]);
    const rawScale = fingerLenNorm * this.options.ringScaleK * 1000; // unit-tuned
    const smoothScale = this.scaleFilter.update(rawScale);
    this.ring.scale.setScalar(smoothScale);
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.renderer.dispose();
    if (this.ring) {
      this.scene.remove(this.ring);
      disposeObject(this.ring);
      this.ring = null;
    }
  }
}

function lengthSq(v: Vec3): number {
  return v.x * v.x + v.y * v.y + v.z * v.z;
}

function pickHand(handedness: { categoryName?: string; score?: number }[][]): number {
  if (handedness.length <= 1) return 0;
  for (let i = 0; i < handedness.length; i++) {
    if (handedness[i]?.[0]?.categoryName === 'Right') return i;
  }
  return 0;
}

function disposeObject(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => m.dispose());
    } else if (mat) {
      mat.dispose();
    }
  });
}
