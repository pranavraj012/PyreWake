import * as THREE from 'three';
import { clip } from '../../anim/pose.ts';
import type { MomentSpec } from '../../game/moment.ts';
import type { Motor } from '../../player/motor.ts';
import { DRAW, QUENCH, type Ember } from './ember.ts';
import { ease } from './moves.ts';

export const DRAW_POSE = clip('emberDraw', { dur: DRAW.duration, blend: .1, keys: [
  { t: 0, hp: -8, sp: -14, ra: -67, re: -42, la: -20, le: -30 },
  { t: .63, hy: -.14, hp: -15, sp: -18, ra: -140, re: -18, la: -122, le: -24 },
  { t: 1.65, hp: 12, sp: 22, ra: -168, re: -29, la: -147, le: -38, rl: .93, ll: .92 },
  { t: 2.20, hp: 20, sp: 17, ra: -114, re: -6, la: -105, le: -30 },
  { t: DRAW.impact, hy: -.6, hp: 22, sp: 44, ra: -28, re: -48, la: -25, le: -52 },
  { t: DRAW.duration, hy: -.15, hp: 12, sp: 10, ra: -60, re: -35, la: -41, le: -52 },
] });

export const QUENCH_POSE = clip('emberQuench', { dur: QUENCH.duration, blend: .11, keys: [
  { t: 0, hp: 5, sp: 7, ra: -73, re: -73, la: -37, le: -70, ba: -25, be: -25 },
  { t: .7, hy: -.16, hp: 24, sp: 21, ra: -147, re: -99, la: -43, le: -34, ba: 25, be: -37 },
  { t: 1.45, hy: -.14, hp: 14, sp: -8, ra: -90, re: -16, la: -51, le: -52, ba: 36, be: -22 },
  { t: QUENCH.contact, hy: -.12, hp: 10, sp: 30, ra: -12, re: -14, rl: 1, la: -86, le: -31, ba: 5, be: -3 },
  { t: 2.25, hy: -.1, hp: 12, sp: 22, ra: -20, re: -28, la: -93, le: -39, ba: 10, be: -11 },
  { t: QUENCH.duration, hp: 3, sp: 6, ra: -77, re: -56, la: -45, le: -31, ba: -22, be: -29 },
] });

export const OFFER_FLAME = clip('emberOfferFlame', { dur: 3.72, blend: .18, keys: [
  { t: 0, hp: 12, sp: 0, ra: -82, re: -68, la: -24, le: -45 },
  { t: .9, hy: -.26, hp: 24, sp: 23, ra: -114, re: -59, la: -62, le: -22, ll: .86 },
  { t: 1.45, hy: -.28, hp: 9, sp: 14, ra: -130, re: -64, la: -87, le: -15, ll: .97 },
  { t: 2.5, hy: -.27, hp: 20, sp: 16, ra: -128, re: -63, la: -88, le: -22, ll: .92 },
  { t: 3.72, hp: 5, sp: 4, ra: -82, re: -66, la: -25, le: -46 },
] });

export function emberMoments(boss: Ember, m: Motor): Record<'draw' | 'quench', MomentSpec> {
  const local = (x: number, y: number, z: number) => new THREE.Vector3(
    boss.x + Math.cos(boss.yaw) * x + Math.sin(boss.yaw) * z,
    y, boss.z - Math.sin(boss.yaw) * x + Math.cos(boss.yaw) * z,
  );
  const start = () => new THREE.Vector3(boss.stageFrom.x, 0, boss.stageFrom.z);
  const offset = (to: THREE.Vector3, out: THREE.Vector3) => out.set(to.x - m.x, to.y, to.z - m.z);
  return {
    draw: {
      letterbox: true, snap: true,
      hero(t, out) {
        const grip = local(-.32, 2.08 + .14 * Math.sin(t * 3), 1.27);
        const floor = new THREE.Vector3(m.x, 0, m.z);
        const p = t < 2.15 ? start().lerp(grip, ease(0, .84, t)) : grip.lerp(floor, ease(2.15, DRAW.impact, t));
        if (t > 2.15 && t < DRAW.impact) p.y += Math.sin(ease(2.15, DRAW.impact, t) * Math.PI) * .48;
        offset(p, out);
      },
      tumble: t => -.34 * ease(.24, .9, t) - .95 * ease(2.15, DRAW.impact, t) + 1.29 * ease(3.13, DRAW.duration, t),
      frame(t, eye, at) {
        if (t < .95) { eye.copy(local(-5.4, 1.65, 4.4)); at.copy(local(0, 2.65, 1)); return 48; }
        if (t < 2.12) { eye.copy(local(-2.5 + .5 * (t - .95), 3.06, 3.3)); at.copy(local(-.38, 3.08, .7)); return 43; }
        eye.copy(local(4.2, 1.38, 5.65)); at.copy(local(0, 1.8, 1.28)); return 50;
      },
      roll: t => -.065 * ease(.45, 1.8, t) + .13 * ease(2.12, DRAW.impact, t),
    },
    quench: {
      letterbox: true, snap: true,
      hero(t, out) {
        const mark = local(.18, .04, 1.38);
        offset(start().lerp(mark, ease(.05, .66, t)).lerp(new THREE.Vector3(m.x, 0, m.z), ease(2.48, QUENCH.duration, t)), out);
      },
      frame(t, eye, at) {
        if (t < .82) { eye.copy(local(4.7, 1.08, 4.3)); at.copy(local(0, 2.25, .65)); return 52; }
        if (t < 2.28) { eye.copy(local(2.35, 1.66, 2.62)); at.copy(local(0, 1.82, .65)); return 45; }
        eye.copy(local(-4.35, 1.58, 5.7)); at.copy(local(0, 2.04, .47)); return 52;
      },
      rate: t => t > QUENCH.contact - .17 && t < QUENCH.contact + .20 ? .52 : 1,
    },
  };
}
