import * as THREE from 'three';
import type { Vec3 } from '@/lib/math';

/**
 * Exponential moving average for a 3D vector.
 *   s_t = alpha * x_t + (1 - alpha) * s_{t-1}
 *
 * alpha closer to 1 = more responsive but jittery.
 * alpha closer to 0 = very smooth but laggy.
 * 0.5 is a good default for 30 fps hand tracking.
 */
export class Vec3Ema {
  private state: Vec3 | null = null;

  constructor(private readonly alpha: number = 0.5) {}

  update(next: Vec3): Vec3 {
    if (!this.state) {
      this.state = { ...next };
    } else {
      this.state.x = this.alpha * next.x + (1 - this.alpha) * this.state.x;
      this.state.y = this.alpha * next.y + (1 - this.alpha) * this.state.y;
      this.state.z = this.alpha * next.z + (1 - this.alpha) * this.state.z;
    }
    return this.state;
  }

  reset(): void {
    this.state = null;
  }
}

/** Smoothed scalar (e.g. ring scale). */
export class ScalarEma {
  private state: number | null = null;

  constructor(private readonly alpha: number = 0.5) {}

  update(next: number): number {
    if (this.state === null) {
      this.state = next;
    } else {
      this.state = this.alpha * next + (1 - this.alpha) * this.state;
    }
    return this.state;
  }

  reset(): void {
    this.state = null;
  }
}

/**
 * Smoothed quaternion using slerp. Quaternions can't be EMA'd componentwise
 * without distorting the rotation; slerp is the right operation.
 */
export class QuatSlerp {
  private state: THREE.Quaternion | null = null;

  constructor(private readonly alpha: number = 0.5) {}

  update(next: THREE.Quaternion): THREE.Quaternion {
    if (!this.state) {
      this.state = next.clone();
    } else {
      this.state.slerp(next, this.alpha);
    }
    return this.state;
  }

  reset(): void {
    this.state = null;
  }
}
