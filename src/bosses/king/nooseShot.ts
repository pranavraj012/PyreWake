import * as THREE from 'three';
import { settings } from '../../core/settings.ts';
import type { MomentSpec } from '../../game/moment.ts';
import type { Motor } from '../../player/motor.ts';
import { NOOSE, type King } from './king.ts';

const CUT_IN = 0.46;
const ease = (from: number, to: number, t: number) => THREE.MathUtils.smoothstep(t, from, to);

/** Keep the hand, faces and release on the same side of the line of action. The shot clock belongs to the grab. */
export function nooseShot(king: King, hero: Motor, aspect: () => number, escapeAt: number | null = null): MomentSpec {
  const escape = escapeAt !== null;
  const wideAt = escape ? king.nooseRelease : NOOSE.close;
  const cues = escape ? [
    { t: escapeAt, name: 'breakGrip' },
    { t: king.nooseLand, name: 'escapeLand' },
  ] : [
    { t: 0, name: 'seize' }, { t: 0.22, name: 'lift' }, { t: NOOSE.open, name: 'opening' },
    { t: NOOSE.close, name: 'swing' }, { t: NOOSE.release, name: 'throw' }, { t: NOOSE.land, name: 'land' },
    { t: NOOSE.land + 0.93, name: 'rise' },
  ];
  return {
    snap: true,
    letterbox: true,
    cues,
    frame(t, eye, at) {
      const { x, z, yaw0 } = king, fX = Math.sin(yaw0), fZ = Math.cos(yaw0), sX = fZ, sZ = -fX;
      const { nooseRelease: release, nooseLand: land, nooseEnd: end } = king;
      const world = (out: THREE.Vector3, side: number, forward: number, height: number) => out.set(x + sX * side + fX * forward, height, z + sZ * side + fZ * forward);
      let fov: number;

      if (t < CUT_IN) {
        // Low profile at contact. The King's reach and the lifted feet share the frame.
        const u = ease(0, CUT_IN, t);
        world(eye, 3.7 - 0.23 * u, 2.4, 1.12 + 0.46 * u);
        world(at, 0, 0.78, 1.72 + 0.19 * u);
        fov = 48;
      } else if (t < wideAt) {
        // The locked-off close shot gives the player time to see the hand and read the timed press.
        const u = ease(CUT_IN, NOOSE.close, t);
        world(eye, 2.65 - 0.14 * u, 2.66, 2.20 + 0.1 * u);
        world(at, 0.04, 0.75, 2.50);
        fov = 36;
      } else if (t < land) {
        // On the release, stay outside the arc and pan with the body rather than rolling the horizon.
        const travel = ease(release, land, t), p = king.nooseAt(t);
        const side = escape ? 4.15 : 5.1;
        world(eye, side + 0.35 * travel, 2.55 + (escape ? 0.3 : 2.1) * travel, 1.66 + 0.42 * travel);
        at.set(THREE.MathUtils.lerp(x, p.x, 0.42 + 0.34 * travel), 2.20 - 0.74 * travel, THREE.MathUtils.lerp(z, p.z, 0.42 + 0.34 * travel));
        fov = escape ? 45 : 48;
      } else {
        // At the stones, see the recovery from beside the Keeper, then climb onto the gameplay shoulder.
        const u = ease(escape ? land : land + 0.53, end, t);
        const dX = hero.x - x, dZ = hero.z - z, length = Math.hypot(dX, dZ) || 1;
        const dx = dX / length, dz = dZ / length;
        const side = THREE.MathUtils.lerp(escape ? 2.55 : 3.25, 0.91, u), back = THREE.MathUtils.lerp(1.05, 4.1, u);
        const lead = THREE.MathUtils.lerp(escape ? 0.67 : 2.5, 1.31, u);
        eye.set(hero.x + dz * side + dx * back, THREE.MathUtils.lerp(escape ? 1.0 : 0.54, 1.84, u), hero.z - dx * side + dz * back);
        at.set(hero.x - dx * lead, 0.99 + 0.50 * u, hero.z - dz * lead);
        fov = THREE.MathUtils.lerp(45, aspect() > 1.9 ? 42 : 46, u);
      }

      // Frame the same action in narrower windows and keep the eyeline inside the court wall.
      const width = Math.max(1, 1.4 / aspect());
      if (width > 1) eye.sub(at).multiplyScalar(width).add(at);
      const radius = Math.hypot(eye.x, eye.z), keep = Math.min(1, 21.15 / Math.max(1, radius));
      eye.x *= keep; eye.z *= keep;
      return fov;
    },
    hero(t, out) {
      out.y = Math.max(0, king.nooseAt(t).y - NOOSE.throat);
    },
    tumble(t) {
      if (t < king.nooseRelease || t >= king.nooseLand) return 0;
      const u = ease(king.nooseRelease, king.nooseLand, t);
      return (escape ? 0.27 : -0.78) * Math.sin(Math.PI * u);
    },
    roll(t) {
      if (t < wideAt || t >= king.nooseLand) return 0;
      return (escape ? 0.022 : -0.055) * Math.sin(Math.PI * ease(wideAt, king.nooseLand, t)) * settings.shake;
    },
    rate(t) {
      if (!escape && t >= NOOSE.open && t < NOOSE.close) return NOOSE.gripRate;
      return t >= king.nooseRelease && t < king.nooseLand ? (escape ? 0.88 : 0.68) : 1;
    },
  };
}
