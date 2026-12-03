// The follow camera with no boss: the fight's FollowCam with its boss-less path (behind the hero, swinging round as they walk), lifted
// to the hero's ground height, and pulled in when a wall stands between the hero and the lens.
import * as THREE from 'three';
import { FollowCam } from '../game/camera.ts';
import type { Motor } from '../player/motor.ts';
import type { Blocker } from './reach.ts';

export class ExploreCam {
  readonly follow = new FollowCam();
  /** The solid boxes the lens may not pass through (the reach's walls and closed doors). Set by the page each frame. */
  boxes: Extract<Blocker, { kind: 'box' }>[] = [];
  private pos = new THREE.Vector3();

  /** Points the camera at the hero. `ground` is the floor height under them; `dt` seconds; `look` is the player's look input. */
  update(cam: THREE.PerspectiveCamera, dt: number, m: Motor, ground: number, look: { x: number; y: number }, t: number, baseFov: number, lock: { x: number; z: number; h: number; solid?: boolean } | null = null) {
    this.follow.blockers = m.blockers;
    this.follow.arena = 1e6; // the world is larger than an arena
    this.follow.update(cam, dt, m, lock, look, t, baseFov, ground);
    // a wall between the hero and the lens: the lens comes in along the line, up to the wall
    const f = this.pos.set(m.x, ground + 1.28 + m.y * 0.55, m.z), c = cam.position;
    // dir runs from the focus to the lens, so the fraction along it is 0 at the hero and 1 at the lens
    const dir = c.clone().sub(f);
    let k = 1;
    for (const b of this.boxes) {
      const s = slabEnter(f, dir, b);
      if (s !== null && s < k) k = s;
    }
    if (k < 1) c.copy(f).addScaledVector(dir, Math.max(0.12, k - 0.04));
  }
}

/** The fraction along the ray (0 at the origin, 1 at the end) where it enters the box, or null if it does not. */
function slabEnter(o: THREE.Vector3, d: THREE.Vector3, b: { x0: number; x1: number; z0: number; z1: number }): number | null {
  let t0 = 0, t1 = Infinity;
  for (const [p, dd, lo, hi] of [[o.x, d.x, b.x0, b.x1], [o.z, d.z, b.z0, b.z1]] as const) {
    if (Math.abs(dd) < 1e-9) { if (p < lo || p > hi) return null; continue; }
    let a = (lo - p) / dd, c = (hi - p) / dd;
    if (a > c) [a, c] = [c, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, c);
    if (t0 > t1) return null;
  }
  return t0 > 0 ? t0 : null;
}
