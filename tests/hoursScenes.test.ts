import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Fight } from '../src/combat/fight.ts';
import { Motor } from '../src/player/motor.ts';
import { Sister } from '../src/bosses/hours/sister.ts';
import { HoursBrain } from '../src/bosses/hours/brain.ts';

const classes = new Set<string>();
Object.assign(globalThis, { document: { body: { classList: { add: (s: string) => classes.add(s), remove: (s: string) => classes.delete(s) } } } });
const { HoursEnding, HoursIntro, HoursTurn, END_LEN } = await import('../src/bosses/hours/hoursScenes.ts');

function setup() {
  classes.clear();
  const f = new Fight(new Motor(), new Sister(), new HoursBrain());
  const view = () => ({ visible: true, eyeK: 1, emberHold: null as number | null, dissolve: { value: 0 }, cleaver: { visible: true }, size() {}, settle() {}, show(v: boolean) { this.visible = v; }, mark(_m: string, out: THREE.Vector3) { return out.set(f.boss.x, 1.2, f.boss.z); } });
  let particles = 0, wins = 0;
  const k1 = view(), k2 = view(), hd = { cine: null as { day: number } | null, reset() {} };
  const k = { f, k1, k2, hd, house: { inhale() {} }, pv: { reset() {} }, hud: { verse() {}, say() {}, won() { wins++; } }, fx: { puffs: { emit() { particles++; } }, sparks: { emit() { particles++; } }, bursts: { add() { particles++; } } } };
  return { f, k1, k2, hd, kit: k as never, particles: () => particles, wins: () => wins };
}
const run = (scene: { step(dt: number, time: number): unknown }, seconds: number) => { for (let i = 0; i < Math.ceil(seconds * 60); i++) scene.step(1 / 60, i / 60); };

describe('the Sister scenes leave a complete, quiet ending', () => {
  it('composites the rite after shared death dissolve and releases ownership on stop', () => {
    const s = setup(), e = new HoursEnding(s.kit); e.start();
    e.step(25.25, 25.25);
    // The generic death director has just written its animation-clock value (sit is held at 1s).
    s.k1.dissolve.value = 0; e.compose();
    expect(s.k1.dissolve.value).toBeCloseTo(0.5);
    e.step(1.25, 26.5); s.k1.dissolve.value = 0; e.compose();
    expect(s.k1.dissolve.value).toBe(1);
    e.stop(); s.k1.dissolve.value = 0.3; e.compose();
    expect(s.k1.dissolve.value).toBe(0.3);
  });
  it('skipping before the woman appears still burns both bodies and completes once', () => {
    const s = setup(); s.f.beginRound2(); const e = new HoursEnding(s.kit); e.start(); run(e, 3); e.skip(); run(e, 1);
    expect(e.over).toBe(true); expect(s.k1.visible).toBe(false); expect(s.k2.visible).toBe(false);
    expect(s.f.boss.form).toBe(1); expect(s.f.boss.mt).toBeGreaterThan(4.6);
    expect(s.k1.emberHold).toBe(0); expect(s.f.sceneMove).toEqual({ x: 0, z: 0 }); expect(s.wins()).toBe(1);
  });
  it('stops emitting and advancing after the final frame', () => {
    const s = setup(); const e = new HoursEnding(s.kit); e.start(); run(e, END_LEN + 0.1);
    const emitted = s.particles(); run(e, 20);
    expect(s.particles()).toBe(emitted); expect(e.t).toBe(END_LEN); expect(s.wins()).toBe(1);
  });
  it('brings a keeper who won at the arena edge beside her and gives him a vigil pose', () => {
    const s = setup(); s.f.m.revive(16, 4, 0); const e = new HoursEnding(s.kit); e.start(); run(e, 10);
    expect(Math.hypot(s.f.m.x - s.f.boss.x, s.f.m.z - s.f.boss.z)).toBeLessThan(2);
    expect(s.f.m.clip?.name).toBe('hoursVigil'); expect(s.f.m.y).toBe(0);
    e.stop(); expect(s.f.m.clip?.name).not.toBe('hoursVigil'); expect(s.hd.cine).toBeNull();
  });
  it('letterboxes the arrival and removes the scene state when skipped', () => {
    const s = setup(), intro = new HoursIntro(s.kit); let ends = 0; intro.onEnd = () => ends++;
    intro.start(); expect(classes.has('cine')).toBe(true); run(intro, 1); intro.skip();
    expect(classes.has('cine')).toBe(false); expect(intro.active).toBe(false); expect(ends).toBe(1);
  });
  it('a skipped transformation always enters round two with clean scene movement', () => {
    const s = setup(); s.f.phase = 'scene'; const turn = new HoursTurn(s.kit); turn.start(); run(turn, 1); turn.skip(); run(turn, 0.1);
    expect(s.f.round).toBe(2); expect(s.f.phase).toBe('r2'); expect(s.k1.visible).toBe(false); expect(s.k2.visible).toBe(true);
    expect(s.hd.cine).toBeNull(); expect(classes.has('cine')).toBe(false);
  });
  it('keeps the Sister and the air above her in frame until her form changes', () => {
    const s = setup(), turn = new HoursTurn(s.kit);
    s.f.boss.x = 3; s.f.boss.z = -2;
    turn.start(); run(turn, 11.4);
    const cam = new THREE.PerspectiveCamera(50, 844 / 390);
    turn.camera(cam, 11.4); cam.updateMatrixWorld(true);
    const mouth = s.k1.mark('head', new THREE.Vector3());
    const smoke = mouth.clone().add(new THREE.Vector3(0, 2.8, 0)).project(cam);
    expect(mouth.project(cam).y).toBeGreaterThan(-.6);
    expect(smoke.y).toBeLessThan(.78);
  });
});
