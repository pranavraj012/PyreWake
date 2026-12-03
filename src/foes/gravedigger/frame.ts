// The Gravedigger's frame, shared by the forge (which bakes him) and the runtime (which moves him). No rendering imports.
// It is the human frame (src/anim/skeletons.ts HUMAN: the same bone names, parents and order, without the braid and the cape bones) re-proportioned
// for a man of about three metres bent by forty years of the spade, in metres: no runtime scale. The stoop is in the rest pose: the spine climbs
// forward, the neck leaves the chest low and well in front of the hips, the head hangs forward of the shoulders, so his crown stands at about 2.7 m.
// Every bone has identity rest rotation (local axes are world axes: +X his left, +Y up, +Z forward), as on every frame in the game.
// Three bones are his own, after the human ones: `lantern` (on the hips: the hook on his belt the lantern hangs from; the lantern is a separate mesh,
// `gdLantern`, hung on this bone so it can swing and carry a light) and `shawl1` -> `shawl2` (the end of the shawl that falls down his back from the
// left shoulder, for a chain to swing).
import type { BoneDef, P3 } from '../../anim/skeletons.ts';

const one = (name: string, parent: string | null, pos: P3): BoneDef => ({ name, parent, pos });
const both = (name: string, parent: string, p: P3, shared = false): BoneDef[] => [
  { name: `${name}.L`, parent: shared ? parent : `${parent}.L`, pos: p },
  { name: `${name}.R`, parent: shared ? parent : `${parent}.R`, pos: [-p[0], p[1], p[2]] },
];

/** Left arm direction in his rest pose (shoulder to wrist): the arms hang heavy, a little out from the body and forward of it. */
export const DIGGER_ARM: P3 = [0.27, -0.955, 0.12];

export const DIGGER: BoneDef[] = [
  one('hips', null, [0, 1.5, -0.03]),
  one('spine1', 'hips', [0, 1.66, -0.03]),
  one('spine2', 'spine1', [0, 1.86, 0.01]),
  one('chest', 'spine2', [0, 2.06, 0.09]),
  one('neck', 'chest', [0, 2.37, 0.3]),
  one('head', 'neck', [0, 2.5, 0.43]),
  ...both('clav', 'chest', [0.05, 2.29, 0.2], true),
  ...both('upperArm', 'clav', [0.4, 2.25, 0.15]),
  ...both('foreArm', 'upperArm', [0.545, 1.74, 0.215]),
  ...both('hand', 'foreArm', [0.655, 1.3, 0.285]),
  ...both('thigh', 'hips', [0.17, 1.43, -0.02], true),
  ...both('shin', 'thigh', [0.205, 0.8, 0.07]),
  ...both('foot', 'shin', [0.215, 0.13, -0.04]),
  ...both('toe', 'foot', [0.235, 0.035, 0.2]),
  // his own
  one('lantern', 'hips', [0.27, 1.5, 0.2]),
  one('shawl1', 'chest', [0.1, 2.2, -0.3]),
  one('shawl2', 'shawl1', [0.0, 1.78, -0.34]),
];

/** The hand's rest frame, per side: d down the forearm (elbow to wrist), n across the palm (the way the fingers close, inward and down), z = n x d
 *  (forward, along the knuckles: the thumb's side). The right hand is the left one mirrored in X, as on the hero. */
export function diggerHand(side: 'L' | 'R'): { d: P3; n: P3; z: P3 } {
  const f = DIGGER.find(b => b.name === 'foreArm.L')!.pos, h = DIGGER.find(b => b.name === 'hand.L')!.pos;
  const nz = (v: P3): P3 => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
  const d = nz([h[0] - f[0], h[1] - f[1], h[2] - f[2]]), n = nz([d[1], -d[0], 0]), z: P3 = [n[1] * d[2] - n[2] * d[1], n[2] * d[0] - n[0] * d[2], n[0] * d[1] - n[1] * d[0]];
  const m = (v: P3): P3 => side === 'L' ? v : [-v[0], v[1], v[2]];
  return { d: m(d), n: m(n), z: m(z) };
}
/** Where the hands close: the fists are closed round a haft whose axis runs along the hand frame's z (above), centred DIGGER_GRIP[0] from the wrist along d
 *  and DIGGER_GRIP[1] along n. The hole takes a haft of about 3 cm radius (the spade's). */
export const DIGGER_GRIP: [number, number] = [0.157, 0.05];

/** His height in the rest pose, to the crown (m). */
export const DIGGER_HEIGHT = 2.7;

/** The spade (`gdSpade`): 2.2 m. Its origin is the rear (right) hand's grip, 0.14 m from the butt; the haft runs up +Y to the blade; the blade is broad in X
 *  and thin in Z, the edge at the far end. The front (left) hand closes at SPADE_FRONT up the haft. */
export const SPADE = { length: 2.2, butt: -0.14, front: 0.78, bladeBase: 1.58, tip: 2.06 };

/** The lantern (`gdLantern`): its origin is the top of the bail, where it hangs on the `lantern` bone; it hangs down -Y. The flame sits at LANTERN_FLAME. */
export const LANTERN_FLAME: P3 = [0, -0.22, 0];
