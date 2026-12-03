// The Pyre-hound's view: real gaits (a trot as it circles, a rotary gallop when it closes), each paw put on the ground by IK, the spine flexing with the stride;
// the feint a hard hop in and back; the lunge a long crouch, then the whole body thrown through the air at the hero, landing and skidding, then springing back.
import * as THREE from 'three';
import { HOUND_FRAME } from '../../anim/skeletons.ts';
import { FEINT_T, type Hound } from './hound.ts';
import { FoeView, addPose, ease, lerp, sst, type Bones, type Clip, type Limb, type MatFactory, type V3 } from './foeView.ts';

/** Where each paw stands at rest (body space). */
const FP: V3 = [0.07, 0.025, 0.29], HP: V3 = [0.075, 0.025, -0.33];
const LEGS = { fL: [FP, 1], fR: [FP, -1], hL: [HP, 1], hR: [HP, -1] } as const;
type LegName = keyof typeof LEGS;

/** A gait: cycle T (s), the share of it each paw is on the ground, stride (m, how far a planted paw travels), lift (m), the phase of each paw,
 * the body's bob and the spine's flex (gallop), and a forward reach of the front and hind paws' neutral. */
interface Gait { T: number; duty: number; stride: number; lift: [number, number]; ph: Record<LegName, number>; bob: number; beats: number; flex: number; reach: [number, number]; fold: [number, number] }
const TROT: Gait = { T: 0.5, duty: 0.56, stride: 0.34, lift: [0.075, 0.06], ph: { fL: 0, hR: 0.03, fR: 0.5, hL: 0.53 }, bob: 0.012, beats: 2, flex: 0.15, reach: [0.02, 0.0], fold: [80, 45] };
const GALLOP: Gait = { T: 0.38, duty: 0.32, stride: 0.5, lift: [0.15, 0.12], ph: { hL: 0, hR: 0.09, fR: 0.44, fL: 0.55 }, bob: 0.035, beats: 1, flex: 1, reach: [0.05, 0.07], fold: [110, 60] };
const BACK: Gait = { T: 0.3, duty: 0.4, stride: -0.42, lift: [0.09, 0.08], ph: { fL: 0, fR: 0.06, hL: 0.5, hR: 0.56 }, bob: 0.03, beats: 1, flex: 0.4, reach: [0, 0], fold: [70, 40] };

/** A paw's place at gait phase p: planted and sliding back, or lifted and swung forward. Returns its target and its [wrist fold, toe curl]. */
function paw(g: Gait, leg: LegName, t: number): [V3, V3] {
  const [base, sd] = LEGS[leg], front = leg[0] === 'f', p = ((t / g.T + g.ph[leg]) % 1 + 1) % 1, reach = g.reach[front ? 0 : 1];
  const x = base[0] * sd, z0 = base[2] + reach;
  if (p < g.duty) { const u = p / g.duty; return [[x, base[1], z0 + g.stride * (0.5 - u)], [u > 0.8 ? (u - 0.8) * 5 * 25 : 0, u > 0.85 ? -15 : 0, 0]]; }
  const s = (p - g.duty) / (1 - g.duty), e = ease(s), lift = g.lift[front ? 0 : 1] * Math.pow(Math.sin(Math.PI * s), 0.7);
  const fold = g.fold[front ? 0 : 1] * Math.sin(Math.PI * Math.min(1, s * 1.25));
  return [[x, base[1] + lift, z0 + g.stride * (-0.5 + e)], [fold, 25 * Math.sin(Math.PI * s), 0]];
}
/** The whole body at gait time t: the four paws, the bob, the spine's flex (gathered when the hind paws land, stretched when the front reach). */
function gait(g: Gait, t: number, head: V3 = [0, 0, 0]): Bones {
  const ph = (t / g.T) % 1, f = Math.cos(ph * Math.PI * 2) * g.flex, o: Bones = {};
  for (const l of Object.keys(LEGS) as LegName[]) { const [p, pa] = paw(g, l, t); o['ik:' + l] = p; o['pa:' + l] = pa; }
  const bob = g.beats === 2 ? -Math.cos(ph * Math.PI * 4) : Math.sin((ph - 0.6) * Math.PI * 2);
  o.at = [0, g.bob * bob - 0.015 * g.flex, 0];
  o.hips = [-9 * f, 0, 0]; o.spine1 = [11 * f, 0, 0]; o.chest = [6 * f + 3, 0, 0];
  o.neck = [36 - 8 * f + head[0], head[1], 0]; o.head = [-30 + 5 * f, 0, 0]; o.jaw = [8 + 6 * g.flex * Math.max(0, -f), 0, 0];
  o.tail1 = [-12 + 10 * f, 0, 0]; o.tail2 = [-8 + 10 * Math.sin(ph * 6.283 + 1), 0, 0]; o.tail3 = [6 * Math.sin(ph * 6.283 + 2), 0, 0];
  return o;
}
/** Standing, the four paws planted where they are at rest (plus a spread), the head low, the lips off the teeth. */
function stand(spread = 0, low = 0): Bones {
  return {
    'ik:fL': [FP[0] + spread, FP[1], FP[2] + 0.02], 'ik:fR': [-FP[0] - spread, FP[1], FP[2] + 0.02], 'ik:hL': [HP[0] + spread, HP[1], HP[2] + 0.04], 'ik:hR': [-HP[0] - spread, HP[1], HP[2] + 0.04],
    at: [0, -0.02 - low, 0], hips: [-3, 0, 0], spine1: [4, 0, 0], chest: [4 + low * 40, 0, 0], neck: [40 + low * 60, 0, 0], head: [-30 - low * 40, 0, 0], jaw: [12, 0, 0],
    tail1: [-30, 0, 0], tail2: [-12, 0, 0], tail3: [-6, 0, 0],
  };
}
/** Paws planted at fixed spots on the ground (rig space: the ground is y = 0 whatever the body's offset). */
const planted = (o: Bones, legs: LegName[], spot: Record<string, V3>) => { for (const l of legs) o['ik:' + l] = spot[l]; return o; };

const LUNGE_Z = 2.05;
const HOUND_CLIPS: Record<string, Clip> = {
  // circling: a trot, the head turned to the hero by the live view
  trot: { dur: TROT.T, loop: true, fn: t => gait(TROT, t) },
  // closing: the rotary gallop, the back flexing and stretching
  run: { dur: GALLOP.T, loop: true, fn: t => gait(GALLOP, t, [-6, 0, 0]) },
  // waiting: planted, the head low, a growl in the jaw, the flanks heaving
  idle: { dur: 1.6, loop: true, fn: t => { const o = stand(0.01, 0.02); o.jaw = [10 + 5 * Math.max(0, Math.sin(t * 19)) * (0.5 + 0.5 * Math.sin(t * 3.9)), 0, 0]; o.chest = addV3(o.chest, [2 * Math.sin(t * 7.8), 0, 0]); o.at = [0, o.at[1] + 0.006 * Math.sin(t * 7.8), 0]; return o; } },
  // the feint: a dip, a hard hop in with the jaws snapping, the front paws slammed down, and back
  feint: { dur: FEINT_T, fn: t => {
    const dip = sst(0, 0.1, t) * (1 - sst(0.1, 0.2, t)), hop = sst(0.08, 0.26, t) * (1 - sst(0.36, 0.58, t)), air = Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.1) / 0.18)));
    const o = stand(0.02, 0.05 * dip);
    o.at = [0, -0.05 * dip + 0.07 * air, 0.38 * hop];
    planted(o, ['hL', 'hR'], { hL: [HP[0], HP[1], HP[2] + 0.05 + 0.25 * sst(0.2, 0.3, t) * (1 - sst(0.4, 0.58, t))], hR: [-HP[0], HP[1], HP[2] + 0.05 + 0.25 * sst(0.2, 0.3, t) * (1 - sst(0.4, 0.58, t))] });
    const fz = FP[2] + 0.4 * sst(0.1, 0.28, t) * (1 - sst(0.38, 0.58, t)), fy = FP[1] + 0.1 * air;
    planted(o, ['fL', 'fR'], { fL: [FP[0] + 0.02, fy, fz], fR: [-FP[0] - 0.02, fy, fz] });
    o['pa:fL'] = o['pa:fR'] = [50 * air, 20 * air, 0];
    o.neck = [40 + 14 * hop - 10 * dip, 0, 0]; o.head = [-30 - 8 * hop, 0, 0]; o.jaw = [10 + 34 * sst(0.16, 0.24, t) * (1 - sst(0.27, 0.32, t)), 0, 0];
    o.spine1 = [4 - 10 * air, 0, 0]; o.hips = [-3 + 6 * dip, 0, 0];
    return o;
  } },
  // the lunge (1.0 s; strike 0.7-0.85): a deep crouch for the cue, launched at 0.64, through the air at the hero (2 m) with the jaws wide, lands at 0.86 and skids
  lunge: { dur: 1.0, fn: t => {
    const cr = sst(0.05, 0.36, t) * (1 - sst(0.62, 0.7, t)), shiver = Math.sin(t * 61) * 0.004 * sst(0.3, 0.5, t) * (1 - sst(0.6, 0.64, t));
    // the body's path: still through the crouch, then thrown: up and forward, down at 0.86, sliding to a stop
    const go = sst(0.62, 0.86, t), z = t < 0.86 ? LUNGE_Z * 0.9 * Math.pow(go, 0.85) : lerp(LUNGE_Z * 0.9, LUNGE_Z, ease(Math.min(1, (t - 0.86) / 0.14)));
    const arc = t < 0.64 || t > 0.87 ? 0 : Math.sin(Math.PI * (t - 0.64) / 0.23), y = -0.21 * cr + 0.2 * arc - 0.06 * sst(0.85, 0.9, t) * (1 - sst(0.92, 1, t)) + shiver;
    const o: Bones = { at: [0, y, z - 0.07 * cr] };
    // spine: gathered in the crouch, stretched long in the air, gathered again as it lands
    const ext = sst(0.62, 0.7, t) * (1 - sst(0.84, 0.92, t));
    o.hips = [-11 * cr + 6 * ext, 0, 0]; o.spine1 = [8 * cr - 12 * ext + 8 * sst(0.86, 0.95, t), 0, 0]; o.chest = [6 * cr - 6 * ext, 0, 0];
    o.neck = [40 + 32 * cr + 8 * ext, 0, 0]; o.head = [-30 - 26 * cr - 2 * ext, 0, 0];
    o.jaw = [12 + 4 * cr + 40 * sst(0.64, 0.74, t) * (1 - sst(0.88, 0.95, t)), 0, 0];
    o.tail1 = [-34 - 16 * cr + 40 * ext, 0, 0]; o.tail2 = [-10 + 14 * ext, 0, 0]; o.tail3 = [0, 0, 0];
    // hind paws: drawn up under the body in the crouch, push off until 0.69, trail behind in the air, come under it on the skid
    const hz = HP[2] + 0.07 * cr;
    for (const [l, sd] of [['hL', 1], ['hR', -1]] as const) {
      const x = HP[0] * sd;
      if (t < 0.69) { o['ik:' + l] = [x, HP[1], hz]; o['pa:' + l] = [0, -10 * cr, 0]; }
      else if (t < 0.87) { const k = sst(0.69, 0.75, t); o['ik:' + l] = [x, y + lerp(HP[1], 0.2, k), z + lerp(hz - LUNGE_Z * 0.2, -0.7, k)]; o['pa:' + l] = [-25 * k, 0, 0]; }
      else { const k = sst(0.85, 0.93, t); o['ik:' + l] = [x * 1.25, HP[1] + 0.1 * (1 - k), z + lerp(-0.5, HP[2] + 0.14, k)]; o['pa:' + l] = [40 * (1 - k), 0, 0]; }
    }
    // front paws: planted in the crouch, then reaching far out in front, then braced and skidding
    for (const [l, sd] of [['fL', 1], ['fR', -1]] as const) {
      const x = FP[0] * sd;
      if (t < 0.64) { o['ik:' + l] = [x * 1.15, FP[1], FP[2] + 0.03]; o['pa:' + l] = [0, 0, 0]; }
      else if (t < 0.86) { const k = sst(0.64, 0.72, t); o['ik:' + l] = [x * 1.1, y + lerp(FP[1] + 0.12, 0.3, k), z + lerp(FP[2] + 0.05, 0.72, k)]; o['pa:' + l] = [lerp(70, 10, k), 10, 0]; }
      else { o['ik:' + l] = [x * 1.25, FP[1], z + 0.52 - 0.08 * sst(0.9, 1, t)]; o['pa:' + l] = [-10, -10, 0]; }
    }
    return o;
  } },
  // after the lunge: two bounds back to its place on the ring (the view plays this; the sim is already circling)
  recoil: { dur: 0.6, fn: t => {
    const k = ease(Math.min(1, t / 0.6)), o = gait(BACK, t, [6, 0, 0]);
    o.at = [0, Math.abs(Math.sin(Math.PI * t / 0.3)) * 0.07, LUNGE_Z * (1 - k)];
    o.jaw = [16, 0, 0]; o.neck = [44, 0, 0]; o.head = [-32, 0, 0];
    return o;
  } },
  // struck: a flinch aside, the head thrown up, the hind legs buckling
  reel: { dur: 0.45, fn: t => {
    const k = Math.sin(Math.PI * Math.min(1, t / 0.45)) * (t < 0.08 ? t / 0.08 : 1), o = stand(0.03, 0);
    o.at = [0.04 * k, -0.07 * k, -0.08 * k]; o.hips = [8 * k, 0, 10 * k]; o.spine1 = [-10 * k, 12 * k, 0]; o.chest = [-6 * k, 0, 0];
    o.neck = [40 - 50 * k, 18 * k, 0]; o.head = [-30 + 14 * k, 14 * k, 8 * k]; o.jaw = [12 + 30 * k, 0, 0];
    o['ik:hL'] = [HP[0] + 0.05 * k, HP[1], HP[2] + 0.04 - 0.08 * k]; o['ik:hR'] = [-HP[0] + 0.05 * k, HP[1], HP[2] + 0.04 - 0.08 * k];
    return o;
  } },
  // dead: the legs go, it drops on its side, kicks once and is still
  dead: { dur: 1.8, keys: [
    { t: 0, at: [0, 0, 0], neck: [24, 0, 0], head: [-16, 0, 0], jaw: [20, 0, 0] },
    { t: 0.12, at: [0, 0.02, -0.05], neck: [-20, 0, 0], head: [10, 0, 0], jaw: [45, 0, 0], hips: [6, 0, 0], 'fUpper.L': [-30, 0, 0], 'fUpper.R': [-20, 0, 0] },
    { t: 0.45, at: [0.08, -0.26, -0.05], hips: [4, 0, 55], spine1: [0, 0, 10], neck: [10, 0, 10], head: [20, 0, 0], jaw: [25, 0, 0], 'fUpper.L': [40, 0, -20], 'fUpper.R': [30, 0, -10], 'fLower.L': [-60, 0, 0], 'fLower.R': [-40, 0, 0], 'hUpper.L': [-30, 0, -20], 'hUpper.R': [-20, 0, -10], 'hLower.L': [50, 0, 0], 'hLower.R': [40, 0, 0], tail1: [-10, 0, 0] },
    { t: 0.75, at: [0.18, -0.42, -0.05], hips: [0, 0, 86], spine1: [-6, 0, 4], chest: [-6, 0, 0], neck: [-10, 0, 0], head: [10, 0, 0], jaw: [30, 0, 0], 'fUpper.L': [55, 0, -10], 'fUpper.R': [45, 0, 0], 'fLower.L': [-20, 0, 0], 'fLower.R': [-50, 0, 0], 'hUpper.L': [-50, 0, -10], 'hUpper.R': [-35, 0, 0], 'hLower.L': [30, 0, 0], 'hLower.R': [60, 0, 0], tail1: [10, 0, 0] },
    { t: 0.95, 'hUpper.L': [-70, 0, -10], 'hLower.L': [10, 0, 0], 'fUpper.L': [65, 0, -10] },
    { t: 1.3, at: [0.18, -0.43, -0.05], hips: [0, 0, 88], 'fUpper.L': [50, 0, -10], 'fLower.L': [-30, 0, 0], 'hUpper.L': [-45, 0, -10], 'hLower.L': [30, 0, 0], jaw: [22, 0, 0] }] },
};
function addV3(a: V3 | undefined, b: V3): V3 { return [(a?.[0] ?? 0) + b[0], (a?.[1] ?? 0) + b[1], (a?.[2] ?? 0) + b[2]]; }

export class HoundView extends FoeView {
  protected clips = HOUND_CLIPS;
  protected limbs: Record<string, Limb> = {
    fL: { root: 'fUpper.L', mid: 'fLower.L', end: 'fPast.L', last: 'fPaw.L', tip: 'fPaw.L', back: [0, 0.065, -0.04], pole: [0, 0, -1] },
    fR: { root: 'fUpper.R', mid: 'fLower.R', end: 'fPast.R', last: 'fPaw.R', tip: 'fPaw.R', back: [0, 0.065, -0.04], pole: [0, 0, -1] },
    hL: { root: 'hUpper.L', mid: 'hLower.L', end: 'hMeta.L', last: 'hPaw.L', tip: 'hPaw.L', back: [0, 0.125, -0.05], pole: [0, 0, 1] },
    hR: { root: 'hUpper.R', mid: 'hLower.R', end: 'hMeta.R', last: 'hPaw.R', tip: 'hPaw.R', back: [0, 0.125, -0.05], pole: [0, 0, 1] },
  };
  readonly h: Hound;
  private feintClock = 0;
  private gaitT = 0;
  private back = -1;
  private wasLunge = 0;
  private px: number; private pz: number; private speed = 0; private vx = 0; private vz = 0;
  /** The body's turn off the sim's facing (radians): it runs along its path, the head stays on the hero. */
  private turn = 0;
  constructor(scene: THREE.Scene, geo: THREE.BufferGeometry, lo: THREE.BufferGeometry, mat: MatFactory, h: Hound) {
    super(scene, HOUND_FRAME, geo, mat, lo, h);
    this.h = h; this.px = h.x; this.pz = h.z;
  }
  protected choose(dt: number): [string, number] {
    const h = this.h;
    // its speed over the ground, smoothed
    if (dt > 0) { const vx = (h.x - this.px) / dt, vz = (h.z - this.pz) / dt, k = Math.min(1, dt * 8); this.vx += (vx - this.vx) * k; this.vz += (vz - this.vz) * k; this.speed = Math.hypot(this.vx, this.vz); }
    this.px = h.x; this.pz = h.z;
    if (h.mode === 'lunge') { this.wasLunge = h.mt; this.back = -1; return ['lunge', h.mt]; }
    if (this.wasLunge > 0.86 && !h.dead) { this.back = 0; }
    this.wasLunge = 0;
    if (this.back >= 0 && this.back < 0.6 && !(h.stunT > 0)) { this.back += dt; return ['recoil', this.back]; }
    this.back = -1;
    if (h.stunT > 0 || h.mode === 'reel') return ['reel', Math.max(0, 0.45 - h.stunT)];
    if (h.mode === 'feint') { this.feintClock += dt; return ['feint', Math.min(FEINT_T, this.feintClock)]; }
    this.feintClock = 0;
    if (h.mode === 'approach' && this.speed > 2) { this.gaitT += dt * Math.min(1.3, Math.max(0.6, this.speed / 4.2)); return ['run', this.gaitT]; }
    if (this.speed > 0.25) { this.gaitT += dt * Math.min(1.8, Math.max(0.5, this.speed / 1.1)); return ['trot', this.gaitT]; }
    return ['idle', this.clock];
  }
  /** Runs along its path with the head kept on the hero: the body turns toward its motion, the neck turns back. */
  protected adjust(p: Bones, clip: string): Bones {
    if (this.force) return p;
    const moving = clip === 'trot' || clip === 'run';
    let want = 0;
    if (moving && this.speed > 0.25) { let d = Math.atan2(this.vx, this.vz) - this.h.yaw; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; want = Math.max(-1.25, Math.min(1.25, d)) * sst(0.25, 0.8, this.speed); }
    this.turn += (want - this.turn) * 0.12;
    return Math.abs(this.turn) > 0.01 ? addPose(p, { neck: [0, -this.turn * 32, 0], head: [0, -this.turn * 24, -this.turn * 8] }) : p;
  }
  protected place(dt: number) { super.place(dt); this.group.rotation.y = this.h.yaw + (this.force ? 0 : this.turn); }
}

export { HOUND_CLIPS };
