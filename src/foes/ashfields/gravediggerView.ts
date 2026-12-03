// The Gravedigger's view: his body on his own frame (src/foes/gravedigger/frame.ts), the spade always in both hands (two-arm IK to DIGGER_GRIP on the haft),
// the belt lantern hung on its bone and swinging as a pendulum off his real motion (a small point light in it on the high tier; the globe's ember
// material glows on every tier), feet planted by IK, and a clip for every thing the sim does. Rendering only; the sim knows nothing of this file.
//
// A clip pose may carry, besides bone rotations and `ik:fL` / `ik:fR` (the toes, body space):
//   sp:o  the rear (right) hand's grip on the haft            sp:d  the haft's direction, grip toward the blade
//   sp:f  the way the blade's face looks                      sp:k  [front hand's place up the haft (m), 0, 0]
//   sp:w  [0 body space .. 1 chest space, 0, 0]: in chest space a point is given in the rest frame and carried by the chest (so the torso's twist
//         swings the spade), in body space it stays put (a blade in the ground)
//   sp:l  [earth on the blade 0..1, front hand off the haft 0..1, 0]
// Every timing is the sim's (gravediggerMoves.ts): the wind-ups end on the strike times, the Bury and the ride run on the stage clock.
import * as THREE from 'three';
import { DIGGER, DIGGER_GRIP, LANTERN_FLAME, SPADE, diggerHand } from '../gravedigger/frame.ts';
import type { Gravedigger } from './gravedigger.ts';
import { BURY, RIDE, STUCK } from './gravediggerMoves.ts';
import { FoeView, ease, lerp, mixPose, poseAt, tagMat, type Bones, type Clip, type Key, type Limb, type MatFactory, type V3 } from './foeView.ts';
import type { Fx } from '../../render/impact.ts';
import { Rig } from '../../anim/rig.ts';

const S = Math.sin, PI2 = Math.PI * 2;
const nz = (v: V3): V3 => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
/** The rear grip that puts the blade's tip at T with the haft along d (body space). */
export const gripFor = (T: V3, d: V3): V3 => { const n = nz(d); return [T[0] - n[0] * SPADE.tip, T[1] - n[1] * SPADE.tip, T[2] - n[2] * SPADE.tip]; };
/** A spade pose. */
const SP = (o: V3, d: V3, f: V3, k = 0.32, w = 1, load = 0, free = 0): Bones => ({ 'sp:o': o, 'sp:d': d, 'sp:f': f, 'sp:k': [k, 0, 0], 'sp:w': [w, 0, 0], 'sp:l': [load, free, 0] });
const K = (t: number, ...o: Bones[]): Key => Object.assign({ t }, ...o) as Key;
const FL: V3 = [0.25, 0.035, 0.22], FR: V3 = [-0.25, 0.035, 0.16];
const feet = (l: V3 = FL, r: V3 = FR): Bones => ({ 'ik:fL': l, 'ik:fR': r });

/** Where the Grave Cut's blade goes in (body space): CUT_AT in front of him, a hand's depth down. */
export const CUT_TIP: V3 = [0, -0.24, 2.7];
/** Where the Bury's blade goes in: at the hero's feet (the hero is held BURY.reach + his radius in front). */
export const BURY_TIP: V3 = [0.05, -0.42, 1.55];
/** The earth heap the Bury throws up beside the pit, and the pit's centre (body space, he faces +z). */
export const BURY_HEAP: V3 = [-0.95, 0, 1.55], BURY_PIT: V3 = [0, 0, 2.1];

// ---- the poses he keeps coming back to
/** Carrying it low across his body, blade forward and down, ready. */
const CARRY = SP([0.0, 1.72, 0.55], [0.3, -0.38, 0.88], [0, 1, 0.3], 0.32, 1);
const STOOP: Bones = { spine1: [6, 0, 0], spine2: [4, 0, 0], chest: [2, 0, 0], neck: [-6, 0, 0], head: [-6, 0, 0] };
const READY: Bones = { ...STOOP, ...CARRY, ...feet([0.27, 0.035, 0.3], [-0.27, 0.035, 0.05]), at: [0, -0.06, 0] };
/** Leaning on it: blade in the earth in front of his right foot, both hands on the top of the haft. */
const LEAN_D: V3 = [-0.04, -1, 0.22];
const LEAN: Bones = { spine2: [4, 0, 0], chest: [6, -8, 0], neck: [-6, 0, 0], head: [-10, 8, 0], ...SP(gripFor([-0.32, -0.1, 0.95], LEAN_D), LEAN_D, [0, 0, -1], 0.24, 0), ...feet(), 'sp:pr': [-1, -0.2, -0.4], 'sp:pl': [1, -0.3, -0.3] };
/** Bent over the stuck spade: the blade in the ground at CUT_TIP. */
const STUCK_O: V3 = [-0.02, 1.02, 1.0], STUCK_D: V3 = [CUT_TIP[0] - STUCK_O[0], CUT_TIP[1] - STUCK_O[1], CUT_TIP[2] - STUCK_O[2]];
const BENT: Bones = { spine1: [28, 0, 0], spine2: [24, 0, 0], chest: [14, 0, 0], neck: [-32, 0, 0], head: [-16, 0, 0], at: [0, -0.42, 0.34], ...feet([0.3, 0.035, 1.0], [-0.3, 0.035, -0.02]) };
const STUCK_P: Bones = { ...BENT, ...SP(STUCK_O, STUCK_D, [0, 1, 0], 0.42, 0), 'sp:pr': [-1, -0.3, -0.2], 'sp:pl': [1, -0.3, -0.2] };
/** The spade high over his head and off his right shoulder, the blade up against the sky where the hero can see it (the Grave Cut's cue). */
const RAISED: Bones = { spine1: [-4, -6, 0], spine2: [-10, -6, 0], chest: [-16, -4, 0], neck: [-4, 8, 0], head: [6, 6, 0], at: [0, 0.03, -0.03],
  ...feet([0.27, 0.035, 0.42], [-0.25, 0.035, -0.08]), ...SP([-0.14, 2.86, 0.32], [-0.34, 0.84, -0.42], [0, 0.4, 1], 0.32, 1), 'sp:pr': [-1, -0.4, 0.2], 'sp:pl': [1, -0.4, 0.2] };

// ---- the clips
const sweepKeys = (): Key[] => {
  // the haft's angle in chest space (0 straight ahead, + to his left) and the torso's twist, through the swing
  const arc = (th: number, tw: number, low: number, f = 1): Bones => {
    const r = th * Math.PI / 180, d: V3 = [S(r), -0.28, Math.cos(r)];
    return { spine1: [8 + 6 * low, tw * 0.35, 0], spine2: [6 + 4 * low, tw * 0.35, 0], chest: [4, tw * 0.3, 0], neck: [-10 - 8 * low, -tw * 0.5, 0], head: [-6, -tw * 0.35, 0],
      ...SP([0.04 + 0.12 * S(r), 1.68, 0.55 + 0.05 * Math.cos(r)], d, [Math.cos(r) * f, 0, -S(r) * f], 0.3, 1), at: [0, -0.06 - 0.12 * low, 0] };
  };
  const k: Key[] = [K(0, READY)];
  k.push(K(0.22, arc(-55, -25, 0.3), feet([0.3, 0.035, 0.36], [-0.32, 0.035, -0.12])));
  k.push(K(0.5, arc(-72, -40, 0.6), feet([0.34, 0.035, 0.42], [-0.36, 0.035, -0.22])));
  k.push(K(0.68, arc(-76, -42, 0.7), feet([0.34, 0.035, 0.42], [-0.36, 0.035, -0.22])));
  // the swing: fast, flat, waist high (the strike is live 0.70-0.88)
  for (let i = 1; i <= 6; i++) { const u = i / 6, th = lerp(-76, 112, u), tw = lerp(-42, 50, u); k.push(K(0.68 + 0.22 * u, arc(th, tw, 0.9 - 0.3 * u), feet([0.34, 0.035, 0.5], [-0.36, 0.035, -0.2 + 0.1 * u]))); }
  k.push(K(1.05, arc(122, 56, 0.5), feet([0.34, 0.035, 0.5], [-0.3, 0.035, -0.05])));
  k.push(K(1.5, READY));
  return k;
};

const cutKeys = (): Key[] => [
  K(0, READY),
  K(0.32, RAISED, { spine1: [-2, 0, 0], at: [0, 0.0, -0.02] }),
  K(0.6, RAISED),
  K(0.86, RAISED, { spine1: [-6, 0, 0], spine2: [-13, 0, 0], chest: [-19, 0, 0], at: [0, 0.05, -0.06] }),
  // over the top: the spade comes forward overhead, then straight down into the earth
  K(0.97, { spine1: [6, 0, 0], spine2: [4, 0, 0], chest: [0, 0, 0], neck: [-10, 0, 0], head: [-4, 0, 0], at: [0, -0.04, 0.04] }, SP([-0.03, 2.55, 0.75], [0.0, 0.42, 0.9], [0, 1, -0.4], 0.38, 1), feet([0.28, 0.035, 0.55], [-0.28, 0.035, -0.18])),
  K(1.06, STUCK_P),
  K(1.2, STUCK_P, { at: [0, -0.46, 0.36], spine1: [30, 0, 0] }),
  // a hit: he wrenches it out of the hero and back to the carry
  K(1.45, BENT, SP([-0.02, 1.2, 0.85], [0.05, -0.2, 1], [0, 1, 0], 0.4, 0.5)),
  K(1.9, READY),
];

const stuckKeys = (): Key[] => [
  K(0, STUCK_P, { at: [0, -0.44, 0.34] }),
  // first heave: hips drop back, the back straightens, the haft bends toward him
  K(0.3, STUCK_P, { at: [0, -0.5, 0.2], spine1: [20, 0, 0], spine2: [16, 0, 0], chest: [8, 0, 0], neck: [-38, 0, 0] }, SP([-0.02, 1.0, 0.86], [CUT_TIP[0] + 0.02, CUT_TIP[1] - 1.0, CUT_TIP[2] - 0.86], [0, 1, 0], 0.42, 0)),
  K(0.48, STUCK_P, { at: [0, -0.42, 0.34] }),
  K(0.82, STUCK_P, { at: [0, -0.56, 0.14], spine1: [16, 0, 0], spine2: [10, 0, 0], chest: [2, 0, 0], neck: [-40, 0, 0], head: [-18, 0, 0] }, SP([-0.02, 0.98, 0.78], [CUT_TIP[0] + 0.02, CUT_TIP[1] - 0.98, CUT_TIP[2] - 0.78], [0, 1, 0], 0.42, 0)),
  // it tears free: the blade comes up out of the grave with a clod on it
  K(1.08, BENT, { at: [0, -0.2, -0.12], spine1: [8, 0, 0] }, SP([-0.02, 1.3, 0.6], [0.0, -0.32, 1], [0, 1, 0], 0.4, 0.4, 0.6)),
  K(1.2, BENT, { at: [0, -0.12, -0.06] }, SP([-0.02, 1.45, 0.6], [0.1, -0.25, 1], [0, 1, 0], 0.36, 0.6, 0.3)),
];

const shovelKeys = (): Key[] => {
  const SCOOP_T: V3 = [-0.35, -0.08, 2.05], SD: V3 = [-0.1, -0.45, 0.9];
  return [
    K(0, READY),
    // down into the earth beside his right foot
    K(0.3, BENT, { at: [0, -0.3, 0.04], spine1: [22, -10, 0], chest: [10, -8, 0] }, SP(gripFor(SCOOP_T, SD), SD, [0, 1, -0.3], 0.5, 0), feet([0.32, 0.035, 0.58], [-0.34, 0.035, -0.22])),
    K(0.48, BENT, { at: [0, -0.34, 0.08], spine1: [24, -12, 0], chest: [12, -8, 0] }, SP(gripFor([-0.35, -0.12, 2.1], SD), SD, [0, 1, -0.3], 0.5, 0, 0.2), feet([0.32, 0.035, 0.58], [-0.34, 0.035, -0.22])),
    // loaded: levered up, the blade full, cocked low at his right hip
    K(0.64, { ...STOOP, spine1: [14, -22, 0], spine2: [10, -14, 0], chest: [6, -10, 0], neck: [-18, 20, 0], at: [0, -0.22, -0.04] }, SP([-0.3, 1.45, 0.35], [-0.35, -0.25, 0.9], [0, 1, 0.1], 0.45, 1, 1), feet([0.34, 0.035, 0.5], [-0.36, 0.035, -0.2])),
    K(0.7, { ...STOOP, spine1: [14, -24, 0], spine2: [10, -16, 0], chest: [6, -12, 0], neck: [-18, 22, 0], at: [0, -0.24, -0.06] }, SP([-0.32, 1.42, 0.32], [-0.38, -0.3, 0.88], [0, 1, 0.1], 0.45, 1, 1), feet([0.34, 0.035, 0.5], [-0.36, 0.035, -0.2])),
    // the fling: up and out at the hero, the blade turned over, the earth thrown off it (strike 0.70-0.90)
    K(0.8, { spine1: [8, 6, 0], spine2: [6, 6, 0], chest: [2, 4, 0], neck: [-16, -6, 0], head: [-4, 0, 0], at: [0, -0.1, 0.14] }, SP([0.0, 1.7, 0.75], [0.05, -0.12, 1], [0, 1, 0.3], 0.36, 1, 0.3), feet([0.34, 0.035, 0.66], [-0.32, 0.035, -0.05])),
    K(0.92, { spine1: [6, 10, 0], spine2: [4, 8, 0], chest: [0, 6, 0], neck: [-16, -8, 0], at: [0, -0.06, 0.18] }, SP([0.05, 1.85, 0.8], [0.06, 0.1, 1], [0, 0.6, 1], 0.34, 1, 0), feet([0.34, 0.035, 0.66], [-0.3, 0.035, 0.05])),
    K(1.5, READY),
  ];
};

/** The Bury's wind-up: the spade hoisted to his shoulder like a harpoon, both fists high, the blade aimed down at the hero's feet; then driven in. */
const DRIVE_D: V3 = [0.02, -0.92, 0.38];
const POST: Bones = { spine1: [-4, -8, 0], spine2: [-8, -6, 0], chest: [-12, -4, 0], neck: [-14, 8, 0], head: [-6, 4, 0], at: [0, 0.04, -0.06], ...feet([0.3, 0.035, 0.46], [-0.3, 0.035, -0.16]),
  ...SP([-0.12, 2.74, 0.06], [0.05, -0.78, 0.62], [0, 0.3, -1], 0.3, 1), 'sp:pr': [-1, -0.2, -0.3], 'sp:pl': [1, -0.2, -0.3] };
const DRIVEN: Bones = { spine1: [22, 0, 0], spine2: [20, 0, 0], chest: [12, 0, 0], neck: [-22, 0, 0], head: [-12, 0, 0], at: [0, -0.3, 0.06], ...feet([0.32, 0.035, 0.66], [-0.3, 0.035, -0.32]),
  ...SP(gripFor(BURY_TIP, DRIVE_D), DRIVE_D, [0, 0, -1], 0.4, 0), 'sp:pr': [-1, 0.1, -0.5], 'sp:pl': [1, 0.1, -0.4] };
/** The lever: hands hauled down and back toward his belly, the blade levering the ground open at the hero's feet. */
const LEVER_O: V3 = [0.0, 1.05, 0.72], LEVER: Bones = { spine1: [16, 0, 0], spine2: [8, 0, 0], chest: [0, 0, 0], neck: [-26, 0, 0], head: [-10, 0, 0], at: [0, -0.5, 0.06],
  ...feet([0.32, 0.035, 0.7], [-0.3, 0.035, -0.3]), ...SP(LEVER_O, [BURY_TIP[0] - LEVER_O[0], BURY_TIP[1] - LEVER_O[1], BURY_TIP[2] - LEVER_O[2]], [0, 0, -1], 0.4, 0), 'sp:pr': [-1, -0.3, -0.3], 'sp:pl': [1, -0.3, -0.3] };

const heaveKeys = (): Key[] => [
  K(0, READY),
  K(0.45, POST),
  K(0.8, POST, { at: [0, 0.06, -0.1], chest: [-14, -4, 0] }, SP([-0.12, 2.8, 0.0], [0.05, -0.76, 0.64], [0, 0.3, -1], 0.3, 1)),
  K(0.94, POST, { at: [0, 0.07, -0.12], chest: [-15, -4, 0] }, SP([-0.12, 2.82, -0.02], [0.05, -0.75, 0.65], [0, 0.3, -1], 0.3, 1)),
  K(1.05, DRIVEN),
  // a miss: he heaves on it anyway, then pulls it out
  K(1.4, LEVER),
  K(1.65, DRIVEN, { at: [0, -0.2, 0] }, SP([0.0, 1.4, 0.7], [0.05, -0.4, 1], [0, 1, 0], 0.4, 0.5, 0.5)),
  K(2.0, READY),
];

/** "Buried to the Waist" on the stage clock (BURY: sink 0.6, pit 1.1, free 3.4, len 4.5). He drives the spade in at the hero's feet, levers the ground
 *  open under him, pulls it out and throws two spadefuls from the heap into the hero's face, raises it for a third; at `free` the fire throws him back. */
const buryKeys = (): Key[] => {
  const HEAP_T: V3 = [BURY_HEAP[0] + 0.1, 0.02, BURY_HEAP[2] - 0.15], HD: V3 = [-0.25, -0.5, 0.85];
  const scoop = (t: number): Key[] => [
    K(t, BENT, { spine1: [22, -16, 0], spine2: [16, -10, 0], chest: [8, -8, 0], neck: [-20, 14, 0], at: [0, -0.3, 0.0] }, SP(gripFor(HEAP_T, HD), HD, [0, 1, -0.4], 0.5, 0, 0), feet([0.3, 0.035, 0.6], [-0.36, 0.035, -0.2])),
    K(t + 0.14, BENT, { spine1: [24, -18, 0], spine2: [18, -10, 0], chest: [8, -8, 0], neck: [-20, 14, 0], at: [0, -0.33, 0.02] }, SP(gripFor([HEAP_T[0] + 0.1, -0.06, HEAP_T[2] + 0.12], HD), HD, [0, 1, -0.4], 0.5, 0, 0.6), feet([0.3, 0.035, 0.6], [-0.36, 0.035, -0.2])),
  ];
  // n: the spadeful (0, 1, 2); each time he leans further over the lip, closer over the hero's face
  const fling = (t: number, n: number): Key[] => [
    // loaded, swung back over his shoulder (the load against the sky, seen from the pit)
    K(t, { spine1: [10 + 4 * n, -6, 0], spine2: [8 + 3 * n, -2, 0], chest: [2, 0, 0], neck: [-30 - 4 * n, 6, 0], head: [-10, 0, 0], at: [0, -0.12, 0.04 + 0.08 * n] }, SP([-0.1, 1.95, 0.45], [-0.15, 0.35, 0.92], [0, 1, 0.2], 0.4, 1, 1), feet([0.3, 0.035, 0.6 + 0.06 * n], [-0.32, 0.035, -0.12 + 0.05 * n])),
    // the throw: out and down over the pit, the blade turned, the earth off it at the hero's face (the release is at t + 0.12)
    K(t + 0.12, { spine1: [22 + 5 * n, 0, 0], spine2: [18 + 4 * n, 0, 0], chest: [10, 0, 0], neck: [-34 - 4 * n, 0, 0], head: [-12, 0, 0], at: [0, -0.2, 0.1 + 0.08 * n] }, SP([0.0, 1.6, 0.8], [0.0, -0.42, 0.9], [0, 0.6, 1], 0.4, 1, 0.4), feet([0.3, 0.035, 0.64 + 0.06 * n], [-0.32, 0.035, -0.12 + 0.05 * n])),
    K(t + 0.24, { spine1: [28 + 6 * n, 0, 0], spine2: [22 + 4 * n, 0, 0], chest: [12, 0, 0], neck: [-36 - 4 * n, 0, 0], head: [-14, 0, 0], at: [0, -0.26, 0.14 + 0.08 * n] }, SP([0.0, 1.45, 0.85], [0.0, -0.66, 0.76], [0, 0.4, 1], 0.4, 1, 0), feet([0.3, 0.035, 0.66 + 0.06 * n], [-0.32, 0.035, -0.12 + 0.05 * n])),
  ];
  return [
    K(0, POST, { at: [0, 0.02, 0] }, SP([-0.06, 2.4, 0.5], [0.03, -0.86, 0.5], [0, 0.3, -1], 0.32, 1)),
    K(0.22, DRIVEN, { at: [0, -0.32, 0.08] }),
    K(0.5, DRIVEN, { at: [0, -0.28, 0.06], neck: [-28, 0, 0] }),
    K(0.62, DRIVEN, { at: [0, -0.3, 0.04] }),
    K(1.0, LEVER),
    K(1.1, LEVER, { at: [0, -0.54, 0.02] }),
    K(1.17, BENT, { at: [0, -0.2, -0.04], spine1: [12, -8, 0] }, SP([-0.1, 1.45, 0.6], [-0.2, -0.35, 1], [0, 1, 0], 0.4, 0.5, 0)),
    // three spadefuls on the beats of the stage (BURY_BEATS in gravediggerStage.ts): scoop, swing back, throw at t + 0.12
    ...scoop(1.26), ...fling(1.5, 0),
    ...scoop(1.92), ...fling(2.15, 1),
    ...scoop(2.57), ...fling(2.8, 2),
    // then the spade raised high over the pit to drive down on the hero (cut off by the fire at `free`)
    K(3.22, RAISED, { neck: [-30, 0, 0], head: [-6, 0, 0], at: [0, 0.0, 0.2] }, SP([-0.04, 2.6, 0.72], [0.0, 0.62, 0.5], [0, 1, 0.6], 0.36, 1, 0)),
    K(BURY.free, RAISED, { neck: [-32, 0, 0], at: [0, 0.04, 0.2] }, SP([-0.04, 2.72, 0.62], [0.0, 0.7, 0.4], [0, 1, 0.6], 0.36, 1, 0)),
    // the fire: thrown back, the arms up across his face, the head turned away
    K(BURY.free + 0.14, { spine1: [-16, 14, 0], spine2: [-14, 10, 0], chest: [-12, 8, 0], neck: [-6, -38, 0], head: [-14, -24, 10], at: [0, 0.0, -0.2] }, SP([0.05, 2.35, 0.75], [0.25, 0.85, 0.3], [0, 0, 1], 0.36, 1, 0), feet([0.32, 0.035, 0.2], [-0.3, 0.035, -0.45])),
    K(BURY.free + 0.5, { spine1: [-8, 10, 0], spine2: [-6, 8, 0], chest: [-6, 6, 0], neck: [-4, -24, 0], head: [-8, -16, 6], at: [0, -0.08, -0.1] }, SP([0.02, 2.0, 0.65], [0.25, 0.5, 0.8], [0, 1, 0], 0.34, 1), feet([0.3, 0.035, 0.12], [-0.3, 0.035, -0.3])),
    K(4.0, READY, { neck: [-12, -10, 0] }),
    K(BURY.len, READY),
  ];
};

/** "Into His Own Grave" on the stage clock (RIDE: leap 0.5, hit 1.6, len 3.0). The spade is stuck; the hero lands on the haft; he heaves and the haft
 *  springs up like a beam, throwing the hero over him; the blade comes down through his left shoulder at `hit`; he buckles and goes over backwards
 *  into the grave behind him (RIDE_PIT), to the chest; then claws at the lip. */
export const RIDE_PIT: V3 = [0, 0, -1.05];
const rideKeys = (): Key[] => [
  K(0, STUCK_P, { at: [0, -0.44, 0.34] }),
  K(0.42, STUCK_P, { at: [0, -0.46, 0.34], neck: [-40, 0, 0] }),
  // the hero lands on the haft (0.5): the weight drags it down and his head comes up
  K(0.55, STUCK_P, { at: [0, -0.52, 0.36], neck: [-44, 0, 0], head: [-20, 0, 0] }, SP([-0.02, 0.92, 1.06], [CUT_TIP[0] + 0.02, CUT_TIP[1] - 0.92, CUT_TIP[2] - 1.06], [0, 1, 0], 0.42, 0)),
  // the heave: he wrenches the handle down to his hip; the blade end, with the hero on it, flies up (released 0.78)
  K(0.7, { spine1: [-6, 0, 0], spine2: [-8, 0, 0], chest: [-10, 0, 0], neck: [-30, 0, 0], head: [-16, 0, 0], at: [0, -0.32, -0.18] }, SP([-0.05, 1.05, 0.35], [0.0, 0.25, 1], [0, 1, 0], 0.42, 0.6, 0.4), feet([0.3, 0.035, 0.5], [-0.3, 0.035, -0.4])),
  K(0.85, { spine1: [-14, 0, 0], spine2: [-16, 0, 0], chest: [-14, 0, 0], neck: [-24, 0, 0], head: [-28, 0, 0], at: [0, -0.14, -0.2] }, SP([-0.05, 1.55, 0.45], [0.0, 0.85, 0.5], [0, 0.5, 1], 0.42, 1, 0), feet([0.3, 0.035, 0.45], [-0.3, 0.035, -0.4])),
  // looking up for the hero falling on him; he tries to bring the spade up across himself
  K(1.3, { spine1: [-16, 0, 0], spine2: [-18, 0, 0], chest: [-14, 0, 0], neck: [-22, 0, 0], head: [-34, 0, 0], at: [0, -0.08, -0.16] }, SP([-0.12, 1.95, 0.5], [0.85, 0.45, 0.2], [0, 0, 1], 0.5, 1, 0), feet([0.3, 0.035, 0.42], [-0.3, 0.035, -0.4])),
  K(1.56, { spine1: [-16, 0, 0], spine2: [-18, 0, 0], chest: [-14, 0, 0], neck: [-22, 0, 0], head: [-36, 0, 0], at: [0, -0.06, -0.16] }, SP([-0.14, 2.0, 0.5], [0.85, 0.5, 0.2], [0, 0, 1], 0.5, 1, 0), feet([0.3, 0.035, 0.42], [-0.3, 0.035, -0.4])),
  // the blade through the shoulder: he buckles to his left, the left arm thrown off the haft, knees gone
  K(RIDE.hit + 0.06, { spine1: [10, 0, 16], spine2: [12, 10, 14], chest: [8, 12, 12], neck: [-6, 20, 18], head: [10, 14, 14], at: [0.06, -0.34, -0.12], 'upperArm.L': [-46, 0, 14], 'foreArm.L': [-112, 0, 0] }, SP([-0.25, 1.7, 0.5], [0.7, -0.3, 0.7], [0, 1, 0], 0.4, 1, 0, 1), feet([0.34, 0.035, 0.36], [-0.3, 0.035, -0.4])),
  K(RIDE.hit + 0.3, { spine1: [6, 0, 18], spine2: [10, 10, 16], chest: [6, 12, 12], neck: [-4, 22, 20], head: [14, 16, 16], at: [0.08, -0.5, -0.18], 'upperArm.L': [-52, 0, 12], 'foreArm.L': [-118, 0, 0] }, SP([-0.3, 1.5, 0.55], [0.7, -0.5, 0.6], [0, 1, 0], 0.4, 1, 0, 1), feet([0.36, 0.035, 0.36], [-0.3, 0.035, -0.4])),
  // over backwards into the grave behind him (the feet leave the edge and go in after him)
  K(2.1, { spine1: [-24, 0, 10], spine2: [-16, 6, 8], chest: [-10, 6, 6], neck: [-10, 10, 8], head: [-6, 6, 6], at: [0.06, -0.8, -0.72], 'upperArm.L': [-150, 0, 26], 'foreArm.L': [-30, 0, 0] },
    SP([-0.3, 1.9, 0.4], [0.8, 0.4, 0.4], [0, 1, 0], 0.4, 1, 0, 1), feet([0.32, -0.3, -0.2], [-0.28, -0.4, -0.45])),
  K(2.4, { spine1: [-8, 0, 6], spine2: [-4, 4, 4], chest: [0, 4, 4], neck: [-14, 6, 6], head: [-6, 4, 4], at: [0.04, -1.08, -1.0], 'upperArm.L': [-120, 0, 30], 'foreArm.L': [-50, 0, 0] },
    SP([-0.3, 1.75, 0.55], [0.9, 0.05, 0.4], [0, 1, 0], 0.4, 1, 0, 1), feet([0.3, -0.95, -0.85], [-0.28, -0.95, -1.05])),
  // in to the chest: he gets his right arm and the spade over the lip
  K(3.0, { spine1: [12, 0, 4], spine2: [10, 2, 2], chest: [8, 2, 2], neck: [-22, 0, 0], head: [-10, 0, 0], at: [0.02, -1.02, -0.92], 'upperArm.L': [-80, 0, 24], 'foreArm.L': [-60, 0, 0] },
    SP([-0.25, 1.65, 0.75], [0.6, -0.2, 0.75], [0, 1, 0], 0.4, 1, 0, 0.5), feet([0.3, -0.95, -0.8], [-0.28, -0.95, -1.0])),
];
/** After the ride (the sim already has him standing): he hauls himself up out of the grave and back onto his feet. */
const climbKeys = (): Key[] => [
  K(0, poseAt({ dur: RIDE.len, keys: rideKeys() }, RIDE.len)),
  K(0.45, { spine1: [30, 0, 0], spine2: [22, 0, 0], chest: [12, 0, 0], neck: [-30, 0, 0], head: [-10, 0, 0], at: [0, -0.7, -0.5] }, SP([-0.1, 1.45, 0.7], [0.2, -0.75, 0.6], [0, 0, -1], 0.4, 1, 0), feet([0.3, -0.5, -0.55], [-0.3, -0.6, -0.8])),
  K(0.85, BENT, { at: [0, -0.32, -0.12] }, SP([-0.1, 1.3, 0.6], [0.1, -0.5, 1], [0, 1, 0], 0.4, 0.5), feet([0.3, 0.035, 0.3], [-0.3, 0.035, -0.3])),
  K(1.3, READY),
];
export const CLIMB = 1.3;

const reelKeys = (): Key[] => [
  K(0, { spine1: [-14, 6, 0], spine2: [-12, 4, 0], chest: [-10, 0, 0], neck: [-24, 0, 0], head: [-10, 0, 0], at: [0, -0.04, -0.22] }, SP([0.05, 2.3, 0.6], [0.2, 0.8, 0.5], [0, 0, 1], 0.32, 1), feet([0.3, 0.035, 0.1], [-0.3, 0.035, -0.45])),
  K(0.35, { spine1: [-6, 4, 0], spine2: [-4, 2, 0], chest: [-4, 0, 0], neck: [-12, 0, 0], at: [0, -0.1, -0.16] }, SP([0.0, 2.0, 0.6], [0.25, 0.3, 0.9], [0, 1, 0], 0.32, 1), feet([0.3, 0.035, 0.1], [-0.3, 0.035, -0.4])),
  K(1.0, READY),
];

/** Death: struck, he reels, drops to his knees, and goes over backwards into a grave that opens behind him (DEATH_PIT), burning as he sinks. */
export const DEATH_PIT: V3 = [0, 0, -1.0];
const deadKeys = (): Key[] => [
  K(0, { spine1: [-12, 8, 0], spine2: [-10, 6, 0], chest: [-8, 0, 0], neck: [-24, 0, 0], head: [-12, 0, 0], at: [0, -0.06, -0.15] }, SP([0.0, 2.1, 0.6], [0.3, 0.5, 0.8], [0, 0, 1], 0.32, 1), feet([0.3, 0.035, 0.15], [-0.3, 0.035, -0.4])),
  K(0.45, { spine1: [16, 0, 0], spine2: [14, 0, 0], chest: [10, 0, 0], neck: [-6, 0, 0], head: [10, 0, 0], at: [0, -0.62, -0.1] }, SP([-0.1, 1.2, 0.7], [0.3, -0.7, 0.6], [0, 0, -1], 0.36, 1, 0, 1), feet([0.3, 0.035, 0.2], [-0.3, 0.035, -0.35])),
  K(0.95, { spine1: [-30, 0, 4], spine2: [-20, 0, 4], chest: [-14, 0, 2], neck: [6, 0, 4], head: [14, 0, 6], at: [0, -1.1, -0.75], 'upperArm.L': [-140, 0, 28], 'foreArm.L': [-30, 0, 0] }, SP([-0.2, 1.6, 0.4], [0.9, -0.1, 0.4], [0, 1, 0], 0.4, 1, 0, 1), feet([0.3, -0.8, -0.6], [-0.3, -0.9, -0.85])),
  K(1.8, { spine1: [-24, 0, 6], spine2: [-14, 0, 6], chest: [-8, 0, 4], neck: [14, 0, 10], head: [20, 0, 8], at: [0.02, -1.4, -0.95], 'upperArm.L': [-100, 0, 34], 'foreArm.L': [-50, 0, 0] }, SP([-0.2, 1.55, 0.4], [0.95, -0.05, 0.3], [0, 1, 0], 0.4, 1, 0, 1), feet([0.3, -1.2, -0.8], [-0.3, -1.3, -1.0])),
];

/** The walk: a heavy, stooped stride, the spade carried low, the body rolling over each planted foot. Phase t in [0, 1.2) of one cycle; `dir` is the way he moves in his own space. */
function walkPose(t: number, dir: { x: number; z: number }): Bones {
  const p = t / 1.2 * PI2, s = S(p), c = Math.cos(p), L = 0.6, duty = 0.62;
  const foot = (base: V3, ph: number): V3 => {
    const q = ((t / 1.2 + ph) % 1 + 1) % 1;
    if (q < duty) { const u = q / duty, o = L * (0.5 - u); return [base[0] + dir.x * o, base[1], base[2] + dir.z * o]; }
    const u = (q - duty) / (1 - duty), e = ease(u), o = L * (-0.5 + e);
    return [base[0] + dir.x * o, base[1] + 0.16 * S(Math.PI * u), base[2] + dir.z * o];
  };
  const drop = Math.abs(S(p)), roll = s;
  return { ...STOOP, ...CARRY,
    'ik:fL': foot([0.26, 0.035, 0.2], 0), 'ik:fR': foot([-0.26, 0.035, 0.14], 0.5),
    // the hips swing with the legs and the shoulders against them; the chest dips onto each planted foot and the spade bounces in the fists
    at: [0.06 * roll, -0.09 - 0.07 * (1 - drop), 0], hips: [0, 10 * c, -6 * roll], spine1: [9 + 4 * drop, -8 * c, 5 * roll], spine2: [7 + 2 * drop, -7 * c, 3 * roll], chest: [4 + 3 * drop, -6 * c, -2 * roll],
    neck: [-12 + 4 * S(p * 2 - 1), 10 * c, -2 * roll], head: [-6 - 2 * drop, 7 * c, 0],
    'sp:o': [0.0 + 0.06 * c, 1.72 - 0.06 * drop, 0.55 + 0.03 * s], 'sp:d': [0.3 + 0.08 * c, -0.38 + 0.06 * s, 0.88] };
}

/** Every clip, built against a view's live state (the walk's direction). The test stage films them. */
export function diggerClips(dir: { x: number; z: number } = { x: 0, z: 1 }): Record<string, Clip> {
  const keyed = (dur: number, keys: Key[], extra?: (t: number, b: Bones) => Bones): Clip => {
    const c: Clip = { dur, keys };
    return extra ? { dur, fn: t => extra(t, poseAt(c, t)) } : c;
  };
  return {
    idle: { dur: 4, loop: true, fn: t => {
      // two heavy breaths in the loop (the chest heaves and drops, the shoulders with it: it must read at 6 m), and one slow shift of his weight
      // from foot to foot over the planted spade
      const br = S(t / 2 * PI2), b = 0.5 + 0.5 * br, w = S(t / 4 * PI2 + 1), b2 = S(t / 4 * PI2 * 2 + 1);
      return { ...LEAN, at: [0.035 * w, -0.05 + 0.03 * b, 0], hips: [0, 0, -3 * w], spine1: [3 - 4 * b, 0, 2.5 * w], spine2: [6 - 5 * b, 0, 1.5 * w], chest: [9 - 7 * b, -8, 0],
        neck: [-6 + 4 * b, 4 * S(t * 0.7), -2 * w], head: [-12 + 4 * b + 2 * b2, 8 + 6 * S(t * 0.45), 0], 'clav.L': [0, 0, 9 * b], 'clav.R': [0, 0, -9 * b] };
    } },
    ready: { dur: 3, loop: true, fn: t => { const b = S(t / 3 * PI2); return { ...READY, at: [0, -0.06 + 0.01 * b, 0], chest: [2 + 2 * b, 0, 0], neck: [-6 - 2 * b, 0, 0] }; } },
    walk: { dur: 1.2, loop: true, fn: t => walkPose(t, dir) },
    sweep: keyed(1.5, sweepKeys(), (t, b) => t > 0.5 && t < 0.69 ? { ...b, chest: [b.chest[0] + 0.8 * S(t * 90), b.chest[1], b.chest[2]] } : b),
    cut: keyed(1.9, cutKeys(), (t, b) => t > 0.6 && t < 0.88 ? { ...b, chest: [b.chest[0] + 0.7 * S(t * 95), b.chest[1], b.chest[2]] } : b),
    stuck: keyed(STUCK, stuckKeys(), (t, b) => t > 0.25 && t < 1.0 ? { ...b, chest: [b.chest[0] + 1.2 * S(t * 70), b.chest[1] + 0.8 * S(t * 53), b.chest[2]] } : b),
    shovel: keyed(1.5, shovelKeys()),
    heave: keyed(2.0, heaveKeys(), (t, b) => t > 0.5 && t < 0.97 ? { ...b, at: [b.at[0], b.at[1] + 0.006 * S(t * 80), b.at[2]], chest: [b.chest[0] + 0.9 * S(t * 75), b.chest[1], b.chest[2]] } : b),
    bury: keyed(BURY.len, buryKeys(), (t, b) => t > 0.6 && t < 1.12 ? { ...b, chest: [b.chest[0] + 1.4 * S(t * 60), b.chest[1], b.chest[2]] } : b),
    ride: keyed(RIDE.len, rideKeys()),
    climb: keyed(CLIMB, climbKeys()),
    reel: keyed(1.0, reelKeys()),
    dead: keyed(1.8, deadKeys()),
  };
}
export const DIGGER_CLIPS = diggerClips();

/** What the view needs to be built. */
export interface DiggerGeos { body: THREE.BufferGeometry; lo: THREE.BufferGeometry; spade: THREE.BufferGeometry; lantern: THREE.BufferGeometry }

const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), Dd = new THREE.Vector3(), Q = new THREE.Quaternion(), UPN = new THREE.Vector3(0, -1, 0);

export class GravediggerView extends FoeView {
  protected clips: Record<string, Clip>;
  protected limbs: Record<string, Limb> = {
    fL: { root: 'thigh.L', mid: 'shin.L', end: 'foot.L', last: 'toe.L', tip: 'toe.L', back: [-0.02, 0.095, -0.24], pole: [0, 0, 1] },
    fR: { root: 'thigh.R', mid: 'shin.R', end: 'foot.R', last: 'toe.R', tip: 'toe.R', back: [0.02, 0.095, -0.24], pole: [0, 0, 1] },
  };
  readonly d: Gravedigger;
  readonly spade: THREE.Mesh;
  readonly lamp: THREE.Mesh;
  readonly light: THREE.PointLight | null;
  /** The clod on the blade (shown while he carries earth). */
  readonly clod: THREE.Mesh;
  /** The worst distance (m) a hand missed its grip by this frame (the filming tool reports it). */
  miss = 0;
  /** The spade's blade tip, world space, this frame. */
  readonly tip = new THREE.Vector3();
  private dir = { x: 0, z: 1 };
  private walkT = 0; private px: number; private pz: number; private speed = 0; private vx = 0; private vz = 0;
  private rideEnd = -1; private wasRide = false;
  private fadeFrom: Bones | null = null; private fadeK = 1; private lastClip = ''; private lastPose: Bones = {};
  // the lantern's pendulum (world space displacement of the lantern below its hook, and its velocity)
  private pend = new THREE.Vector2(); private pendV = new THREE.Vector2(); private hookW = new THREE.Vector3(); private hookV = new THREE.Vector3(); private hookA = new THREE.Vector3(); private hookFresh = true;
  private dt = 1 / 60;

  constructor(scene: THREE.Scene, geos: DiggerGeos, mat: MatFactory, held: THREE.Material, d: Gravedigger, opt: { light?: boolean } = {}) {
    super(scene, DIGGER, geos.body, mat, geos.lo, d);
    this.d = d; this.px = d.x; this.pz = d.z;
    this.clips = diggerClips(this.dir);
    this.fade = 1e-4; // the fade is done on the pose (adjust), so the hands stay on the haft through it
    this.spade = new THREE.Mesh(geos.spade, held); this.spade.castShadow = this.spade.receiveShadow = true;
    this.group.add(this.spade);
    this.clod = new THREE.Mesh(tagMat(new THREE.IcosahedronGeometry(0.15, 1).scale(1.25, 0.55, 1.0), 59), held);
    this.clod.position.set(0, (SPADE.bladeBase + SPADE.tip) / 2 - 0.02, 0.06); this.clod.castShadow = true; this.spade.add(this.clod);
    this.lamp = new THREE.Mesh(geos.lantern, held); this.lamp.castShadow = true;
    this.rig.bones[this.rig.i('lantern')].add(this.lamp);
    this.light = opt.light ? new THREE.PointLight(0xff9a48, 1.4, 4.5, 2) : null;
    if (this.light) { this.light.position.set(...LANTERN_FLAME); this.lamp.add(this.light); }
  }

  update(dt: number, t: number, fx: Fx | null) {
    this.dt = Math.max(1e-4, dt);
    if (this.light) this.light.intensity = (1.25 + 0.18 * S(t * 23) + 0.12 * S(t * 37 + 1)) * (1 - this.dis.value);
    super.update(dt, t, fx);
    this.spade.visible = this.lamp.visible = this.dis.value < 0.97;
    this.tip.set(0, SPADE.tip, 0).applyMatrix4(this.spade.matrixWorld);
  }

  protected choose(dt: number): [string, number] {
    const d = this.d;
    if (dt > 0) { const vx = (d.x - this.px) / dt, vz = (d.z - this.pz) / dt, k = Math.min(1, dt * 8); this.vx += (vx - this.vx) * k; this.vz += (vz - this.vz) * k; this.speed = Math.hypot(this.vx, this.vz); }
    this.px = d.x; this.pz = d.z;
    if (d.mode === 'ridden') { this.wasRide = true; this.rideEnd = -1; return ['ride', d.stage]; }
    if (this.wasRide) { this.wasRide = false; this.rideEnd = 0; }
    if (this.rideEnd >= 0 && this.rideEnd < CLIMB && d.mode !== 'bury') { this.rideEnd += dt; return ['climb', this.rideEnd]; }
    this.rideEnd = -1;
    if (d.mode === 'bury') return ['bury', d.stage];
    if (d.mode === 'stuck') return ['stuck', Math.max(0, STUCK - d.open)];
    if (d.stunT > 0 || d.mode === 'reel') return ['reel', Math.max(0, 1 - d.stunT)];
    if (d.mode === 'sweep' || d.mode === 'cut' || d.mode === 'shovel' || d.mode === 'heave') return [d.mode, d.mt];
    if (this.speed > 0.3) {
      // the stride runs along his motion, in his own space
      const c = Math.cos(d.yaw), s = Math.sin(d.yaw), lx = this.vx * c - this.vz * s, lz = this.vx * s + this.vz * c, l = Math.hypot(lx, lz) || 1;
      this.dir.x = lx / l; this.dir.z = lz / l;
      this.walkT += dt * Math.min(1.6, this.speed / 1.0);
      return ['walk', this.walkT];
    }
    return [d.mode === 'idle' && d.cooldown <= 0 && !d.attacking ? 'idle' : 'ready', this.clock];
  }

  /** The fade on the pose: a change of clip blends from the last pose over a short while (longer out of a staged clip). */
  protected adjust(p: Bones, clip: string): Bones {
    if (clip !== this.lastClip) { this.fadeFrom = this.lastClip ? this.lastPose : null; this.fadeK = 0; this.fadeLen = /^(bury|ride|dead|climb)$/.test(clip) ? 0.08 : /^(sweep|cut|shovel|heave)$/.test(clip) ? 0.14 : 0.3; this.lastClip = clip; }
    let out = p;
    if (this.fadeFrom && this.fadeK < 1 && !this.force) { this.fadeK = Math.min(1, this.fadeK + this.dt / this.fadeLen); out = mixPose(this.fadeFrom, p, ease(this.fadeK)); }
    this.lastPose = out;
    return out;
  }
  private fadeLen = 0.2;

  protected applyPose(pose: Bones) {
    super.applyPose(pose);
    this.hold(pose);
    this.swing();
    this.rig.fk();
  }

  /** The spade in his fists: the rear (right) hand at sp:o, the front (left) hand sp:k up the haft, both arms by IK, each fist turned round the haft. */
  private hold(pose: Bones) {
    const rig = this.rig, o = pose['sp:o'], dv = pose['sp:d']; if (!o || !dv) return;
    const f = pose['sp:f'] ?? [0, 1, 0], k = (pose['sp:k'] ?? [0.32])[0], w = Math.max(0, Math.min(1, (pose['sp:w'] ?? [1])[0])), l = pose['sp:l'] ?? [0, 0, 0];
    const ci = rig.i('chest'), cr = rig.rot[ci], cp = rig.pos[ci], c0 = rig.rest[ci];
    // the chest space: a rest-frame point carried by the chest
    const O = new THREE.Vector3(...o), dir = new THREE.Vector3(...dv).normalize(), face = new THREE.Vector3(...f);
    if (w > 0) {
      const Oc = O.clone().sub(c0).applyQuaternion(cr).add(cp), dc = dir.clone().applyQuaternion(cr), fc = face.clone().applyQuaternion(cr);
      O.lerp(Oc, w); dir.lerp(dc, w).normalize(); face.lerp(fc, w);
    }
    // reach: neither fist may be asked past the arm. A blade in the earth (body space) keeps its tip and swings the haft toward his shoulders;
    // a spade in the air moves whole toward them.
    {
      const R = 1.0, shR = rig.pos[rig.i('upperArm.R')], shL = rig.pos[rig.i('upperArm.L')], anchored = w < 0.5, T = O.clone().addScaledVector(dir, SPADE.tip), u = new THREE.Vector3();
      for (let i = 0; i < 10; i++) {
        let e = O.distanceTo(shR) - R; if (e > 0) O.addScaledVector(u.copy(shR).sub(O).normalize(), e);
        const F = O.clone().addScaledVector(dir, l[1] > 0.5 ? 0 : k); e = F.distanceTo(shL) - R; if (e > 0) O.addScaledVector(u.copy(shL).sub(F).normalize(), e);
        if (anchored) { dir.copy(T).sub(O).normalize(); O.copy(T).addScaledVector(dir, -SPADE.tip); }
      }
      // still out of reach with the tip held: the blade gives instead (it slides a hand's breadth in the loose earth, which no one sees; a fist off
      // the haft everyone sees)
      if (anchored) for (let i = 0; i < 6; i++) {
        let e = O.distanceTo(shR) - R; if (e > 0) O.addScaledVector(u.copy(shR).sub(O).normalize(), e);
        const F = O.clone().addScaledVector(dir, l[1] > 0.5 ? 0 : k); e = F.distanceTo(shL) - R; if (e > 0) O.addScaledVector(u.copy(shL).sub(F).normalize(), e);
      }
    }
    const fa = face.addScaledVector(dir, -face.dot(dir)).normalize();
    if (fa.lengthSq() < 0.5) fa.set(0, 0, 1);
    this.spade.position.copy(O);
    this.spade.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(dir, fa), dir, fa));
    this.clod.scale.setScalar(Math.max(0.001, l[0]));
    this.clod.visible = l[0] > 0.02;
    const poles: Record<string, V3> = { R: pose['sp:pr'] ?? [-1, -0.3, -0.3], L: pose['sp:pl'] ?? [1, -0.3, -0.3] };
    this.miss = 0;
    for (const S2 of ['R', 'L'] as const) {
      if (S2 === 'L' && l[1] > 0.5) continue; // the front hand let go
      const at = S2 === 'R' ? O.clone() : O.clone().addScaledVector(dir, k);
      const h = diggerHand(S2), d0 = A.set(...h.d), n0 = B.set(...h.n), z0 = C.set(...h.z);
      const sh = rig.pos[rig.i('upperArm.' + S2)], side = at.clone().sub(sh); side.addScaledVector(dir, -side.dot(dir)).normalize();
      const q = Rig.frame(z0, d0, dir, side, new THREE.Quaternion());
      const wrist = at.clone().sub(Dd.copy(d0).multiplyScalar(DIGGER_GRIP[0]).addScaledVector(n0, DIGGER_GRIP[1]).applyQuaternion(q));
      rig.ik('upperArm.' + S2, 'foreArm.' + S2, 'hand.' + S2, wrist, new THREE.Vector3(...poles[S2]), new THREE.Vector3(0, 0, -1));
      this.miss = Math.max(this.miss, rig.pos[rig.i('hand.' + S2)].distanceTo(wrist));
      rig.setRot(rig.i('hand.' + S2), q);
    }
  }

  /** The lantern: a pendulum hung from the hook, driven by the hook's own acceleration in the world (his stride, his swings, a fall). */
  private swing() {
    const rig = this.rig, k = rig.i('lantern'), dt = this.dt;
    // the hook in the world, from the body space position and the sim's place and facing
    const p = rig.pos[k], yaw = this.s.yaw, c = Math.cos(yaw), s = Math.sin(yaw);
    const wx = this.s.x + p.x * c + p.z * s, wy = p.y, wz = this.s.z - p.x * s + p.z * c;
    if (this.hookFresh) { this.hookW.set(wx, wy, wz); this.hookV.set(0, 0, 0); this.hookFresh = false; }
    const vx = (wx - this.hookW.x) / dt, vy = (wy - this.hookW.y) / dt, vz = (wz - this.hookW.z) / dt;
    const lim = 60; this.hookA.set(Math.max(-lim, Math.min(lim, (vx - this.hookV.x) / dt)), Math.max(-lim, Math.min(lim, (vy - this.hookV.y) / dt)), Math.max(-lim, Math.min(lim, (vz - this.hookV.z) / dt)));
    this.hookV.set(vx, vy, vz); this.hookW.set(wx, wy, wz);
    const L = 0.28, g = 9.8 + this.hookA.y, steps = 4, h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const ax = -(g / L) * this.pend.x - this.hookA.x - 1.6 * this.pendV.x, az = -(g / L) * this.pend.y - this.hookA.z - 1.6 * this.pendV.y;
      this.pendV.x += ax * h; this.pendV.y += az * h; this.pend.x += this.pendV.x * h; this.pend.y += this.pendV.y * h;
    }
    const m = 0.24; this.pend.x = Math.max(-m, Math.min(m, this.pend.x)); this.pend.y = Math.max(-m, Math.min(m, this.pend.y));
    // back into his space: the lantern hangs along (dx, -L, dz)
    const dx = this.pend.x * c - this.pend.y * s, dz = this.pend.x * s + this.pend.y * c;
    Q.setFromUnitVectors(UPN, A.set(dx, -L, dz).normalize());
    rig.setRot(k, Q);
  }
}

