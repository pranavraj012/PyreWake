// The shared body of a region-1 foe's view: the rig and its skinned mesh, clips (keyed or procedural), legs and arms placed by IK, a short cross-fade between
// clips (so no clip ever pops), and the death: the body burns through with embers, then goes up in ash. Rendering only; the sims know nothing of this file.
// A clip is bone rotations in degrees (euler YXZ about the bone's rest axes: +X the character's left, +Y up, +Z forward). A positive x tips a bone's +Y forward
// and its +Z down: a spine or a neck bends forward, a hanging limb swings BACK (an arm raised in front, a thigh stepping, a bent elbow are negative x; a bent
// knee positive); a positive z swings a left limb out to the left. Eased between keys. Special keys: `at` moves the whole body (metres, its own space), `ik:<limb>` puts a limb's end at a point
// (body space), `pa:<limb>` bends the limb's last joints (degrees: [wrist or hock, toes, 0]).
import * as THREE from 'three';
import { Rig } from '../../anim/rig.ts';
import type { BoneDef } from '../../anim/skeletons.ts';
import type { Fx } from '../../render/impact.ts';
import { skinnedShadow } from '../../render/shadowProxy.ts';
import { DEPTH } from '../../render/surface.ts';

export const D = Math.PI / 180;
export type V3 = [number, number, number];
export type Bones = Record<string, V3>;
/** Makes a foe's surface material from its dissolve, flash and flash-at uniforms (the page owns the surface shader). */
export type MatFactory = (dis: { value: number }, flash: { value: THREE.Vector4 }, at: { value: THREE.Vector4 }) => THREE.Material;
export type Key = { t: number } & { [bone: string]: V3 | number };
export interface Clip { dur: number; loop?: boolean; keys?: Key[]; fn?: (t: number) => Bones }

/** Tags every vertex of a plain geometry with one material id (what the baked models carry), so the surface shader can shade it. */
export function tagMat(g: THREE.BufferGeometry, mat: number, ao = 255, cv = 128): THREE.BufferGeometry {
  const n = g.attributes.position.count, info = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) info.set([ao, cv, 0, mat], i * 4);
  g.setAttribute('aInfo', new THREE.BufferAttribute(info, 4, true));
  return g;
}

export const ease = (x: number) => x * x * (3 - 2 * x);
export const sst = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerpV = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const addV = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sclV = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
/** Mixes two poses: every key of either, b's weight w (a key one lacks counts as zero rotation). */
export function mixPose(a: Bones, b: Bones, w: number): Bones {
  const o: Bones = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const va = a[k], vb = b[k];
    if (k.startsWith('ik:')) { o[k] = va && vb ? lerpV(va, vb, w) : (w < 0.5 ? va ?? vb : vb ?? va)!; continue; }
    o[k] = lerpV(va ?? [0, 0, 0], vb ?? [0, 0, 0], w);
  }
  return o;
}
/** Adds b's rotations onto a's (b's ik keys replace a's). */
export function addPose(a: Bones, b: Bones, w = 1): Bones {
  const o: Bones = { ...a };
  for (const k in b) o[k] = k.startsWith('ik:') ? b[k] : addV(a[k] ?? [0, 0, 0], sclV(b[k], w));
  return o;
}

/** The pose at clip time t: each key eased between the keys that carry it; keys left out hold. */
export function poseAt(c: Clip, t: number): Bones {
  if (c.fn) return c.fn(c.loop ? ((t % c.dur) + c.dur) % c.dur : Math.min(t, c.dur));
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

/** A limb placed by IK: root -> mid -> end reach the target's wrist (or ankle); `last` (if any) is then aimed from the end to the target itself,
 * and `tip` turned flat (toes). `back` is the vector from the target to the end bone at rest (the pastern, the cannon); `pole` the side the mid joint bends to. */
export interface Limb { root: string; mid: string; end: string; last?: string; tip?: string; back?: V3; pole: V3 }

const T0 = new THREE.Vector3(), T1 = new THREE.Vector3(), T2 = new THREE.Vector3(), Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), E0 = new THREE.Euler();
/** Turns bone k (character space) so its rest direction to `child` points along dir. */
export function aim(rig: Rig, k: number, child: number, dir: THREE.Vector3) {
  T0.copy(rig.rest[child]).sub(rig.rest[k]).normalize();
  Q0.setFromUnitVectors(T0, T1.copy(dir).normalize());
  rig.setRot(k, Q0);
}

/** Shared body: the rig, the skinned mesh, clips with cross-fades, the death, and the test override. */
export abstract class FoeView {
  readonly group = new THREE.Group();
  readonly rig: Rig;
  protected readonly s: { x: number; z: number; yaw: number; dead: boolean };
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
  protected abstract clips: Record<string, Clip>;
  protected abstract choose(dt: number): [string, number];
  /** Limbs placed by IK, by the name their `ik:` keys use. */
  protected limbs: Record<string, Limb> = {};
  /** Where the body sits this frame (group-relative height), from the sim. */
  protected height(): number { return 0; }
  /** Seconds a change of clip cross-fades over. */
  protected fade = 0.16;
  private from: THREE.Quaternion[] = [];
  private fromRoot = new THREE.Vector3();
  private fadeT = 1;
  private last = '';
  /** The pose of this frame (after IK, before the fade), for subclasses that read it. */
  protected pose: Bones = {};

  constructor(scene: THREE.Scene, frame: BoneDef[], geo: THREE.BufferGeometry, mat: MatFactory, lo: THREE.BufferGeometry, s: { x: number; z: number; yaw: number; dead: boolean }) {
    this.s = s;
    this.rig = new Rig(frame);
    this.mesh = new THREE.SkinnedMesh(geo, mat(this.dis, this.flash, this.flashAt));
    this.group.add(this.rig.bones[0], this.mesh);
    this.mesh.bind(this.rig.skeleton, new THREE.Matrix4());
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.customDepthMaterial = DEPTH.skin;
    this.mesh.frustumCulled = false;
    skinnedShadow(this.mesh, lo, DEPTH.skin);
    scene.add(this.group);
    this.from = this.rig.local.map(q => q.clone());
  }

  get x() { return this.s.x; }
  get z() { return this.s.z; }
  show(v: boolean) { this.group.visible = v; }
  /** A bone's world position this frame. */
  bonePos(name: string, out = new THREE.Vector3()) { return this.rig.bones[this.rig.i(name)].getWorldPosition(out); }

  /** One frame: choose the clip, pose the body, run the death. `t` is the global clock (seconds). */
  update(dt: number, t: number, fx: Fx | null) {
    this.clock += dt;
    if (this.s.dead && this.deadT < 0) { this.deadT = 0; this.dieFx(0, 0, t, fx); }
    if (this.deadT >= 0) { const was = this.deadT; this.deadT += dt; this.dieFx(was, this.deadT, t, fx); }
    const [name, ct] = this.force ? [this.force.clip, this.force.t] : this.deadT >= 0 ? ['dead', this.deadT] : this.choose(dt);
    if (name !== this.last) { for (let i = 0; i < this.from.length; i++) this.from[i].copy(this.rig.local[i]); this.fromRoot.copy(this.rig.rootPos); this.fadeT = this.force || !this.last ? 1 : 0; this.last = name; }
    this.shown = name;
    const clip = this.clips[name] ?? this.clips.idle;
    this.pose = this.adjust(poseAt(clip, ct), name, ct);
    this.applyPose(this.pose);
    if (this.fadeT < 1) {
      this.fadeT = Math.min(1, this.fadeT + dt / this.fade);
      const w = ease(this.fadeT);
      for (let i = 0; i < this.from.length; i++) this.rig.local[i].slerpQuaternions(this.from[i], Q1.copy(this.rig.local[i]), w);
      this.rig.rootPos.lerpVectors(this.fromRoot, T2.copy(this.rig.rootPos), w);
      this.rig.fk();
    }
    this.rig.apply();
    this.place(dt);
    this.group.updateMatrixWorld(true);
  }
  /** A last change to the pose before it is applied (the live view's look, lean, gait speed). */
  protected adjust(p: Bones, _clip: string, _t: number): Bones { return p; }
  /** Puts the group where the sim is. */
  protected place(_dt: number) {
    this.group.position.set(this.s.x, this.height(), this.s.z);
    this.group.rotation.set(0, this.s.yaw, 0);
  }

  /** Rest, then each bone's rotation, the body's offset, then the limbs' IK. */
  protected applyPose(pose: Bones) {
    const rig = this.rig;
    for (const l of rig.local) l.identity();
    rig.rootPos.copy(rig.rest[0]);
    for (const b in pose) { const k = rig.byName[b]; if (k === undefined) continue; const v = pose[b]; rig.local[k].setFromEuler(E0.set(v[0] * D, v[1] * D, v[2] * D, 'YXZ')); }
    const at = pose.at; if (at) { rig.rootPos.x += at[0]; rig.rootPos.y += at[1]; rig.rootPos.z += at[2]; }
    rig.fk();
    for (const name in this.limbs) {
      const tg = pose['ik:' + name]; if (!tg) continue;
      this.solve(this.limbs[name], tg, pose['pa:' + name] ?? [0, 0, 0]);
    }
  }
  /** One limb: the end joint is put at target + back (bent by pa), the chain solved to it, the last bone aimed at the target, the tip turned. */
  protected solve(l: Limb, tg: V3, pa: V3) {
    const rig = this.rig, end = rig.i(l.end), P = T2.set(tg[0], tg[1], tg[2]);
    const back = T0.set(...(l.back ?? [0, 0, 0])).applyAxisAngle(T1.set(1, 0, 0), pa[0] * D);
    const W = P.clone().add(back);
    rig.ik(l.root, l.mid, l.end, W, T1.set(l.pole[0], l.pole[1], l.pole[2]), T0.set(l.pole[0], l.pole[1], l.pole[2]));
    rig.fk();
    if (l.last) {
      const k = rig.i(l.last), dir = P.clone().sub(rig.pos[end]);
      if (dir.lengthSq() > 1e-8) aim(rig, end, k, dir);
      rig.fk();
      if (l.tip) { const tk = rig.i(l.tip); rig.setRot(tk, Q0.setFromEuler(E0.set(pa[1] * D, 0, 0))); rig.fk(); }
    }
  }

  /** The death, as a reward: a flash and a burst of embers on the blow, the body burning through for a second and a half while embers pour off it,
   * then a last gust of ash and sparks as it goes, and a ring of ash on the ground. was and now: seconds since death, this frame. */
  protected dieFx(was: number, now: number, t: number, fx: Fx | null) {
    this.dis.value = sst(0.35, 1.9, now);
    // the flash: white-hot on the blow, fading to ember
    const fl = now < 0.08 ? 1 : Math.max(0, 1 - (now - 0.08) / 0.5);
    this.flash.value.set(1, 0.42, 0.12, fl * 1.6);
    const c = this.centre();
    this.flashAt.value.set(c.x, c.y, c.z, 1.3);
    if (!fx) return;
    const up = T1.set(0, 1, 0);
    if (was === 0 && now === 0) {
      fx.sparks.emit(c, up, 60, 4.2, 2.4, 1.1, t);
      fx.bursts.add('flare', c.clone(), 1.6, 0.35, t, 0, 1.4, 0.55, 0.18);
      return;
    }
    // embers rise off the bones while it burns
    if (now < 1.8) {
      const n = Math.floor(now * 30) - Math.floor(was * 30);
      for (let i = 0; i < n; i++) {
        const b = this.rig.bones[(Math.random() * this.rig.bones.length) | 0].getWorldPosition(new THREE.Vector3());
        fx.sparks.emit(b, up, 2, 0.9, 1.4, -2.4, t);
      }
    }
    // it goes: a gust of ash and a column of sparks
    if (was < 1.25 && now >= 1.25) {
      fx.puffs.emit(new THREE.Vector3(c.x, 0.1, c.z), 16, 2.8, 1.6, t);
      fx.sparks.emit(c, up, 70, 3.4, 1.6, -2.8, t);
      fx.bursts.add('fire', new THREE.Vector3(c.x, Math.max(0.5, c.y - 0.2), c.z), 1.5, 0.5, t, 0, 1.4, 0.5, 0.15);
      fx.bursts.add('ring', new THREE.Vector3(c.x, 0.05, c.z), 2.0, 0.7, t, 0, 0.5, 0.42, 0.36);
    }
  }
  /** The middle of the body this frame, world space. */
  protected centre(): THREE.Vector3 { return this.bonePos(this.rig.defs.find(d => d.name === 'chest') ? 'chest' : 'hips'); }
}
