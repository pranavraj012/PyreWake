// The Hanging One's view: it hangs by the knot from a banyan root, limp, turning slowly on the rope. When the hero comes under it, it wakes (kicks, claws
// at the noose: the cue), the rope snaps, it drops and lands in a spider's crouch, ash thrown up round it; then it fights low on bent legs, long arms hanging
// to the ground: a clutch with both hands, a rake overhead. The rope's upper half stays on the root, swinging.
import * as THREE from 'three';
import { HANGED_FRAME } from '../../anim/skeletons.ts';
import type { Fx } from '../../render/impact.ts';
import { DROP_CUE, LAND_LEAD, type HangingOne } from './hanging.ts';
import { FoeView, addPose, sst, tagMat, type Bones, type Clip, type Limb, type MatFactory, type V3 } from './foeView.ts';

/** The knot under its left ear (rest space; matches the model). */
const KNOT = new THREE.Vector3(0.06, 1.79, -0.045);
/** The root it hangs from, and the rope's length from the root to the knot. */
const ROOT_Y = 4.05, ROPE = 1.0;
const S = Math.sin;
const K = (t: number, o: Bones): Bones & { t: number } => ({ ...o, t } as Bones & { t: number });

/** Hung by the neck: the head fallen away from the knot, the arms dead, the legs long, the toes pointing at the ground. */
const HANG: Bones = {
  spine1: [4, 0, -3], spine2: [2, 0, -2], chest: [-4, 0, 0], neck: [10, 0, 26], head: [16, 0, 14],
  'upperArm.L': [4, 0, -6], 'upperArm.R': [4, 0, 6], 'foreArm.L': [-6, 0, 0], 'foreArm.R': [-4, 0, 0], 'hand.L': [6, 0, 0], 'hand.R': [4, 0, 0], 'claw.L': [0, 0, -22], 'claw.R': [0, 0, 22],
  'thigh.L': [-4, 0, 1], 'thigh.R': [3, 0, -1], 'shin.L': [8, 0, 0], 'shin.R': [5, 0, 0], 'foot.L': [46, 0, 0], 'foot.R': [40, 0, 0], 'toe.L': [10, 0, 0], 'toe.R': [8, 0, 0],
};
/** Its fighting stance: low on bent, splayed legs, bent over, the long arms hanging in front almost to the ground, the head cocked on the broken neck. */
const STANCE: Bones = {
  at: [0, -0.24, 0], hips: [8, 0, 0], spine1: [16, 0, 0], spine2: [12, 0, 0], chest: [8, 0, 0], neck: [6, 0, 18], head: [-18, 0, 10],
  'upperArm.L': [-24, 0, 12], 'upperArm.R': [-22, 0, -12], 'foreArm.L': [-14, 0, 0], 'foreArm.R': [-18, 0, 0], 'hand.L': [-8, 0, 0], 'hand.R': [-6, 0, 0], 'claw.L': [0, 0, -18], 'claw.R': [0, 0, 18],
  'ik:lL': [0.17, 0.02, 0.12], 'ik:lR': [-0.17, 0.02, 0.04],
};
/** The stance without its planted feet (for a key that blends from free legs). */
const STANCE_FK: Bones = Object.fromEntries(Object.entries(STANCE).filter(([k]) => !k.startsWith('ik:')));
const HANGING_CLIPS: Record<string, Clip> = {
  // hung: the limbs swinging a beat behind the slow turn, a toe twitching
  hang: { dur: 6, loop: true, fn: t => addPose(HANG, { 'upperArm.L': [3 * S(t * 1.1), 0, 2 * S(t * 0.9)], 'upperArm.R': [3 * S(t * 1.1 + 0.6), 0, 2 * S(t * 0.9 + 0.4)], 'thigh.L': [2 * S(t * 1.3), 0, 0], 'thigh.R': [2 * S(t * 1.3 + 0.5), 0, 0], 'foot.L': [4 * Math.max(0, S(t * 2.1) - 0.8) * 5, 0, 0] }) },
  // the cue: it wakes on the rope, the head jerking up, the legs kicking, the hands going up to claw at the noose
  cue: { dur: DROP_CUE, fn: t => {
    const k = sst(0, 0.25, t), j = S(t * 41) * (1 - sst(0.4, 0.6, t)), kick = S(t * 23);
    return addPose(HANG, {
      neck: [-14 * k, 0, -12 * k], head: [-20 * k + 6 * j, 8 * j, -8 * k], spine1: [-6 * k, 0, 4 * j], chest: [-4 * k, 0, 0],
      'upperArm.L': [-120 * k, 0, 28 * k], 'upperArm.R': [-118 * k, 0, -26 * k], 'foreArm.L': [-110 * k, 0, 0], 'foreArm.R': [-114 * k, 0, 0], 'claw.L': [0, 0, 36 * k * (0.5 + 0.5 * j)], 'claw.R': [0, 0, -36 * k],
      'thigh.L': [-30 * k * kick, 0, 0], 'thigh.R': [30 * k * kick, 0, 0], 'shin.L': [40 * k * Math.max(0, kick), 0, 0], 'shin.R': [40 * k * Math.max(0, -kick), 0, 0], 'foot.L': [-20 * k, 0, 0], 'foot.R': [-20 * k, 0, 0],
    });
  } },
  // the drop (the rope snaps at 0): the limbs fly up as it falls, the legs fold under it, it lands at 0.53 in a deep crouch on all fours, ash round it, and rises
  land: { dur: 0.8, keys: [
    K(0, { ...HANG, neck: [-4, 0, 14], head: [-10, 0, 6], 'upperArm.L': [-110, 0, 30], 'upperArm.R': [-108, 0, -28], 'foreArm.L': [-100, 0, 0], 'foreArm.R': [-100, 0, 0] }),
    K(0.2, { ...HANG, at: [0, 0.03, 0], neck: [-6, 0, 10], head: [-12, 0, 4], 'upperArm.L': [-140, 0, 40], 'upperArm.R': [-136, 0, -40], 'foreArm.L': [-40, 0, 0], 'foreArm.R': [-44, 0, 0], 'claw.L': [0, 0, 30], 'claw.R': [0, 0, -30],
      'thigh.L': [-30, 0, 10], 'thigh.R': [-24, 0, -10], 'shin.L': [40, 0, 0], 'shin.R': [36, 0, 0], 'foot.L': [10, 0, 0], 'foot.R': [10, 0, 0] }),
    K(0.45, { at: [0, -0.1, 0], spine1: [10, 0, 0], spine2: [8, 0, 0], neck: [-10, 0, 10], head: [-14, 0, 6], 'upperArm.L': [-110, 0, 46], 'upperArm.R': [-106, 0, -46], 'foreArm.L': [-30, 0, 0], 'foreArm.R': [-30, 0, 0], 'claw.L': [0, 0, 30], 'claw.R': [0, 0, -30],
      'thigh.L': [-70, 0, 24], 'thigh.R': [-66, 0, -24], 'shin.L': [90, 0, 0], 'shin.R': [86, 0, 0], 'foot.L': [-10, 0, 0], 'foot.R': [-10, 0, 0] }),
    K(0.56, { at: [0, -0.62, 0.06], hips: [24, 0, 0], spine1: [30, 0, 0], spine2: [20, 0, 0], chest: [8, 0, 0], neck: [-22, 0, 12], head: [-16, 0, 8], 'upperArm.L': [-46, 0, 26], 'upperArm.R': [-44, 0, -26], 'foreArm.L': [-6, 0, 0], 'foreArm.R': [-6, 0, 0], 'hand.L': [-30, 0, 0], 'hand.R': [-30, 0, 0], 'claw.L': [0, 0, 26], 'claw.R': [0, 0, -26],
      'thigh.L': [-112, 0, 34], 'thigh.R': [-110, 0, -34], 'shin.L': [140, 0, 0], 'shin.R': [138, 0, 0], 'foot.L': [-26, 0, 0], 'foot.R': [-26, 0, 0] }),
    K(0.66, { at: [0, -0.58, 0.06], hips: [24, 0, 0], spine1: [28, 0, 0], spine2: [18, 0, 0], chest: [8, 0, 0], neck: [-24, 0, 14], head: [-14, 0, 10], 'upperArm.L': [-44, 0, 26], 'upperArm.R': [-42, 0, -26], 'foreArm.L': [-8, 0, 0], 'foreArm.R': [-8, 0, 0], 'hand.L': [-30, 0, 0], 'hand.R': [-30, 0, 0], 'claw.L': [0, 0, 22], 'claw.R': [0, 0, -22],
      'thigh.L': [-108, 0, 32], 'thigh.R': [-106, 0, -32], 'shin.L': [134, 0, 0], 'shin.R': [132, 0, 0], 'foot.L': [-24, 0, 0], 'foot.R': [-24, 0, 0] }),
    K(0.8, { ...STANCE_FK, at: [0, -0.4, 0.03], 'thigh.L': [-70, 0, 20], 'thigh.R': [-68, 0, -20], 'shin.L': [100, 0, 0], 'shin.R': [98, 0, 0], 'foot.L': [-26, 0, 0], 'foot.R': [-26, 0, 0] })] },
  // on its feet: swaying low, the head twitching on the broken neck, the claws opening and shutting
  idle: { dur: 2.4, loop: true, fn: t => addPose(STANCE, {
    at: [0.03 * S(t * 2.6), 0.02 * S(t * 5.2), 0], spine1: [3 * S(t * 2.6), 4 * S(t * 1.3), 0], neck: [0, 6 * S(t * 1.7), 0], head: [0, 0, 8 * Math.max(0, S(t * 3.1) - 0.7) * 3],
    'upperArm.L': [6 * S(t * 2.6 + 1), 0, 0], 'upperArm.R': [6 * S(t * 2.6 + 2), 0, 0], 'claw.L': [0, 0, 10 * S(t * 4.1)], 'claw.R': [0, 0, -10 * S(t * 3.7)] }) },
  // the clutch (white; strike 0.8-0.95): it gathers low, both arms drawn back, then springs and drives both long hands forward together, shutting them
  clutch: { dur: 1.2, keys: [
    K(0, { ...STANCE }),
    K(0.3, { ...STANCE, at: [0, -0.34, -0.08], spine1: [26, 0, 0], neck: [-10, 0, 14], 'upperArm.L': [40, 0, 30], 'upperArm.R': [40, 0, -30], 'foreArm.L': [-50, 0, 0], 'foreArm.R': [-50, 0, 0], 'claw.L': [0, 0, 34], 'claw.R': [0, 0, -34] }),
    K(0.7, { ...STANCE, at: [0, -0.38, -0.1], spine1: [30, 0, 0], neck: [-14, 0, 14], 'upperArm.L': [48, 0, 34], 'upperArm.R': [48, 0, -34], 'foreArm.L': [-56, 0, 0], 'foreArm.R': [-56, 0, 0], 'claw.L': [0, 0, 38], 'claw.R': [0, 0, -38] }),
    K(0.82, { ...STANCE, at: [0, -0.14, 0.42], spine1: [24, 0, 0], spine2: [14, 0, 0], neck: [-4, 0, 10], head: [-10, 0, 6], 'upperArm.L': [-92, 0, 8], 'upperArm.R': [-92, 0, -8], 'foreArm.L': [-6, 0, 0], 'foreArm.R': [-6, 0, 0], 'claw.L': [0, 0, 20], 'claw.R': [0, 0, -20], 'ik:lL': [0.17, 0.02, 0.42], 'ik:lR': [-0.17, 0.02, -0.2] }),
    K(0.95, { ...STANCE, at: [0, -0.16, 0.46], spine1: [26, 0, 0], spine2: [14, 0, 0], neck: [-2, 0, 10], 'upperArm.L': [-84, 0, -6], 'upperArm.R': [-84, 0, 6], 'foreArm.L': [-30, 0, 0], 'foreArm.R': [-30, 0, 0], 'claw.L': [0, 0, -34], 'claw.R': [0, 0, 34], 'ik:lL': [0.17, 0.02, 0.42], 'ik:lR': [-0.17, 0.02, -0.2] }),
    K(1.2, { ...STANCE, at: [0, -0.24, 0.1] })] },
  // the rake (red; strike 0.8-0.95): it rears up and twists, the left arm going high and back, the claws open; then a hard diagonal rake down across
  rake: { dur: 1.2, keys: [
    K(0, { ...STANCE }),
    K(0.3, { ...STANCE, at: [0, -0.1, -0.05], hips: [0, 14, 0], spine1: [-4, 14, -6], spine2: [-4, 12, -6], neck: [-14, -8, 10], 'upperArm.L': [190, 0, 34], 'foreArm.L': [-40, 0, 0], 'claw.L': [0, 0, 36], 'upperArm.R': [-10, 0, -30] }),
    K(0.72, { ...STANCE, at: [0, -0.06, -0.07], hips: [0, 16, 0], spine1: [-6, 16, -8], spine2: [-6, 14, -8], neck: [-16, -10, 10], 'upperArm.L': [200, 0, 36], 'foreArm.L': [-48, 0, 0], 'claw.L': [0, 0, 40], 'upperArm.R': [-12, 0, -32] }),
    K(0.84, { ...STANCE, at: [0, -0.3, 0.36], hips: [0, -10, 0], spine1: [28, -14, 6], spine2: [18, -12, 6], neck: [-6, 8, 10], 'upperArm.L': [272, 0, -10], 'foreArm.L': [-8, 0, 0], 'claw.L': [0, 0, 10], 'upperArm.R': [20, 0, -20], 'ik:lL': [0.17, 0.02, 0.4], 'ik:lR': [-0.17, 0.02, -0.12] }),
    K(0.96, { ...STANCE, at: [0, -0.34, 0.42], hips: [0, -16, 0], spine1: [34, -18, 8], spine2: [22, -14, 8], neck: [-2, 10, 10], 'upperArm.L': [316, 0, -40], 'foreArm.L': [-20, 0, 0], 'claw.L': [0, 0, -24], 'upperArm.R': [24, 0, -16], 'ik:lL': [0.17, 0.02, 0.4], 'ik:lR': [-0.17, 0.02, -0.12] }),
    K(1.2, { ...STANCE, at: [0, -0.24, 0.1], 'upperArm.L': [336, 0, 12] })] },
  // struck: knocked upright and back, the arms thrown out, the head flopping
  reel: { dur: 0.6, keys: [
    K(0, { ...STANCE, at: [0, -0.1, -0.12], spine1: [-14, 0, 6], spine2: [-8, 0, 0], neck: [-20, 0, 30], head: [-10, 0, 20], 'upperArm.L': [-30, 0, 50], 'upperArm.R': [-26, 0, -54], 'foreArm.L': [-30, 0, 0], 'foreArm.R': [-34, 0, 0] }),
    K(0.6, { ...STANCE })] },
  // death: the legs fold, it pitches forward onto its hands and down, the head last
  dead: { dur: 1.8, keys: [
    K(0, { ...STANCE, at: [0, -0.12, -0.05], spine1: [-10, 0, 0], neck: [-20, 0, 28], 'upperArm.L': [-30, 0, 40], 'upperArm.R': [-24, 0, -40] }),
    K(0.5, { at: [0, -0.62, 0.08], hips: [30, 0, 8], spine1: [34, 0, 0], spine2: [22, 0, 0], neck: [10, 0, 30], head: [10, 0, 20], 'thigh.L': [-110, 0, 20], 'thigh.R': [-104, 0, -20], 'shin.L': [150, 0, 0], 'shin.R': [146, 0, 0], 'foot.L': [-30, 0, 0], 'foot.R': [-30, 0, 0], 'upperArm.L': [-40, 0, 30], 'upperArm.R': [-36, 0, -30], 'foreArm.L': [-10, 0, 0], 'foreArm.R': [-10, 0, 0] }),
    K(1.1, { at: [0, -0.86, 0.3], hips: [70, 0, 12], spine1: [30, 0, 0], spine2: [16, 0, 0], neck: [20, 0, 34], head: [20, 0, 24], 'thigh.L': [-130, 0, 20], 'thigh.R': [-124, 0, -20], 'shin.L': [150, 0, 0], 'shin.R': [148, 0, 0], 'foot.L': [10, 0, 0], 'foot.R': [10, 0, 0], 'upperArm.L': [-120, 0, 40], 'upperArm.R': [-116, 0, -40], 'foreArm.L': [-10, 0, 0], 'foreArm.R': [-14, 0, 0] })] },
};

/** A tube along points for runtime props (the rope, the root): radius r(t), n sides, one material id. */
function tubeGeo(pts: THREE.Vector3[], r: (t: number) => number, sides: number, mat: number, twist = 0): THREE.BufferGeometry {
  const pos: number[] = [], nrm: number[] = [], idx: number[] = [], n = pts.length - 1, a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
  d.subVectors(pts[1], pts[0]).normalize(); a.set(0, 1, 0).cross(d); if (a.lengthSq() < 1e-4) a.set(1, 0, 0).cross(d); a.normalize();
  for (let j = 0; j <= n; j++) {
    d.subVectors(pts[Math.min(j + 1, n)], pts[Math.max(j - 1, 0)]).normalize(); a.addScaledVector(d, -a.dot(d)).normalize(); b.crossVectors(d, a);
    for (let s = 0; s < sides; s++) {
      const an = s / sides * Math.PI * 2 + j * twist, c = Math.cos(an), si = Math.sin(an), rr = r(j / n);
      const nx = a.x * c + b.x * si, ny = a.y * c + b.y * si, nz = a.z * c + b.z * si;
      pos.push(pts[j].x + nx * rr, pts[j].y + ny * rr, pts[j].z + nz * rr); nrm.push(nx, ny, nz);
    }
    if (j < n) for (let s = 0; s < sides; s++) { const p = j * sides + s, q = j * sides + (s + 1) % sides; idx.push(p + sides, p, q, q + sides, p + sides, q); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setIndex(idx);
  return tagMat(g, mat, 230, 120);
}
/** Three twisted strands of rope along +Y from 0 to len (scaled by the view to the real length). */
function ropeGeo(len: number, frayed: boolean): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k++) {
    const pts: THREE.Vector3[] = [], n = Math.round(len * 60);
    for (let i = 0; i <= n; i++) { const y = i / n * len, a = y * 34 + k * 2.094, open = frayed ? Math.pow(Math.max(0, 1 - y / 0.08), 2) * 0.02 : 0; pts.push(new THREE.Vector3(Math.cos(a) * (0.0065 + open), y, Math.sin(a) * (0.0065 + open))); }
    gs.push(tubeGeo(pts, () => 0.0072, 5, 11));
  }
  return mergeGeos(gs);
}
function mergeGeos(gs: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [], nrm: number[] = [], info: number[] = [], idx: number[] = [];
  for (const g of gs) {
    const b = pos.length / 3, p = g.attributes.position.array, n = g.attributes.normal.array, f = g.attributes.aInfo.array, ix = g.index!.array;
    for (let i = 0; i < p.length; i++) { pos.push(p[i]); nrm.push(n[i]); }
    for (let i = 0; i < f.length; i++) info.push(f[i]);
    for (let i = 0; i < ix.length; i++) idx.push(ix[i] + b);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('aInfo', new THREE.BufferAttribute(new Uint8Array(info), 4, true)); g.setIndex(idx);
  return g;
}
/** The banyan root it hangs from: a thick bleached root arching across overhead, two thin roots hanging from it, and the rope's turns round it. */
function rootGeo(): THREE.BufferGeometry {
  const main: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) { const s = i / 24, x = -2.4 + s * 4.6; main.push(new THREE.Vector3(x, ROOT_Y + 0.1 + 0.9 * Math.pow(Math.abs(x + 0.3) / 2.4, 1.6) + 0.04 * Math.sin(s * 17), -0.05 + 0.25 * Math.sin(s * 3.1))); }
  const gs = [tubeGeo(main, t => 0.11 - 0.05 * t + 0.015 * Math.sin(t * 40), 9, 49)];
  for (const [x0, len] of [[-0.9, 2.1], [0.75, 1.5], [1.25, 2.6]]) {
    const pts: THREE.Vector3[] = [], y0 = ROOT_Y + 0.1 + 0.9 * Math.pow(Math.abs(x0 + 0.3) / 2.4, 1.6);
    for (let i = 0; i <= 14; i++) { const s = i / 14; pts.push(new THREE.Vector3(x0 + 0.04 * Math.sin(s * 5 + x0), y0 - s * len, 0.03 * Math.cos(s * 7) - 0.05)); }
    gs.push(tubeGeo(pts, t => 0.03 * (1 - t) + 0.006, 6, 49));
  }
  // the rope's turns round the root above the anchor
  const coil: THREE.Vector3[] = [];
  for (let i = 0; i <= 50; i++) { const s = i / 50, a = s * Math.PI * 2 * 3.2; coil.push(new THREE.Vector3(-0.06 + s * 0.12, ROOT_Y + 0.1 + Math.cos(a) * 0.12, Math.sin(a) * 0.12 - 0.02)); }
  gs.push(tubeGeo(coil, () => 0.013, 5, 11));
  return mergeGeos(gs);
}

export class HangingView extends FoeView {
  protected clips = HANGING_CLIPS;
  protected limbs: Record<string, Limb> = {
    lL: { root: 'thigh.L', mid: 'shin.L', end: 'foot.L', last: 'toe.L', tip: 'toe.L', back: [0, 0.06, -0.13], pole: [0, 0, 1] },
    lR: { root: 'thigh.R', mid: 'shin.R', end: 'foot.R', last: 'toe.R', tip: 'toe.R', back: [0, 0.06, -0.13], pole: [0, 0, 1] },
  };
  readonly hg: HangingOne;
  /** The rope from the root to the knot, the half left on the root after it snaps, the root, and the shadow on the ground. */
  private readonly rope: THREE.Mesh;
  private readonly stub: THREE.Mesh;
  private readonly root: THREE.Mesh;
  private readonly shade: THREE.Mesh<THREE.CircleGeometry, THREE.ShaderMaterial>;
  private landed = false;
  private snapT = -1;
  private turn = 0;
  private fallYaw = 0;
  constructor(scene: THREE.Scene, geo: THREE.BufferGeometry, lo: THREE.BufferGeometry, mat: MatFactory, ropeMat: THREE.Material, hg: HangingOne) {
    super(scene, HANGED_FRAME, geo, mat, lo, hg);
    this.hg = hg;
    this.rope = new THREE.Mesh(ropeGeo(1, false), ropeMat);
    this.stub = new THREE.Mesh(ropeGeo(0.55, true), ropeMat);
    this.root = new THREE.Mesh(rootGeo(), ropeMat);
    for (const m of [this.rope, this.stub, this.root]) { m.castShadow = true; m.frustumCulled = false; scene.add(m); }
    this.shade = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uK: { value: 0 } },
      vertexShader: 'varying vec2 u; void main(){ u = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 u; uniform float uK; void main(){ float d = length(u); float a = smoothstep(1., .25, d) * uK * .72; gl_FragColor = vec4(0., 0., 0., a); }' }));
    this.shade.rotation.x = -Math.PI / 2; this.shade.renderOrder = 2; scene.add(this.shade);
  }
  dispose() {
    for (const part of [this.rope, this.stub, this.root, this.shade]) {
      part.removeFromParent();
      part.geometry.dispose();
    }
    this.shade.material.dispose();
  }
  show(v: boolean) { super.show(v); this.rope.visible = this.stub.visible = this.root.visible = this.shade.visible = v; }
  /** Hung (or waking) on the rope, by the sim or by a forced clip. */
  private hung(): boolean { return this.force ? this.force.clip === 'hang' || this.force.clip === 'cue' : !this.hg.dropped && !this.hg.dead; }
  /** Seconds into the drop (-1 when not falling). */
  private fallT(): number { return this.force ? (this.force.clip === 'land' ? this.force.t : -1) : this.hg.phase === 'fall' ? this.hg.mt : -1; }
  protected choose(_dt: number): [string, number] {
    const g = this.hg;
    if (g.dead) return ['dead', this.deadT];
    if (g.phase === 'hang') return ['hang', this.clock];
    if (g.phase === 'cue') return ['cue', g.cueT];
    if (g.phase === 'fall') return ['land', g.mt];
    if (g.stunT > 0 || g.mode === 'reel') return ['reel', Math.max(0, 0.6 - g.stunT)];
    if (g.mode === 'clutch' || g.mode === 'rake') return [g.mode, g.mt];
    return ['idle', this.clock];
  }
  /** Hung: the knot hangs a rope's length under the root and the body turns on it; falling: from where it hung to the ground, turning to face the hero. */
  protected place(dt: number) {
    const x = this.hg.x, z = this.hg.z, ft = this.fallT();
    if (this.hung()) {
      const cue = this.force?.clip === 'cue' || this.hg.phase === 'cue';
      this.turn += dt * (cue ? 2.4 : 0.35) * (0.6 + 0.4 * S(this.clock * 0.3));
      const yaw = this.hg.yaw + 0.9 * S(this.turn * 0.7) + (cue ? 0.2 * S(this.clock * 13) : 0), tilt = 0.035 * S(this.clock * 1.1), roll = 0.03 * S(this.clock * 0.8 + 1);
      const rig = this.rig, n = rig.i('neck'), kn = KNOT.clone().sub(rig.rest[n]).applyQuaternion(rig.rot[n]).add(rig.pos[n]);
      this.group.rotation.set(tilt, yaw, roll, 'YXZ'); this.group.updateMatrix();
      const at = new THREE.Vector3(x, ROOT_Y - ROPE, z), off = kn.clone().applyQuaternion(this.group.quaternion);
      this.group.position.copy(at).sub(off);
      this.fallYaw = yaw;
    } else if (ft >= 0) {
      const k = Math.min(1, ft / LAND_LEAD), y0 = ROOT_Y - ROPE - KNOT.y + 0.02;
      this.group.position.set(x, y0 * (1 - k * k), z);
      this.group.rotation.set(0, this.fallYaw + (this.hg.yaw - this.fallYaw) * sst(0, 1, k), 0);
    } else super.place(dt);
  }
  update(dt: number, t: number, fx: Fx | null) {
    super.update(dt, t, fx);
    const x = this.hg.x, z = this.hg.z, ft = this.fallT(), hung = this.hung();
    // landing: ash thrown up round it, a ring on the ground
    if (ft >= LAND_LEAD && !this.landed) { this.landed = true; if (fx) { fx.puffs.emit(new THREE.Vector3(x, 0.1, z), 14, 2.6, 0.9, t); fx.bursts.add('ring', new THREE.Vector3(x, 0.05, z), 1.7, 0.5, t, 0, 0.5, 0.42, 0.36); } }
    if (hung) this.landed = false;
    // the rope: whole while it hangs; when it drops, the upper half stays on the root and swings, its cut end frayed
    if (hung) this.snapT = -1; else if (this.snapT < 0) this.snapT = 0; else this.snapT += dt;
    const anchor = new THREE.Vector3(x, ROOT_Y + 0.02, z);
    this.root.position.set(x, 0, z);
    this.rope.visible = hung && this.group.visible;
    if (this.rope.visible) {
      const rig = this.rig, n = rig.i('neck'), kn = KNOT.clone().sub(rig.rest[n]).applyQuaternion(rig.rot[n]).add(rig.pos[n]).add(new THREE.Vector3(0, 0.2, 0)).applyMatrix4(this.group.matrixWorld);
      const d = anchor.clone().sub(kn), L = d.length();
      this.rope.position.copy(kn); this.rope.scale.set(1, L, 1); this.rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    }
    this.stub.visible = !hung && this.group.visible;
    if (this.stub.visible) {
      // hung from the anchor, cut end down: it springs up as the weight leaves it, then swings to rest
      const s = Math.max(0, this.snapT), sw = 0.9 * Math.exp(-s * 1.3) * S(s * 5.5), up = 0.25 * Math.exp(-s * 4) * Math.max(0, S(s * 9));
      this.stub.position.copy(anchor); this.stub.rotation.set(Math.PI + sw * 0.6, 0, sw * 0.4); this.stub.scale.set(1, 1 - up, 1);
    }
    // the shadow: grows through the cue and is full at the landing
    const k = this.hg.shadow;
    this.shade.material.uniforms.uK.value = k;
    this.shade.position.set(x, 0.01, z); const r = 0.5 + 0.5 * k; this.shade.scale.set(r, r, 1); this.shade.visible = k > 0.01 && this.group.visible;
  }
}

export { HANGING_CLIPS };
