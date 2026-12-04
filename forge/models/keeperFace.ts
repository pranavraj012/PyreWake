// The keeper's face is sculpted in the bind pose. All measurements are in metres.
import { Field, any, clamp, cone, ell, noise, sstep, type V3 } from '../sdf.ts';

type MakeField = (blend: number, voxel: number, material: number, triangles: number) => Field;
const EYE_X = 0.03, EYE_Y = 1.676, EYE_Z = 0.085;
const eyeHeight = (side: number) => EYE_Y + (side > 0 ? 0.0012 : 0);
const lipLine = (x: number) => 1.6086 - 0.00062 * Math.exp(-((Math.abs(x) - 0.008) ** 2) / 0.000039)
  - 0.0029 * sstep(0.013, 0.029, Math.abs(x)) - x * 0.032;

/** An old diagonal cut catches the light in the keeper's left brow and cheek. */
function scar(x: number, y: number) {
  const line = 0.044 + (y - 1.676) * 0.28 + 0.001 * Math.sin((y - 1.676) * 140);
  return sstep(0.0028, 0.0005, Math.abs(x - line)) * sstep(1.631, 1.642, y) * sstep(1.71, 1.699, y);
}

export function keeperFace(F: MakeField, headBone: number, neckBone: number) {
  const skin = F(0.013, 0.00155, 72, 6400); skin.bone = headBone;
  skin.put(ell([0, 1.691, -0.005], [0.071, 0.097, 0.084]));
  skin.put(ell([0, 1.692, 0.036], [0.061, 0.068, 0.059]), { k: 0.022 });
  skin.put(ell([0, 1.635, 0.031], [0.057, 0.060, 0.056]), { k: 0.020 });
  skin.put(cone([0, 1.603, 0.008], [0, 1.48, -0.018], 0.042, 0.054), { k: 0.018, bone: neckBone });
  // Mouth and chin sit on separate planes. The philtrum descends between two shallow columns.
  skin.put(ell([-0.001, 1.614, 0.076], [0.034, 0.031, 0.022]), { k: 0.017 });
  skin.put(ell([-0.0015, 1.583, 0.075], [0.031, 0.018, 0.025]), { k: 0.015 });
  for (const s of [-1, 1]) {
    const P = (x: number, y: number, z: number): V3 => [x * s, y, z];
    const eye = eyeHeight(s);
    skin.put(cone(P(0.049, 1.621, 0.024), P(0.023, 1.585, 0.069), 0.017, 0.015), { k: 0.020 });
    skin.put(ell(P(0.043, 1.639, 0.051), [0.022, 0.036, 0.027], [0, 0.39 * s, -0.27 * s]), { k: 0.022 });
    skin.put(ell(P(0.0335, 1.653, s > 0 ? 0.065 : 0.067), [0.031, 0.015, 0.023], [0, 0.49 * s, 0.22 * s]), { k: 0.023 });
    skin.put(ell(P(0.028, eye + 0.012, 0.075), [0.032, 0.013, 0.023], [0, 0.35 * s, 0.11 * s]), { k: 0.017 });
    skin.put(ell(P(0.011, eye + 0.017, 0.078), [0.011, 0.018, 0.017], [0, 0.13 * s, 0.23 * s]), { k: 0.013 });
    skin.put(ell(P(0.032, eye - 0.001, 0.103), [0.024, 0.012, 0.019], [0, 0.23 * s, 0.06 * s]), { op: 'sub', k: 0.008 });
    // Continuous tissue around the globe: the rim is the thickness of an eyelid.
    skin.put(ell(P(EYE_X, eye, EYE_Z - 0.0018), [0.020, 0.0128, 0.0158], [0, 0.21 * s, 0.08 * s]), { k: 0.011 });
    skin.put(ell(P(0.032, eye - 0.0108, 0.077), [0.024, 0.0077, 0.018], [0, 0.34 * s, 0.075 * s]), { k: 0.011 });
    // Fold from the wing of the nose toward the mouth, shallow enough to keep the mouth at rest.
    skin.put(ell(P(0.020, 1.625, 0.084), [0.009, 0.022, 0.014], [0.10, 0.35 * s, 0.37 * s]), { k: 0.013 });
    skin.put(ell(P(0.0103, 1.639, 0.100), [0.0072, 0.0063, 0.0084]), { k: 0.008 });
    skin.put(ell(P(0.0038, 1.622, 0.097), [0.0039, 0.009, 0.0042]), { k: 0.007 });
    skin.put(ell(P(0.0087, 1.611, 0.096), [0.0155, 0.004, 0.0053], [0, 0.14 * s, -0.08 * s]), { k: 0.007 });
    skin.put(any((x, y, z) => {
      const u = (x * s - EYE_X) / 0.0142, opening = 1 - u * u;
      const v = y - eye - 0.00125 * u;
      return Math.max(v - (s > 0 ? 0.00285 : 0.00428) * opening, -v - (s > 0 ? 0.0028 : 0.00328) * opening, 0.081 - z);
    }, P(EYE_X, eye, 0.097), 0.027), { op: 'sub', k: 0.0008 });
  }
  skin.put(cone([0, 1.691, 0.084], [-0.0026, 1.651, 0.112], 0.0091, 0.0104), { k: 0.015 });
  skin.put(ell([-0.0022, 1.6436, 0.111], [0.0108, 0.0089, 0.013]), { k: 0.009 });
  for (const s of [-1, 1]) skin.put(ell([s * 0.0102, 1.6339, 0.1064], [0.0038, 0.0023, 0.005], [0.31, 0, s * 0.20]), { op: 'sub', k: 0.0012 });
  skin.put(ell([-0.0015, 1.6052, 0.0965], [0.021, 0.0048, 0.0059]), { k: 0.008 });
  skin.displace((x, y, z) => {
    const ax = Math.abs(x), front = sstep(0.056, 0.08, z);
    const outer = sstep(0.02, 0.044, ax) * sstep(0.065, 0.05, ax);
    const underEye = Math.abs(y - (1.665 + 0.12 * (ax - 0.03) + 4 * (ax - 0.03) ** 2));
    const crease = 0.00038 * outer * sstep(0.0035, 0.0003, underEye);
    const browFurrow = Math.abs(x - 0.003 - 0.13 * (y - 1.696));
    const frown = 0.00095 * sstep(0.0035, 0.0004, browFurrow) * sstep(1.683, 1.694, y) * sstep(1.723, 1.703, y);
    const hollow = 0.0022 * Math.exp(-(((ax - 0.049) / 0.019) ** 2) - (((y - (1.624 + 0.40 * (ax - 0.049))) / 0.016) ** 2));
    const fromLine = y - lipLine(x);
    const restingMouth = 0.00057 * Math.exp(-((fromLine / 0.00135) ** 2)) * sstep(0.029, 0.017, ax);
    const cupid = 0.00038 * Math.exp(-(((ax - 0.0075) / 0.0048) ** 2) - (((fromLine - 0.0026) / 0.0022) ** 2));
    const corner = 0.00062 * Math.exp(-(((ax - 0.025) / 0.0045) ** 2) - ((fromLine / 0.0025) ** 2));
    return 0.00017 * noise(x * 97, y * 97, z * 97) + front * (crease + frown + hollow + restingMouth + corner - cupid - 0.0004 * scar(x, y));
  }, 0.0037);

  const eyes = F(0, 0.0012, 73, 480); eyes.bone = headBone;
  for (const s of [-1, 1]) {
    eyes.put(ell([s * EYE_X, eyeHeight(s), EYE_Z], [0.016, 0.0104, 0.0133], [0, 0.22 * s, 0.07 * s]));
  }
  return { skin, eyes };
}

/** Dark beard shadow and soot, warm lips and the lighter healed scar. */
export function keeperPigment(x: number, y: number, z: number) {
  const ax = Math.abs(x), forward = sstep(0.025, 0.074, z);
  const stubble = sstep(1.618 + 0.025 * sstep(0.021, 0.063, ax), 1.598 + 0.029 * sstep(0.021, 0.063, ax), y);
  const lip = Math.exp(-((x / 0.021) ** 4) - ((y - lipLine(x)) / 0.0055) ** 4);
  const soot = 0.06 * noise(x * 58, y * 42, z * 60) + 0.14 * sstep(0.052, 0.066, ax);
  return clamp(0.52 - forward * ((0.39 * stubble + soot) * (1 - lip) - 0.19 * lip - 0.075 * scar(x, y)));
}
