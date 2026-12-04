import { clip } from '../../anim/pose.ts';

export const gripPose = clip('nooseHeld', { dur: 3, blend: 0.08, keys: [
  { t: 0, air: 1, hp: -8, sp: -9, np: 10, nr: -8, la: 26, le: 20, ll: 0.62, ra: -52, re: -43, rl: 0.78, ba: -142, be: -22, flz: 0.17, frz: -0.27 },
  { t: 0.25, hp: -20, sp: -10, np: 17, nr: -17, la: 4, le: 27, ll: 0.92, ra: -38, re: -24, flz: -0.11, frz: 0.24, fry: 0.16 },
  { t: 0.63, hp: -12, sp: -5, np: 9, nw: 10, la: -6, le: 24, ll: 0.78, ra: -25, re: -28, flz: 0.27, fly: 0.25, frz: -0.25, fry: 0.04 },
  { t: 1.08, hp: -18, sp: -13, np: 14, nw: -8, la: 12, le: 28, ll: 0.90, ra: -44, re: -32, flz: -0.1, fly: 0.04, frz: 0.28, fry: 0.16 },
  { t: 1.65, hp: -9, sp: -7, np: 6, nw: 0, la: 1, le: 21, ll: 0.79, ra: -34, re: -29, flz: 0.19, fly: 0.17, frz: -0.25, fry: 0 },
  { t: 2.18, hp: 12, sp: 12, sr: 10, np: -13, la: 20, le: 16, ll: 0.91, ra: -56, re: -12, flz: 0.22, fly: 0.35, frz: 0.04, fry: 0.15 },
  { t: 2.52, hp: -23, sp: -11, sr: -13, np: 15, la: 48, le: 11, ll: 0.92, ra: -66, re: -9, flz: -0.33, fly: 0.12, frz: -0.14, fry: 0.14 },
] });

export const gripReleasePose = clip('nooseReleased', { dur: 1, blend: 0.10, keys: [
  { t: 0, air: 1, hp: -15, sp: -8, np: 12, la: 52, le: 12, ll: 0.9, ra: -64, re: -11, rl: 0.88, ba: -121, be: -10, flz: -0.18, fly: 0.15, frz: 0.26, fry: 0.14 },
  { t: 0.35, hp: 14, sp: 8, np: -13, la: 61, le: 29, ra: -66, re: -8, flz: 0.28, fly: 0.37, frz: 0.02, fry: 0.26 },
  { t: 0.65, hp: 22, sp: 18, np: -20, la: 17, le: -2, ra: -42, re: -41, flz: 0.34, fly: 0.42, frz: 0.14, fry: 0.25 },
  { t: 1, hp: 21, sp: 18, np: -23, la: 33, le: -29, ll: 0.65, ra: -59, re: -38, flz: -0.08, fly: 0, frz: 0.32, fry: 0 },
] });
