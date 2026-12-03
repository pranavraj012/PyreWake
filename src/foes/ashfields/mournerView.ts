// The Mourner's view: a shamble with weight (the right foot drags, the body lurches and sways over it), a swipe with a long, high wind-up (the whole body
// twisted back, the clawed arm raised over the head and held: the cue) and then a wide raking arc, and a grab: both arms flung wide, a lurch forward, the clutch.
import * as THREE from 'three';
import { Gait } from '../../anim/body.ts';
import { MOURNER_FRAME } from '../../anim/skeletons.ts';
import type { Mourner } from './mourner.ts';
import { FoeView, type Bones, type Clip, type MatFactory } from './foeView.ts';

/** Standing: stooped (the frame's own rest), the arms hanging a little forward, the claws half shut, the knees soft. */
const BASE: Bones = {
  spine1: [4, 0, 0], spine2: [4, 0, 0], neck: [6, 0, 0], head: [4, 0, -6],
  'upperArm.L': [-6, 0, 6], 'upperArm.R': [-6, 0, -6], 'foreArm.L': [-14, 0, 0], 'foreArm.R': [-16, 0, 0], 'hand.L': [-6, 0, 0], 'hand.R': [-8, 0, 0], 'claw.L': [0, 0, -14], 'claw.R': [0, 0, 14],
  'thigh.L': [-6, 0, 2], 'thigh.R': [-4, 0, -2], 'shin.L': [10, 0, 0], 'shin.R': [8, 0, 0], 'foot.L': [-4, 0, 0], 'foot.R': [-4, 0, 0],
};
const K = (t: number, o: Bones): Bones & { t: number } => ({ ...o, t } as Bones & { t: number });
const S = Math.sin, PI2 = Math.PI * 2;

const MOURNER_CLIPS: Record<string, Clip> = {
  // the head bowed under the cloth; it sways, breathes, and now and then the head twitches aside
  idle: { dur: 4, loop: true, fn: t => {
    const b = S(t / 4 * PI2), tw = Math.max(0, S(t * 1.7 + 1) - 0.92) * 12;
    return { ...BASE, at: [0.012 * S(t / 4 * PI2 + 1), 0.006 * b, 0], hips: [0, 0, 2 * S(t / 4 * PI2 + 1)], spine1: [4 + 2 * b, 0, -1.5 * S(t / 4 * PI2 + 1)], spine2: [4 + 1.5 * b, 0, 0], chest: [2 * b, 0, 0],
      neck: [6 - 2 * b, 3 * S(t * 0.6), 0], head: [4, tw * 1.5, -6 + tw],
      'upperArm.L': [-6 - 3 * S(t / 4 * PI2 + 2), 0, 6], 'upperArm.R': [-6 - 3 * S(t / 4 * PI2 + 2.6), 0, -6], 'claw.L': [0, 0, -14 - 8 * Math.max(0, S(t * 2.3))], 'claw.R': [0, 0, 14 + 8 * Math.max(0, S(t * 1.9 + 1))] };
  } },
  // the shamble (1.6 s a cycle, 0.8 m/s): the left foot steps, the right drags behind and is hauled through; the body drops and lurches on the left
  // step, rolls over toward the dragging side, the head bobbing a beat late, the arms swinging dead
  walk: { dur: 1.6, loop: true, fn: t => {
    const p = t / 1.6 * PI2, s = S(p), c = Math.cos(p), drag = Math.max(0, S(p + 0.6));
    const lurch = Math.pow(Math.max(0, S(p - 0.4)), 3);
    return { ...BASE,
      at: [0.075 * s, -0.05 * Math.max(0, -s) - 0.065 * lurch, 0.05 * lurch], hips: [2, 8 * s, -11 * s + 4], spine1: [8 + 13 * lurch, -6 * s, 8 * s], spine2: [6 + 4 * lurch, -4 * s, 5 * s], chest: [2 + 6 * lurch, 0, 2 * s],
      neck: [6 - 16 * lurch + 6 * S(p - 1), -5 * s, -6 * s], head: [4 + 9 * S(p - 1.4), 3 * s, -6 - 5 * s],
      'thigh.L': [-6 - 28 * s, 0, 2], 'shin.L': [10 + 34 * Math.max(0, S(p + 1.2)), 0, 0], 'foot.L': [-4 - 10 * c, 0, 0],
      'thigh.R': [14 - 20 * Math.max(0, S(p + Math.PI)), 0, -4], 'shin.R': [14 + 6 * drag, 0, 0], 'foot.R': [30 - 10 * drag, 0, 0],
      'upperArm.L': [-6 + 14 * s, 0, 8 + 4 * lurch], 'upperArm.R': [-4 - 10 * s, 0, -8 - 4 * lurch], 'foreArm.L': [-14 - 8 * Math.max(0, -s), 0, 0], 'foreArm.R': [-16 - 8 * Math.max(0, s), 0, 0],
      'hand.L': [-6 - 10 * S(p - 1), 0, 0], 'hand.R': [-8 + 10 * S(p - 1), 0, 0] };
  } },
  // the swipe (1.3 s; strike 0.8-1.0): it rears and twists away, the left arm going up over its head, the claw cocked behind; held there, trembling, for
  // half a second (the cue); then it throws its whole weight round and down, the claws raking a wide arc across in front of it, following through low to its right
  swipe: { dur: 1.3, keys: [
    K(0, { ...BASE }),
    K(0.3, { ...BASE, at: [0, 0.04, -0.04], hips: [0, 8, 0], spine1: [-3, 9, -3], spine2: [-3, 9, -4], chest: [-2, 5, -3], neck: [-12, -10, 0], head: [-8, -10, 6],
      'upperArm.L': [186, 0, 26], 'foreArm.L': [-48, 0, 0], 'hand.L': [20, 0, 0], 'claw.L': [0, 0, 26], 'upperArm.R': [14, 0, -26], 'foreArm.R': [-30, 0, 0] }),
    K(0.74, { ...BASE, at: [0, 0.07, -0.06], hips: [0, 10, 0], spine1: [-4, 11, -4], spine2: [-4, 11, -5], chest: [-3, 7, -4], neck: [-16, -12, 0], head: [-10, -12, 6],
      'upperArm.L': [196, 0, 30], 'foreArm.L': [-60, 0, 0], 'hand.L': [26, 0, 0], 'claw.L': [0, 0, 30], 'upperArm.R': [20, 0, -30], 'foreArm.R': [-34, 0, 0] }),
    K(0.84, { ...BASE, at: [0, -0.02, 0.24], hips: [0, -6, 0], spine1: [14, -12, 4], spine2: [12, -12, 6], chest: [6, -6, 4], neck: [4, 8, 0], head: [0, 10, -4],
      'upperArm.L': [268, 0, 6], 'foreArm.L': [-10, 0, 0], 'hand.L': [0, 0, 0], 'claw.L': [0, 0, 10], 'upperArm.R': [30, 0, -30], 'foreArm.R': [-20, 0, 0],
      'thigh.L': [-18, 0, 4], 'shin.L': [18, 0, 0], 'thigh.R': [8, 0, -2] }),
    K(1.0, { ...BASE, at: [0, -0.04, 0.3], hips: [0, -10, 0], spine1: [18, -16, 6], spine2: [14, -16, 8], chest: [8, -8, 6], neck: [8, 12, 0], head: [4, 12, -4],
      'upperArm.L': [310, 0, -46], 'foreArm.L': [-24, 0, 0], 'hand.L': [-10, 0, 0], 'claw.L': [0, 0, -20], 'upperArm.R': [24, 0, -20], 'foreArm.R': [-20, 0, 0],
      'thigh.L': [-20, 0, 4], 'shin.L': [20, 0, 0], 'thigh.R': [9, 0, -2] }),
    K(1.3, { ...BASE, at: [0, 0, 0.05], 'upperArm.L': [354, 0, 6] })] },
  // the grab (1.6 s; strike 0.9-1.05): it straightens and spreads both arms wide (the cue), rises, then lurches forward and closes them on whatever is there
  grab: { dur: 1.6, keys: [
    K(0, { ...BASE }),
    K(0.4, { ...BASE, at: [0, 0.05, -0.05], spine1: [-4, 0, 0], spine2: [-4, 0, 0], chest: [-3, 0, 0], neck: [-14, 0, 0], head: [-8, 0, 0],
      'upperArm.L': [-30, 0, 80], 'upperArm.R': [-30, 0, -80], 'foreArm.L': [-24, 0, 0], 'foreArm.R': [-24, 0, 0], 'hand.L': [10, 0, 0], 'hand.R': [10, 0, 0], 'claw.L': [0, 0, 28], 'claw.R': [0, 0, -28] }),
    K(0.8, { ...BASE, at: [0, 0.08, -0.08], spine1: [-6, 0, 0], spine2: [-6, 0, 0], chest: [-4, 0, 0], neck: [-18, 0, 0], head: [-10, 0, 0],
      'upperArm.L': [-36, 0, 92], 'upperArm.R': [-36, 0, -92], 'foreArm.L': [-30, 0, 0], 'foreArm.R': [-30, 0, 0], 'hand.L': [14, 0, 0], 'hand.R': [14, 0, 0], 'claw.L': [0, 0, 32], 'claw.R': [0, 0, -32] }),
    K(0.95, { ...BASE, at: [0, -0.05, 0.48], spine1: [26, 0, 0], spine2: [20, 0, 0], chest: [10, 0, 0], neck: [10, 0, 0], head: [4, 0, 0],
      'upperArm.L': [-88, 0, 16], 'upperArm.R': [-88, 0, -16], 'foreArm.L': [-44, 0, 0], 'foreArm.R': [-44, 0, 0], 'hand.L': [-10, 0, 0], 'hand.R': [-10, 0, 0], 'claw.L': [0, 0, -24], 'claw.R': [0, 0, 24],
      'thigh.L': [-22, 0, 4], 'shin.L': [22, 0, 0], 'thigh.R': [10, 0, -2] }),
    K(1.1, { ...BASE, at: [0, -0.06, 0.5], spine1: [28, 0, 0], spine2: [22, 0, 0], chest: [10, 0, 0], neck: [12, 0, 0],
      'upperArm.L': [-84, 0, 4], 'upperArm.R': [-84, 0, -4], 'foreArm.L': [-58, 0, 0], 'foreArm.R': [-58, 0, 0], 'hand.L': [-10, 0, 0], 'hand.R': [-10, 0, 0], 'claw.L': [0, 0, -30], 'claw.R': [0, 0, 30],
      'thigh.L': [-22, 0, 4], 'shin.L': [22, 0, 0], 'thigh.R': [10, 0, -2] }),
    K(1.6, { ...BASE, at: [0, 0, 0.08] })] },
  // struck: thrown back, the arms flying up, the head snapping back, then sagging forward again
  reel: { dur: 0.6, keys: [
    K(0, { ...BASE, at: [0, 0.02, -0.12], spine1: [-18, 0, 4], spine2: [-14, 0, 0], neck: [-26, 0, 0], head: [-10, 0, 0], 'upperArm.L': [-40, 0, 40], 'upperArm.R': [-30, 0, -46], 'foreArm.L': [-40, 0, 0], 'foreArm.R': [-44, 0, 0], 'claw.L': [0, 0, 26], 'claw.R': [0, 0, -26] }),
    K(0.6, { ...BASE })] },
  // death: the knees go, it folds over its own lap and down, the arms dead, into the ash
  dead: { dur: 1.8, keys: [
    K(0, { ...BASE, at: [0, 0.02, -0.05], spine1: [-14, 0, 0], neck: [-24, 0, 0], 'upperArm.L': [-30, 0, 30], 'upperArm.R': [-24, 0, -30] }),
    K(0.5, { ...BASE, at: [0, -0.35, 0.05], hips: [10, 0, 6], spine1: [30, 0, 0], spine2: [24, 0, 0], neck: [30, 0, 0], 'thigh.L': [-70, 0, 10], 'thigh.R': [-64, 0, -10], 'shin.L': [110, 0, 0], 'shin.R': [104, 0, 0], 'foot.L': [30, 0, 0], 'foot.R': [30, 0, 0], 'upperArm.L': [-4, 0, 16], 'upperArm.R': [0, 0, -14] }),
    K(1.1, { ...BASE, at: [0, -0.6, 0.12], hips: [26, 0, 10], spine1: [40, 0, 0], spine2: [34, 0, 0], neck: [36, 0, 0], 'thigh.L': [-96, 0, 14], 'thigh.R': [-90, 0, -14], 'shin.L': [140, 0, 0], 'shin.R': [136, 0, 0], 'foot.L': [40, 0, 0], 'foot.R': [40, 0, 0], 'upperArm.L': [10, 0, 30], 'upperArm.R': [14, 0, -28], 'foreArm.L': [-6, 0, 0], 'foreArm.R': [-4, 0, 0] })] },
};

export class MournerView extends FoeView {
  protected clips = MOURNER_CLIPS;
  readonly m: Mourner;
  protected override limbs = {
    L: { root: 'thigh.L', mid: 'shin.L', end: 'foot.L', pole: [0.18, 0, 1] as [number, number, number] },
    R: { root: 'thigh.R', mid: 'shin.R', end: 'foot.R', pole: [-0.18, 0, 1] as [number, number, number] },
  };
  private readonly gait = new Gait([0, 0.47]);
  private readonly rest = [new THREE.Vector3(), new THREE.Vector3()];
  private readonly prev: THREE.Vector3;
  private readonly vel = new THREE.Vector3();
  private readonly sole = new THREE.Quaternion();
  private readonly footAxis = new THREE.Vector3(1, 0, 0);
  private walking = false;

  constructor(scene: THREE.Scene, geo: THREE.BufferGeometry, lo: THREE.BufferGeometry, mat: MatFactory, m: Mourner) {
    super(scene, MOURNER_FRAME, geo, mat, lo, m);
    this.m = m;
    this.prev = new THREE.Vector3(m.x, 0, m.z);
    this.fade = 0.22;
  }

  protected choose(dt: number): [string, number] {
    const m = this.m;
    this.vel.set(m.x - this.prev.x, 0, m.z - this.prev.z);
    const travel = this.vel.length();
    this.prev.set(m.x, 0, m.z);
    const wasWalking = this.walking;
    this.walking = m.mode === 'approach' && m.stunT <= 0;
    if (m.stunT > 0 || m.mode === 'reel') return ['reel', Math.max(0, 0.6 - m.stunT)];
    if (m.mode === 'swipe' || m.mode === 'grab') return [m.mode, m.mt];
    if (this.walking) {
      const sin = S(m.yaw), cos = Math.cos(m.yaw);
      for (let i = 0; i < 2; i++) {
        const x = i === 0 ? 0.14 : -0.14;
        this.rest[i].set(m.x + x * cos - 0.08 * sin, 0.09, m.z - x * sin - 0.08 * cos);
      }
      const relocated = travel > Math.max(0.2, dt * m.spec.speed * 3);
      if (!wasWalking || relocated) {
        this.gait.phase = 0.14;
        this.gait.stance.fill(true);
        this.gait.reset(this.rest);
      }
      // Advance by distance so the same shamble plays at both a 30 Hz and a 144 Hz render rate.
      if (travel > 0.0001 && !relocated) this.gait.update(travel / m.spec.speed, this.vel.setLength(m.spec.speed), 1.12, 0.62, 0.12, this.rest);
      return ['walk', this.gait.phase * MOURNER_CLIPS.walk.dur];
    }
    return ['idle', this.clock];
  }

  protected override adjust(p: Bones, clip: string): Bones {
    if (this.force || clip !== 'walk') return p;
    const { x, z, yaw } = this.m, sin = S(yaw), cos = Math.cos(yaw);
    const ankle = (i: number): [number, number, number] => {
      const w = this.gait.pos[i], dx = w.x - x, dz = w.z - z;
      return [dx * cos - dz * sin, 0.09 + (w.y - 0.09) * (i === 0 ? 1 : 0.51), dx * sin + dz * cos];
    };
    const at = p.at;
    p.at = [at[0] * 0.62, at[1] - 0.07, at[2] * 0.7];
    p['ik:L'] = ankle(0);
    p['ik:R'] = ankle(1);
    return p;
  }

  protected override applyPose(p: Bones) {
    super.applyPose(p);
    if (!p['ik:L']) return;
    for (const [i, side] of ['L', 'R'].entries()) {
      const pitch = this.gait.stance[i] ? 0 : 8 * this.gait.swing[i] * (i === 0 ? 1 : 0.55);
      this.sole.setFromAxisAngle(this.footAxis, pitch * Math.PI / 180);
      this.rig.setRot(this.rig.i('foot.' + side), this.sole);
    }
    this.rig.fk();
  }
}

export { MOURNER_CLIPS };
