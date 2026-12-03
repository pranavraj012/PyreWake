// The people's bodies in the world (module F art): Ammaji and Lohar on their own frames (src/anim/peopleFrames.ts), posed by small idle clips:
// breath, the weight shifting, a look about, and each one's own gesture (Ammaji tells her beads; Lohar turns the hammer in his fist and rolls his
// shoulders). Rendering only, on the foes' shared body (src/foes/ashfields/foeView.ts): rig, skinned mesh, clips, cross-fades.
import type * as THREE from 'three';
import { AMMAJI_FRAME, LOHAR_FRAME } from '../anim/peopleFrames.ts';
import { FoeView, type Bones, type Clip, type MatFactory } from '../foes/ashfields/foeView.ts';

const S = Math.sin, PI2 = Math.PI * 2;
/** Breath and drift: a slow sine of period p seconds, phase o. */
const w = (t: number, p: number, o = 0) => S(t / p * PI2 + o);

const AMMAJI_CLIPS: Record<string, Clip> = {
  // she sits bowed over the beads, her lips moving; every second or so a bead passes under her right thumb; now and then she lifts her head and looks
  idle: { dur: 24, loop: true, fn: t => {
    const b = w(t, 4.2), bead = Math.pow(Math.max(0, S(t * 5.2)), 4), look = Math.max(0, S(t / 24 * PI2 * 2 - 1.2)) ** 3;
    return {
      at: [0, 0.002 * b, 0], spine1: [1.5 * b, 0, 0], spine2: [1 + 1.5 * b, 0, 0.6 * w(t, 9)], chest: [1.2 * b, 0, 0],
      neck: [4 - 14 * look + 2 * w(t, 7), 10 * look * S(t * 0.3), 0], head: [3 - 10 * look + 1.5 * w(t, 2.7), 6 * look, 2 * w(t, 11)],
      'upperArm.L': [0.8 * b, 0, 0], 'upperArm.R': [0.8 * b, 0, 0],
      'fing.R': [-22 * bead, 0, 0], 'hand.R': [-4 * bead, 3 * bead, 0], 'fing.L': [-6 + 3 * w(t, 3.1), 0, 0],
    } as Bones;
  } },
};

const LOHAR_CLIPS: Record<string, Clip> = {
  // he stands square, breathing deep; the weight goes from foot to foot; he turns the hammer in his fist, rolls his shoulders, looks about
  idle: { dur: 20, loop: true, fn: t => {
    const b = w(t, 4.6), sh = w(t, 9), roll = Math.pow(Math.max(0, S(t / 20 * PI2 * 2)), 6), turn = w(t, 13);
    return {
      at: [0.018 * sh, 0.004 * b, 0], hips: [0, 2 * turn, -2.2 * sh], spine1: [1.2 * b, -1 * turn, 1.2 * sh], spine2: [1.6 * b, 0, 0.8 * sh], chest: [2 * b - 3 * roll, 0, 0],
      neck: [2 * w(t, 7), 10 * w(t, 10, 1), -1 * sh], head: [2 * w(t, 5), 6 * w(t, 10, 1.4), 0],
      'clav.L': [0, 0, 4 * roll + 1.2 * b], 'clav.R': [0, 0, -4 * roll - 1.2 * b],
      'upperArm.L': [-3 + 2 * sh, 0, 6 + 1.5 * b], 'upperArm.R': [-4 - 3 * w(t, 6), 0, -6 - 1.5 * b],
      'foreArm.L': [-12 + 3 * w(t, 8), 0, 0], 'foreArm.R': [-10 - 6 * w(t, 6, 0.5), 0, 0],
      'hand.L': [-6, 0, 8 * Math.max(0, w(t, 5))], 'hand.R': [8 * w(t, 6, 1), 12 * w(t, 3.3), 0],
      'thigh.L': [-2, 0, 2 + 1.5 * sh], 'thigh.R': [-2, 0, -2 + 1.5 * sh], 'shin.L': [3 + 2 * Math.max(0, -sh), 0, 0], 'shin.R': [3 + 2 * Math.max(0, sh), 0, 0],
    } as Bones;
  } },
  // in the pit: up to his chest in the earth, his arms on the lip, he shifts and looks up
  pit: { dur: 16, loop: true, fn: t => {
    const b = w(t, 4), look = w(t, 16);
    return {
      spine1: [-4 + 1.5 * b, 0, 0], chest: [2 * b, 0, 0], neck: [-8 + 3 * look, 18 * look, 0], head: [-6, 8 * look, 0],
      'upperArm.L': [-48, 0, 8], 'upperArm.R': [-52, 0, -10 + 3 * w(t, 6)], 'foreArm.L': [-62, 0, -10], 'foreArm.R': [-58 - 4 * w(t, 6), 0, 10],
      'hand.L': [20, 0, 0], 'hand.R': [20, 0, 0],
    } as Bones;
  } },
};

/** A person standing (or sitting) in a reach: where, which way they face, and (for Lohar in his pit) how deep. */
export class PersonView extends FoeView {
  protected clips: Record<string, Clip>;
  private clip: string;
  private y: number;
  constructor(scene: THREE.Scene, who: 'ammaji' | 'lohar', geo: THREE.BufferGeometry, lo: THREE.BufferGeometry, mat: MatFactory, x: number, z: number, yaw: number, o: { y?: number; clip?: string } = {}) {
    super(scene, who === 'ammaji' ? AMMAJI_FRAME : LOHAR_FRAME, geo, mat, lo, { x, z, yaw, dead: false });
    this.clips = who === 'ammaji' ? AMMAJI_CLIPS : LOHAR_CLIPS;
    this.clip = o.clip ?? 'idle';
    this.y = o.y ?? 0;
    this.clock = (x * 7.3 + z * 3.1) % 20;
  }
  protected choose(): [string, number] { return [this.clip, this.clock]; }
  protected height() { return this.y; }
}
