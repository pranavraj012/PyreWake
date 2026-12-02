// Views of the region-1 foes: each reads its simulation, picks a clip, and poses its skinned body. Rendering only; the sims know nothing of this file.
// A clip is sparse keyed bone rotations (degrees, euler YXZ about the bone's rest axes: +X the character's left, +Y up, +Z forward; a positive x bends a limb or spine forward), eased between keys the way pose.ts eases its channels. `at` moves the whole body (metres).
import * as THREE from 'three';
import { Rig } from '../../anim/rig.ts';
import { HOUND_FRAME, HUMAN } from '../../anim/skeletons.ts';
import type { Fx } from '../../render/impact.ts';
import { skinnedShadow } from '../../render/shadowProxy.ts';
import { DEPTH } from '../../render/surface.ts';
import type { Mourner } from './mourner.ts';
import type { Hound } from './hound.ts';
import { FEINT_T } from './hound.ts';
import { DROP_CUE, LAND_LEAD, type HangingOne } from './hanging.ts';

const D = Math.PI / 180;
export type V3 = [number, number, number];
export type Bones = Record<string, V3>;
/** Makes a foe's surface material from its dissolve, flash and flash-at uniforms (the page owns the surface shader). */
export type MatFactory = (dis: { value: number }, flash: { value: THREE.Vector4 }, at: { value: THREE.Vector4 }) => THREE.Material;
export type Key = { t: number } & { [bone: string]: V3 | number };
export interface Clip { dur: number; loop?: boolean; keys?: Key[]; fn?: (t: number) => Bones }

/** Tags every vertex of a plain geometry with one material id (what the baked models carry), so the surface shader can shade it. */
export function tagMat(g: THREE.BufferGeometry, mat: number): THREE.BufferGeometry {
  const n = g.attributes.position.count, info = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) info.set([255, 128, 0, mat], i * 4);
  g.setAttribute('aInfo', new THREE.BufferAttribute(info, 4, true));
  return g;
}

const ease = (x: number) => x * x * (3 - 2 * x);
/** The pose at clip time t: each bone eased between the keys that carry it; keys left out hold. */
export function poseAt(c: Clip, t: number): Bones {
  if (c.fn) return c.fn(t);
  const keys = c.keys ?? [], T = c.loop ? t % c.dur : Math.min(t, c.dur), out: Bones = {}, names = new Set<string>();
  for (const k of keys) for (const b in k) if (b !== 't') names.add(b);
  for (const b of names) {
    let a: Key | null = null, n: Key | null = null;
    for (const k of keys) { if (!(b in k)) continue; if (k.t <= T) a = k; if (k.t >= T && !n) n = k; }
    const va = (a ? a[b] : n ? n[b] : [0, 0, 0]) as V3, vn = (n ? n[b] : a ? a[b] : [0, 0, 0]) as V3;
    const s = a && n && n.t > a.t ? ease((T - a.t) / (n.t - a.t)) : 0;
    out[b] = [va[0] + (vn[0] - va[0]) * s, va[1] + (vn[1] - va[1]) * s, va[2] + (vn[2] - va[2]) * s];
  }
  return out;
}

/** Poses a rig: rest, then each bone's euler, then the whole body's offset. */
function applyPose(rig: Rig, pose: Bones) {
  rig.reset();
  for (const b in pose) { if (b === 'at' || rig.byName[b] === undefined) continue; const v = pose[b]; rig.euler(b, v[0] * D, v[1] * D, v[2] * D); }
  const at = pose.at ?? [0, 0, 0];
  rig.rootPos.x += at[0]; rig.rootPos.y += at[1]; rig.rootPos.z += at[2];
  rig.fk(); rig.apply();
}

const sst = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const SW = (t: number, per: number, amp: number, ph = 0) => amp * Math.sin(t / per * Math.PI * 2 + ph);

/** Shared body: the rig, the skinned mesh, the dissolve into ash when it dies, and the test override. */
export abstract class FoeView {
  readonly group = new THREE.Group();
  readonly rig: Rig;
  private readonly s: { x: number; z: number; yaw: number; dead: boolean };
  readonly mesh: THREE.SkinnedMesh;
  /** 0 whole, 1 gone to ash: the surface shader's dissolve. */
  readonly dis = { value: 0 };
  readonly flash = { value: new THREE.Vector4(1, 0.3, 0.1, 0) };
  readonly flashAt = { value: new THREE.Vector4(0, 0, 0, 1) };
  /** Test override (tools/foes.mjs): play this clip at this time, ignoring the sim. */
  force: { clip: string; t: number } | null = null;
  /** Clip name in use this frame. */
  shown = '';
  /** Seconds since its death (-1 while alive). */
  deadT = -1;
  /** Own clock for idle and walk cycles. */
  protected clock = 0;
  protected emberT = -1;
  protected abstract clips: Record<string, Clip>;
  protected abstract choose(dt: number): [string, number];
  /** Where the body sits this frame (group-relative height), from the sim. */
  protected height(): number { return 0; }

  constructor(scene: THREE.Scene, frame: Rig, geo: THREE.BufferGeometry, mat: MatFactory, lo: THREE.BufferGeometry, s: { x: number; z: number; yaw: number; dead: boolean }) {
    this.s = s;
    this.rig = frame;
    this.mesh = new THREE.SkinnedMesh(geo, mat(this.dis, this.flash, this.flashAt));
    this.group.add(this.rig.bones[0], this.mesh);
    this.mesh.bind(this.rig.skeleton, new THREE.Matrix4());
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.customDepthMaterial = DEPTH.skin;
    this.mesh.frustumCulled = false;
    skinnedShadow(this.mesh, lo, DEPTH.skin);
    scene.add(this.group);
  }

  get x() { return this.s.x; }
  get z() { return this.s.z; }
  show(v: boolean) { this.group.visible = v; }

  /** One frame: choose the clip, pose the body, run the death. `t` is the global clock (seconds). */
  update(dt: number, t: number, fx: Fx | null) {
    this.clock += dt;
    if (this.s.dead && this.deadT < 0) { this.deadT = 0; this.emberT = 0; this.explode(t, fx); }
    if (this.deadT >= 0) this.deadT += dt;
    if (this.deadT >= 0) this.dis.value = sst(0.25, 1.9, this.deadT);
    const [name, ct] = this.force ? [this.force.clip, this.force.t] : this.deadT >= 0 ? ['dead', this.deadT] : this.choose(dt);
    this.shown = name;
    const clip = this.clips[name] ?? this.clips.idle;
    applyPose(this.rig, poseAt(clip, ct));
    this.group.position.set(this.s.x, this.height(), this.s.z);
    this.group.rotation.set(0, this.s.yaw, 0);
    this.group.updateMatrixWorld(true);
  }

  /** Ash and embers as it goes. */
  protected explode(t: number, fx: Fx | null) {
    if (!fx) return;
    const p = new THREE.Vector3(this.s.x, 0.9, this.s.z), up = new THREE.Vector3(0, 1, 0);
    fx.puffs.emit(new THREE.Vector3(this.s.x, 0.1, this.s.z), 14, 2.6, 1.3, t);
    fx.sparks.emit(p, up, 46, 3.2, 2.2, -2.2, t);
    fx.bursts.add('fire', new THREE.Vector3(this.s.x, 0.7, this.s.z), 1.4, 0.45, t, 0.4, 1.4, 0.5, 0.15);
  }
}

// ------------------------------------------------------------------ the Mourner
const MOURNER_CLIPS: Record<string, Clip> = {
  // the head bowed under the cowl; the shroud breathes
  idle: { dur: 4, loop: true, keys: [
    { t: 0, spine1: [8, 0, 0], spine2: [10, 0, 0], chest: [4, 0, 0], neck: [20, 0, 0], head: [12, 0, 3], 'upperArm.L': [-6, 0, -40], 'upperArm.R': [-6, 0, 40], 'foreArm.L': [-22, 0, 0], 'foreArm.R': [-22, 0, 0] },
    { t: 2, spine1: [6, 0, 1], spine2: [9, 0, -1], neck: [18, 0, 0], head: [14, 0, -2], 'upperArm.L': [-2, 0, -40], 'upperArm.R': [-2, 0, 40], 'foreArm.L': [-26, 0, 0], 'foreArm.R': [-26, 0, 0] },
    { t: 4, spine1: [8, 0, 0], spine2: [10, 0, 0], neck: [20, 0, 0], head: [12, 0, 3], 'upperArm.L': [-6, 0, -40], 'upperArm.R': [-6, 0, 40], 'foreArm.L': [-22, 0, 0], 'foreArm.R': [-22, 0, 0] }] },
  // a shamble: the body sways, the arms swing, the shroud drags
  walk: { dur: 1.7, loop: true, fn: t => {
    const p = 2 * Math.PI * t / 1.7, s = Math.sin(p);
    return { at: [s * 0.02, 0, 0], hips: [0, 0, s * 3], spine1: [8, s * 4, s * 2], spine2: [10, -s * 3, 0], neck: [20, 0, 0], head: [12, 0, 4],
      'upperArm.L': [-10 + 14 * s, 0, -40], 'upperArm.R': [-10 - 14 * s, 0, 40], 'foreArm.L': [-14, 0, 0], 'foreArm.R': [-14, 0, 0] };
  } },
  // the swipe: the left arm pulled up and out (the wind-up, 0.5 s from cue to strike), then across the front
  swipe: { dur: 1.3, keys: [
    { t: 0, spine1: [8, 0, 0], spine2: [10, 0, 0], neck: [20, 0, 0], 'upperArm.L': [-6, 0, -40], 'upperArm.R': [-6, 0, 40], 'foreArm.L': [-22, 0, 0], 'foreArm.R': [-22, 0, 0] },
    { t: 0.3, spine1: [8, 20, -4], spine2: [10, 28, -6], 'upperArm.L': [40, 0, -150], 'foreArm.L': [-70, 0, 0], 'upperArm.R': [-6, 0, 40] },
    { t: 0.8, spine1: [8, -22, 6], spine2: [10, -30, 8], 'upperArm.L': [-88, 0, 20], 'foreArm.L': [-18, 0, 0] },
    { t: 1.0, spine1: [8, -16, 4], spine2: [10, -22, 6], 'upperArm.L': [-96, 0, 30], 'foreArm.L': [-10, 0, 0] },
    { t: 1.3, spine1: [8, 0, 0], spine2: [10, 0, 0], neck: [20, 0, 0], 'upperArm.L': [-10, 0, -40], 'foreArm.L': [-10, 0, 0] }] },
  // the grab: both arms swung wide back, then snapped forward and in; the hold is in front of the hero
  grab: { dur: 1.6, keys: [
    { t: 0, spine1: [8, 0, 0], spine2: [10, 0, 0], neck: [20, 0, 0], 'upperArm.L': [-6, 0, -40], 'upperArm.R': [-6, 0, 40], 'foreArm.L': [-22, 0, 0], 'foreArm.R': [-22, 0, 0] },
    { t: 0.4, spine1: [0, 0, 0], spine2: [4, 0, 0], neck: [6, 0, 0], head: [4, 0, 0], 'upperArm.L': [48, 0, -100], 'upperArm.R': [48, 0, 100], 'foreArm.L': [-34, 0, 0], 'foreArm.R': [-34, 0, 0] },
    { t: 0.9, spine1: [20, 0, 0], spine2: [24, 0, 0], neck: [18, 0, 0], head: [6, 0, 0], 'upperArm.L': [-100, 0, -14], 'upperArm.R': [-100, 0, 14], 'foreArm.L': [-40, 0, 0], 'foreArm.R': [-40, 0, 0] },
    { t: 1.05, spine1: [20, 0, 0], spine2: [24, 0, 0], neck: [18, 0, 0], 'upperArm.L': [-100, 0, -14], 'upperArm.R': [-100, 0, 14], 'foreArm.L': [-40, 0, 0], 'foreArm.R': [-40, 0, 0] },
    { t: 1.6, spine1: [8, 0, 0], spine2: [10, 0, 0], neck: [20, 0, 0], 'upperArm.L': [-10, 0, -40], 'upperArm.R': [-10, 0, 40], 'foreArm.L': [-10, 0, 0], 'foreArm.R': [-10, 0, 0] }] },
  reel: { dur: 0.9, keys: [
    { t: 0, spine1: [-20, 0, 0], spine2: [-20, 0, 0], neck: [-8, 0, 0], 'upperArm.L': [10, 0, -70], 'upperArm.R': [10, 0, 70] },
    { t: 0.9, spine1: [8, 0, 0], spine2: [10, 0, 0], neck: [20, 0, 0] }] },
  dead: { dur: 1.8, keys: [
    { t: 0, spine1: [8, 0, 0], spine2: [10, 0, 0], neck: [20, 0, 0], 'upperArm.L': [-6, 0, -40], 'upperArm.R': [-6, 0, 40], 'foreArm.L': [-22, 0, 0], 'foreArm.R': [-22, 0, 0] },
    { t: 0.5, spine1: [40, 0, 0], spine2: [50, 0, 0], neck: [30, 0, 0], 'thigh.L': [-40, 0, 0], 'thigh.R': [-40, 0, 0], 'upperArm.L': [20, 0, -60] },
    { t: 1.1, spine1: [70, 0, 0], spine2: [80, 0, 0], neck: [40, 0, 0], at: [0, -0.3, 0] as V3 }] },
};

export class MournerView extends FoeView {
  protected clips = MOURNER_CLIPS;
  readonly m: Mourner;
  private walkT = 0;
  constructor(scene: THREE.Scene, geo: THREE.BufferGeometry, lo: THREE.BufferGeometry, mat: MatFactory, m: Mourner) {
    super(scene, new Rig(HUMAN), geo, mat, lo, m);
    this.m = m;
  }
  protected choose(dt: number): [string, number] {
    const m = this.m;
    if (m.stunT > 0 || m.mode === 'reel') { this.walkT = 0; return ['reel', Math.max(0, 0.9 - m.stunT)]; }
    if (m.mode === 'swipe' || m.mode === 'grab') return [m.mode, m.mt];
    if (m.mode === 'approach') { this.walkT += dt; return ['walk', this.walkT]; }
    this.walkT = 0;
    return ['idle', this.clock];
  }
}

// ------------------------------------------------------------------ the Pyre-hound
/** A quadruped pose from its own clock: a trot, the four legs in diagonal pairs. */
const trot = (t: number, T: number, amp: number, head = 0): Bones => {
  const ph = 2 * Math.PI * t / T, s = (k: number) => Math.sin(ph + k);
  return {
    spine1: [-4 + 2 * s(0), 0, 0], chest: [-3, 0, 0], neck: [12 + head, 0, 0], head: [4, 0, 0],
    'fUpper.L': [amp * s(0), 0, 0], 'fUpper.R': [amp * s(Math.PI), 0, 0], 'hUpper.L': [-amp * s(0), 0, 0], 'hUpper.R': [-amp * s(Math.PI), 0, 0],
    'fLower.L': [-amp * 0.5 * (1 + s(0)), 0, 0], 'fLower.R': [-amp * 0.5 * (1 + s(Math.PI)), 0, 0], 'hLower.L': [amp * 0.4 * (1 + s(0)), 0, 0], 'hLower.R': [amp * 0.4 * (1 + s(Math.PI)), 0, 0],
    'tail1': [-18 + 6 * s(0), 0, 0], 'tail2': [-6 + 8 * s(1), 0, 0],
  };
};
const HOUND_CLIPS: Record<string, Clip> = {
  trot: { dur: 0.6, loop: true, fn: t => trot(t, 0.6, 22) },
  run: { dur: 0.4, loop: true, fn: t => { const p = trot(t, 0.4, 42); return { ...p, spine1: [-14 + 8 * Math.sin(t / 0.4 * 6.283), 0, 0], chest: [-8, 0, 0], neck: [10, 0, 0] }; } },
  // the feint: the front legs lift and the hound hops in and back; no strike
  feint: { dur: FEINT_T, keys: [
    { t: 0, ...{ 'fUpper.L': [0, 0, 0], 'fUpper.R': [0, 0, 0] }, spine1: [-4, 0, 0], neck: [12, 0, 0] },
    { t: FEINT_T * 0.5, 'fUpper.L': [-48, 0, 0], 'fUpper.R': [-48, 0, 0], 'fLower.L': [-70, 0, 0], 'fLower.R': [-70, 0, 0], 'hUpper.L': [30, 0, 0], 'hUpper.R': [30, 0, 0], spine1: [-6, 0, 0], neck: [16, 0, 0], at: [0, 0.14, 0] as V3 },
    { t: FEINT_T, spine1: [-4, 0, 0], neck: [12, 0, 0] }] },
  // the lunge: a crouch that shows for the whole cue (0.5 s), then the body thrown forward, jaw open
  lunge: { dur: 1.0, keys: [
    { t: 0, spine1: [-4, 0, 0], neck: [12, 0, 0], head: [4, 0, 0] },
    { t: 0.2, spine1: [14, 0, 0], chest: [10, 0, 0], neck: [24, 0, 0], head: [20, 0, 0], 'fUpper.L': [-30, 0, 0], 'fUpper.R': [-30, 0, 0], 'fLower.L': [60, 0, 0], 'fLower.R': [60, 0, 0], 'hUpper.L': [-60, 0, 0], 'hUpper.R': [-60, 0, 0], 'hLower.L': [80, 0, 0], 'hLower.R': [80, 0, 0], at: [0, -0.12, 0] as V3 },
    { t: 0.7, spine1: [-8, 0, 0], chest: [-6, 0, 0], neck: [50, 0, 0], head: [40, 0, 0], jaw: [30, 0, 0], 'fUpper.L': [70, 0, 0], 'fUpper.R': [70, 0, 0], 'fLower.L': [-10, 0, 0], 'fLower.R': [-10, 0, 0], 'hUpper.L': [60, 0, 0], 'hUpper.R': [60, 0, 0], 'hLower.L': [-40, 0, 0], 'hLower.R': [-40, 0, 0], at: [0, 0.06, 0.3] as V3 },
    { t: 0.85, spine1: [-8, 0, 0], neck: [50, 0, 0], head: [40, 0, 0], jaw: [30, 0, 0], 'fUpper.L': [70, 0, 0], 'fUpper.R': [70, 0, 0], at: [0, 0.04, 0.42] as V3 },
    { t: 1.0, spine1: [-4, 0, 0], neck: [12, 0, 0], head: [-10, 0, 0] }] },
  reel: { dur: 0.5, keys: [
    { t: 0, spine1: [-24, 0, 0], neck: [-30, 0, 0], head: [-20, 0, 0], at: [0, 0, -0.1] as V3 },
    { t: 0.5, spine1: [-4, 0, 0], neck: [12, 0, 0], head: [-10, 0, 0] }] },
  dead: { dur: 1.2, keys: [
    { t: 0, spine1: [-4, 0, 0], neck: [12, 0, 0] },
    { t: 0.5, 'hips': [0, 0, 60], neck: [8, 0, 0], 'fUpper.L': [40, 0, 0], 'fUpper.R': [40, 0, 0], 'hUpper.L': [-40, 0, 0], at: [0, -0.2, 0] as V3 },
    { t: 1.2, 'hips': [0, 0, 85], neck: [8, 0, 0], 'fUpper.L': [60, 0, 0], 'fUpper.R': [60, 0, 0], at: [0, -0.3, 0] as V3 }] },
  idle: { dur: 1, loop: true, fn: t => trot(t, 2.2, 3) },
};

export class HoundView extends FoeView {
  protected clips = HOUND_CLIPS;
  readonly h: Hound;
  private feintClock = 0;
  constructor(scene: THREE.Scene, geo: THREE.BufferGeometry, lo: THREE.BufferGeometry, mat: MatFactory, h: Hound) {
    super(scene, new Rig(HOUND_FRAME), geo, mat, lo, h);
    this.h = h;
  }
  protected choose(dt: number): [string, number] {
    const h = this.h;
    if (h.stunT > 0 || h.mode === 'reel') return ['reel', Math.max(0, 0.45 - h.stunT)];
    if (h.mode === 'lunge') return ['lunge', h.mt];
    if (h.mode === 'feint') { this.feintClock += dt; return ['feint', Math.min(FEINT_T, this.feintClock)]; }
    this.feintClock = 0;
    if (h.mode === 'approach') return ['run', this.clock];
    return ['trot', this.clock];
  }
}

// ------------------------------------------------------------------ the Hanging One
/** Hung by the neck: limp, the head bowed, the arms down; the legs dangle. */
const HANG: Bones = { spine1: [6, 0, 0], spine2: [4, 0, 0], neck: [10, 0, 0], head: [30, 0, 0], 'upperArm.L': [4, 0, -40], 'upperArm.R': [4, 0, 40], 'foreArm.L': [-14, 0, 0], 'foreArm.R': [-14, 0, 0], 'thigh.L': [-16, 0, 0], 'thigh.R': [-10, 0, 0], 'shin.L': [26, 0, 0], 'shin.R': [18, 0, 0], 'hand.L': [0, 0, 0] };
const HANGING_CLIPS: Record<string, Clip> = {
  hang: { dur: 3, loop: true, fn: t => ({ ...HANG, at: [0, Math.sin(t / 3 * 6.283) * 0.01, 0] as V3, spine1: [6 + 2 * Math.sin(t * 1.3), 0, 3 * Math.sin(t * 0.9)], 'upperArm.L': [4 + 3 * Math.sin(t * 1.1), 0, -40] as V3 }) },
  // the shadow grows; the body shivers and the head lifts
  cue: { dur: DROP_CUE, keys: [
    { t: 0, ...HANG },
    { t: DROP_CUE, ...HANG, neck: [0, 0, 0], head: [-4, 0, 0], 'upperArm.L': [30, 0, -50], 'upperArm.R': [-6, 0, 40], 'foreArm.L': [-40, 0, 0] }] },
  // the drop and the landing: knees and spine bent at the ground, the claw comes up, and it rises slowly
  land: { dur: 0.8, keys: [
    { t: 0, ...HANG },
    { t: LAND_LEAD, spine1: [30, 0, 0], spine2: [30, 0, 0], neck: [20, 0, 0], head: [20, 0, 0], 'thigh.L': [-80, 0, 0], 'thigh.R': [-80, 0, 0], 'shin.L': [110, 0, 0], 'shin.R': [110, 0, 0], 'upperArm.L': [-30, 0, -60], 'upperArm.R': [-10, 0, 50], at: [0, -0.1, 0] as V3 },
    { t: 0.7, spine1: [28, 0, 0], spine2: [28, 0, 0], neck: [24, 0, 0], head: [16, 0, 0], 'thigh.L': [-80, 0, 0], 'thigh.R': [-80, 0, 0], 'shin.L': [110, 0, 0], 'shin.R': [110, 0, 0], 'upperArm.L': [-30, 0, -60], 'upperArm.R': [-10, 0, 50], at: [0, -0.1, 0] as V3 },
    { t: 0.8, spine1: [8, 0, 0], neck: [14, 0, 0], head: [14, 0, 0], 'upperArm.L': [-20, 0, -50], 'upperArm.R': [-10, 0, 40] }] },
  idle: { dur: 2.4, loop: true, fn: t => ({ spine1: [4 + 3 * Math.sin(t * 2.1), 0, 2 * Math.sin(t * 1.4)], neck: [6, 0, 0], head: [10, 0, 0], 'upperArm.L': [-10 + 6 * Math.sin(t * 1.7), 0, -40] as V3, 'upperArm.R': [-10 - 6 * Math.sin(t * 1.5), 0, 40] as V3, 'foreArm.L': [-18, 0, 0], 'foreArm.R': [-18, 0, 0], 'thigh.L': [-8, 0, 0], 'thigh.R': [-8, 0, 0], 'shin.L': [12, 0, 0], 'shin.R': [12, 0, 0] }) },
  // the clutch and the rake: the left hand pulled back, then driven forward at the hero
  clutch: { dur: 1.2, keys: [
    { t: 0, spine1: [4, 0, 0], 'upperArm.L': [-10, 0, -40], 'foreArm.L': [-14, 0, 0] },
    { t: 0.3, spine1: [-6, 14, 0], 'upperArm.L': [60, 0, -70], 'foreArm.L': [-80, 0, 0] },
    { t: 0.8, spine1: [10, -10, 0], 'upperArm.L': [-96, 0, -12], 'foreArm.L': [-30, 0, 0] },
    { t: 0.95, spine1: [10, -10, 0], 'upperArm.L': [-96, 0, -12], 'foreArm.L': [-30, 0, 0] },
    { t: 1.2, spine1: [4, 0, 0], 'upperArm.L': [-10, 0, -40], 'foreArm.L': [-14, 0, 0] }] },
  rake: { dur: 1.2, keys: [
    { t: 0, spine1: [4, 0, 0], 'upperArm.L': [-10, 0, -40], 'foreArm.L': [-14, 0, 0] },
    { t: 0.3, spine1: [-4, 24, 0], 'upperArm.L': [10, 0, -100], 'foreArm.L': [-40, 0, 0] },
    { t: 0.8, spine1: [8, -26, 0], 'upperArm.L': [-72, 0, 30], 'foreArm.L': [-20, 0, 0] },
    { t: 0.95, spine1: [8, -26, 0], 'upperArm.L': [-80, 0, 34], 'foreArm.L': [-20, 0, 0] },
    { t: 1.2, spine1: [4, 0, 0], 'upperArm.L': [-10, 0, -40], 'foreArm.L': [-14, 0, 0] }] },
  reel: { dur: 0.6, keys: [
    { t: 0, spine1: [-20, 0, 0], neck: [-6, 0, 0], head: [4, 0, 0] },
    { t: 0.6, spine1: [4, 0, 0], neck: [10, 0, 0], head: [30, 0, 0] }] },
  dead: { dur: 1.6, keys: [
    { t: 0, ...HANG },
    { t: 0.6, spine1: [40, 0, 0], spine2: [40, 0, 0], neck: [30, 0, 0], 'thigh.L': [-50, 0, 0], 'thigh.R': [-50, 0, 0], 'shin.L': [60, 0, 0], 'shin.R': [60, 0, 0], at: [0, -0.3, 0] as V3 },
    { t: 1.6, spine1: [70, 0, 0], spine2: [70, 0, 0], neck: [40, 0, 0], 'thigh.L': [-70, 0, 0], 'thigh.R': [-70, 0, 0], 'shin.L': [90, 0, 0], 'shin.R': [90, 0, 0], at: [0, -0.8, 0] as V3 }] },
};

export class HangingView extends FoeView {
  protected clips = HANGING_CLIPS;
  readonly hg: HangingOne;
  /** The rope from the anchor to the neck, and the shadow on the ground. */
  readonly rope: THREE.Mesh;
  readonly shade: THREE.Mesh;
  private landed = false;
  private hung = 0;
  constructor(scene: THREE.Scene, geo: THREE.BufferGeometry, lo: THREE.BufferGeometry, mat: MatFactory, ropeMat: THREE.Material, hg: HangingOne) {
    super(scene, new Rig(HUMAN), geo, mat, lo, hg);
    this.hg = hg;
    this.rope = new THREE.Mesh(tagMat(new THREE.CylinderGeometry(0.011, 0.011, 1, 6, 1), 11), ropeMat);
    this.rope.castShadow = false; this.rope.frustumCulled = false; scene.add(this.rope);
    this.shade = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uK: { value: 0 } },
      vertexShader: 'varying vec2 u; void main(){ u = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 u; uniform float uK; void main(){ float d = length(u); float a = smoothstep(1., .25, d) * uK * .72; gl_FragColor = vec4(0., 0., 0., a); }' }));
    this.shade.rotation.x = -Math.PI / 2; this.shade.renderOrder = 2; scene.add(this.shade);
  }
  /** Hung: the anchor is up; fallen: the body is on the ground. */
  protected height(): number { return this.hg.dropped ? this.dropY() : this.hangY; }
  /** Height of the body while hung: its feet sit about half a metre off the ground. */
  readonly hangY = 2.3 - 1.8;
  private dropY(): number {
    if (this.hg.phase === 'fight') return 0;
    if (this.hg.phase === 'fall') { const k = Math.min(1, this.hg.mt / LAND_LEAD); return this.hangY * (1 - k * k); }
    return this.hangY;
  }
  protected choose(dt: number): [string, number] {
    const g = this.hg;
    if (g.dead) return ['dead', this.deadT];
    if (g.phase === 'hang') return ['hang', this.clock];
    if (g.phase === 'cue') return ['cue', g.cueT];
    if (g.phase === 'fall') return ['land', g.mt];
    if (g.stunT > 0 || g.mode === 'reel') return ['reel', Math.max(0, 0.6 - g.stunT)];
    if (g.mode === 'clutch' || g.mode === 'rake') return [g.mode, g.mt];
    return ['idle', this.clock];
  }
  update(dt: number, t: number, fx: Fx | null) {
    super.update(dt, t, fx);
    if (this.hg.phase === 'fall' && !this.landed) { this.landed = true; if (fx) { fx.puffs.emit(new THREE.Vector3(this.x, 0.1, this.z), 12, 2.4, 0.8, t); fx.bursts.add('ring', new THREE.Vector3(this.x, 0.05, this.z), 1.6, 0.5, t, 0, 1.2, 0.6, 0.2); } }
    if (this.hg.phase === 'hang' || this.hg.phase === 'cue') this.landed = false;
    // the rope: from the anchor to the top of its head
    const anchor = new THREE.Vector3(this.x, 2.3, this.z), neck = this.rig.bones[this.rig.i('neck')].getWorldPosition(new THREE.Vector3()), top = neck.clone().add(new THREE.Vector3(0, 0.02, 0));
    const hung = this.hg.dropped ? 0 : 1; this.rope.visible = hung > 0.5 && !this.hg.dead;
    if (this.rope.visible) { const d = anchor.clone().sub(top), L = d.length(); this.rope.position.copy(top).addScaledVector(d, 0.5); this.rope.scale.set(1, Math.max(0.01, L), 1); this.rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); }
    // the shadow: grows through the cue and is full at the landing
    this.hung = this.hg.shadow;
    const k = this.hung;
    (this.shade.material as THREE.ShaderMaterial).uniforms.uK.value = k;
    this.shade.position.set(this.x, 0.01, this.z); const r = 0.5 + 0.5 * k; this.shade.scale.set(r, r, 1); this.shade.visible = k > 0.01;
  }
}

/** Every clip of each kind, by name (the test page films them all). */
export const CLIPS = { mourner: MOURNER_CLIPS, hound: HOUND_CLIPS, hanging: HANGING_CLIPS };
