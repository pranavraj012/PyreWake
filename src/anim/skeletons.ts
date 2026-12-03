// Rest skeletons, shared by the build-time forge and the runtime.
// Every bone has identity rest rotation, so local axes are world axes: +X is the character's left, +Z is forward.
export type P3 = [number, number, number];
import { clothBones } from './cloth.ts';
export interface BoneDef { name: string; parent: string | null; pos: P3 }

const both = (name: string, parent: string, p: P3, shared = false): BoneDef[] => [
  { name: `${name}.L`, parent: shared ? parent : `${parent}.L`, pos: p },
  { name: `${name}.R`, parent: shared ? parent : `${parent}.R`, pos: [-p[0], p[1], p[2]] },
];
const one = (name: string, parent: string | null, pos: P3): BoneDef => ({ name, parent, pos });

/** Left arm direction in the player's A-pose. */
export const ARM_DIR: P3 = [0.643, -0.766, 0];

export const HUMAN: BoneDef[] = [
  one('hips', null, [0, 0.96, 0]),
  one('spine1', 'hips', [0, 1.06, -0.01]),
  one('spine2', 'spine1', [0, 1.2, -0.015]),
  one('chest', 'spine2', [0, 1.34, -0.02]),
  one('neck', 'chest', [0, 1.5, -0.02]),
  one('head', 'neck', [0, 1.6, 0.01]),
  ...both('clav', 'chest', [0.03, 1.45, 0], true),
  ...both('upperArm', 'clav', [0.185, 1.44, -0.01]),
  ...both('foreArm', 'upperArm', [0.371, 1.218, -0.01]),
  ...both('hand', 'foreArm', [0.538, 1.019, -0.01]),
  ...both('thigh', 'hips', [0.095, 0.92, 0], true),
  ...both('shin', 'thigh', [0.1, 0.5, 0.012]),
  ...both('foot', 'shin', [0.105, 0.09, -0.025]),
  ...both('toe', 'foot', [0.112, 0.03, 0.11]),
  one('braid1', 'head', [0, 1.6, -0.12]),
  one('braid2', 'braid1', [0, 1.46, -0.15]),
  one('braid3', 'braid2', [0, 1.32, -0.16]),
  one('braid4', 'braid3', [0, 1.18, -0.15]),
  ...clothBones(),
];

export const KING_ARM: P3 = [0.42, -0.9, 0.11];
export const KING: BoneDef[] = [
  one('hips', null, [0, 1.85, 0]),
  one('spine1', 'hips', [0, 2.08, -0.05]),
  one('spine2', 'spine1', [0, 2.4, -0.13]),
  one('chest', 'spine2', [0, 2.75, -0.2]),
  one('neck', 'chest', [0, 3.16, -0.14]),
  one('neck2', 'neck', [0, 3.32, 0.0]),
  one('head', 'neck2', [0, 3.44, 0.14]),
  ...both('clav', 'chest', [0.1, 3.08, -0.1], true),
  ...both('upperArm', 'clav', [0.43, 3.06, -0.13]),
  ...both('foreArm', 'upperArm', [0.87, 2.12, -0.02]),
  ...both('hand', 'foreArm', [1.33, 1.13, 0.1]),
  ...[0, 1, 2, 3].flatMap(i => {
    const z = 0.1 + (1.5 - i) * 0.055;
    return [...both(`f${i}a`, 'hand', [1.425 + (i === 0 || i === 3 ? -0.01 : 0), 0.92, z]), ...both(`f${i}b`, `f${i}a`, [1.49, 0.73, z * 1.15 + 0.01])];
  }),
  ...both('thumb', 'hand', [1.34, 1.03, 0.2]),
  ...both('thigh', 'hips', [0.19, 1.78, 0.0], true),
  ...both('shin', 'thigh', [0.24, 0.98, 0.07]),
  ...both('foot', 'shin', [0.25, 0.14, -0.06]),
  ...both('toe', 'foot', [0.27, 0.05, 0.22]),
  ...(['hFL', 'hFR', 'hBL', 'hBR'] as const).flatMap(n => {
    const s = n[2] === 'L' ? 1 : -1, f = n[1] === 'F', x = f ? 0.11 * s : 0.1 * s, z = f ? 0.3 : 0.02;
    return [one(n + '1', 'head', [x * 0.9, 3.6, z * 0.9 + 0.02]), one(n + '2', n + '1', [x * 1.3, 3.32, z]), one(n + '3', n + '2', [x * 1.35, 3.0, f ? 0.24 : -0.2])];
  }),
  one('graft1', 'spine2', [-0.23, 2.5, -0.02]),
  one('graft2', 'graft1', [-0.42, 2.28, 0.14]),
];

/** Round 2: the same frame with two more pairs of arms. Each extra arm hangs parallel to the main one, so it can echo its motion. */
export const BENEATH: BoneDef[] = [...KING, ...([['2', 'chest', [0.34, 2.84, -0.22], 0.9], ['3', 'spine2', [0.27, 2.58, -0.18], 0.82]] as [string, string, P3, number][]).flatMap(([k, par, p, s]) => {
  const e: P3 = [p[0] + 0.44 * s, p[1] - 0.94 * s, p[2] + 0.11 * s], w: P3 = [e[0] + 0.46 * s, e[1] - 0.99 * s, e[2] + 0.12 * s];
  return [...both('upperArm' + k, par, p, true), ...both('foreArm' + k, 'upperArm' + k, e), ...both('hand' + k, 'foreArm' + k, w)];
})];

export const boneIndex = (defs: BoneDef[]) => { const m: Record<string, number> = {}; defs.forEach((b, i) => { m[b.name] = i; }); return m; };

/** The pyre-hound: a starved pariah dog on its own frame (metres; standing, facing +Z). Root at the pelvis.
 * Each leg has its real joints: the foreleg shoulder (fUpper) -> elbow (fLower) -> wrist (fPast) -> toes (fPaw); the hind leg hip (hUpper) -> stifle (hLower) -> hock (hMeta) -> toes (hPaw). The views place the paws by IK. */
export const HOUND_FRAME: BoneDef[] = [
  one('hips', null, [0, 0.58, -0.3]),
  one('spine1', 'hips', [0, 0.57, -0.08]),
  one('chest', 'spine1', [0, 0.6, 0.12]),
  one('neck', 'chest', [0, 0.64, 0.33]),
  one('head', 'neck', [0, 0.78, 0.47]),
  one('jaw', 'head', [0, 0.745, 0.5]),
  one('tail1', 'hips', [0, 0.6, -0.4]),
  one('tail2', 'tail1', [0, 0.52, -0.52]),
  one('tail3', 'tail2', [0, 0.42, -0.6]),
  ...both('fUpper', 'chest', [0.075, 0.46, 0.3], true),
  ...both('fLower', 'fUpper', [0.075, 0.3, 0.22]),
  ...both('fPast', 'fLower', [0.07, 0.09, 0.25]),
  ...both('fPaw', 'fPast', [0.07, 0.025, 0.29]),
  ...both('hUpper', 'hips', [0.075, 0.52, -0.33], true),
  ...both('hLower', 'hUpper', [0.085, 0.34, -0.2]),
  ...both('hMeta', 'hLower', [0.075, 0.15, -0.38]),
  ...both('hPaw', 'hMeta', [0.075, 0.025, -0.33]),
];

/** The Mourner: a tall gaunt body bent at the back, the head hung forward below the hump, long arms (the claws reach past the knees). Rest is the stoop itself, so its shroud is cut hanging from the stooped shoulders. claw: the finger bones. */
export const MOURNER_FRAME: BoneDef[] = [
  one('hips', null, [0, 1.06, -0.06]),
  one('spine1', 'hips', [0, 1.19, -0.06]),
  one('spine2', 'spine1', [0, 1.35, -0.03]),
  one('chest', 'spine2', [0, 1.5, 0.04]),
  one('neck', 'chest', [0, 1.62, 0.12]),
  one('head', 'neck', [0, 1.61, 0.22]),
  ...both('clav', 'chest', [0.05, 1.58, 0.08], true),
  ...both('upperArm', 'clav', [0.21, 1.57, 0.07]),
  ...both('foreArm', 'upperArm', [0.27, 1.25, 0.13]),
  ...both('hand', 'foreArm', [0.3, 0.89, 0.2]),
  ...both('claw', 'hand', [0.315, 0.79, 0.225]),
  ...both('thigh', 'hips', [0.1, 1.0, -0.06], true),
  ...both('shin', 'thigh', [0.11, 0.56, -0.03]),
  ...both('foot', 'shin', [0.11, 0.09, -0.08]),
  ...both('toe', 'foot', [0.11, 0.025, 0.06]),
];

/** The Hanging One: a tall corpse with limbs too long (the hands hang to the knees). Upright at rest; its view hangs it by the neck. claw: the finger bones. */
export const HANGED_FRAME: BoneDef[] = [
  one('hips', null, [0, 1.08, 0]),
  one('spine1', 'hips', [0, 1.2, -0.01]),
  one('spine2', 'spine1', [0, 1.36, -0.02]),
  one('chest', 'spine2', [0, 1.52, -0.02]),
  one('neck', 'chest', [0, 1.7, -0.01]),
  one('head', 'neck', [0, 1.8, 0.01]),
  ...both('clav', 'chest', [0.03, 1.64, 0], true),
  ...both('upperArm', 'clav', [0.17, 1.63, -0.01]),
  ...both('foreArm', 'upperArm', [0.25, 1.22, -0.01]),
  ...both('hand', 'foreArm', [0.33, 0.8, 0.0]),
  ...both('claw', 'hand', [0.355, 0.7, 0.01]),
  ...both('thigh', 'hips', [0.09, 1.03, 0], true),
  ...both('shin', 'thigh', [0.1, 0.55, 0.01]),
  ...both('foot', 'shin', [0.1, 0.08, -0.03]),
  ...both('toe', 'foot', [0.1, 0.02, 0.1]),
];
