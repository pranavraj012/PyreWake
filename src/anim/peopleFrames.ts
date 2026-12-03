// Rest skeletons of the people of the Ashfields (shared by the forge and the runtime). Identity rest rotations, metres, +X the left, +Z forward.
// Each is built in the pose the person keeps: Ammaji seated cross-legged and bent over her beads, Lohar standing square with his hammer.
import type { BoneDef, P3 } from './skeletons.ts';

const one = (name: string, parent: string | null, pos: P3): BoneDef => ({ name, parent, pos });
const both = (name: string, parent: string, p: P3, shared = false): BoneDef[] => [
  { name: `${name}.L`, parent: shared ? parent : `${parent}.L`, pos: p },
  { name: `${name}.R`, parent: shared ? parent : `${parent}.R`, pos: [-p[0], p[1], p[2]] },
];

/** Ammaji, the Ash-Reader: a small old woman sitting cross-legged on the ground, her back rounded, her head forward; her forearms rest on her
 *  knees and her hands hold the beads in her lap. `fing` are the finger bones (they tell the beads). The legs cross: the left shin in front. */
export const AMMAJI_FRAME: BoneDef[] = [
  one('hips', null, [0, 0.2, -0.04]),
  one('spine1', 'hips', [0, 0.32, -0.04]),
  one('spine2', 'spine1', [0, 0.45, -0.02]),
  one('chest', 'spine2', [0, 0.58, 0.02]),
  one('neck', 'chest', [0, 0.71, 0.07]),
  one('head', 'neck', [0, 0.8, 0.12]),
  ...both('clav', 'chest', [0.03, 0.66, 0.05], true),
  ...both('upperArm', 'clav', [0.15, 0.645, 0.04]),
  ...both('foreArm', 'upperArm', [0.2, 0.42, 0.1]),
  ...both('hand', 'foreArm', [0.12, 0.28, 0.27]),
  ...both('fing', 'hand', [0.08, 0.26, 0.34]),
  ...both('thigh', 'hips', [0.09, 0.17, 0.0], true),
  { name: 'shin.L', parent: 'thigh.L', pos: [0.36, 0.13, 0.26] },
  { name: 'shin.R', parent: 'thigh.R', pos: [-0.36, 0.13, 0.24] },
  { name: 'foot.L', parent: 'shin.L', pos: [-0.12, 0.06, 0.36] },
  { name: 'foot.R', parent: 'shin.R', pos: [0.12, 0.05, 0.2] },
  { name: 'toe.L', parent: 'foot.L', pos: [-0.22, 0.04, 0.36] },
  { name: 'toe.R', parent: 'foot.R', pos: [0.22, 0.03, 0.2] },
];

/** Lohar the smith: a broad, heavy man of about 1.78 m standing with his feet apart, his arms hanging a little out from his sides,
 *  the hammer in his right fist. */
export const LOHAR_FRAME: BoneDef[] = [
  one('hips', null, [0, 0.98, 0]),
  one('spine1', 'hips', [0, 1.09, -0.01]),
  one('spine2', 'spine1', [0, 1.23, -0.01]),
  one('chest', 'spine2', [0, 1.38, 0.0]),
  one('neck', 'chest', [0, 1.55, 0.0]),
  one('head', 'neck', [0, 1.64, 0.03]),
  ...both('clav', 'chest', [0.04, 1.49, 0.03], true),
  ...both('upperArm', 'clav', [0.22, 1.47, -0.01]),
  ...both('foreArm', 'upperArm', [0.29, 1.18, -0.03]),
  ...both('hand', 'foreArm', [0.32, 0.93, 0.03]),
  ...both('thigh', 'hips', [0.11, 0.94, 0], true),
  ...both('shin', 'thigh', [0.13, 0.52, 0.01]),
  ...both('foot', 'shin', [0.14, 0.09, -0.03]),
  ...both('toe', 'foot', [0.15, 0.025, 0.11]),
];
