import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Fight } from '../src/combat/fight.ts';
import { Motor } from '../src/player/motor.ts';
import { King } from '../src/bosses/king/king.ts';
import { Brain } from '../src/bosses/king/brain.ts';
import { Intro, Ending, END_LEN } from '../src/bosses/king/scenes.ts';
import { Turn } from '../src/bosses/king/cinema.ts';

const classes = new Set<string>();
Object.assign(globalThis, { document: { body: { classList: { add: (s: string) => classes.add(s), remove: (s: string) => classes.delete(s) } } } });
function setup() {
  classes.clear();
  const f = new Fight(new Motor(), new King(), new Brain()); f.passive = true;
  const view = () => ({ scenePose: null, settle() {}, show() {}, hurt: (v: THREE.Vector3) => v.set(0, 2, -4), mark: (_s: string, v: THREE.Vector3) => v.set(0, 2.8, -4) });
  let wins = 0, verse = '', emissions = 0;
  const emit = () => { emissions++; };
  const kit = { f, k1: view(), k2: view(), pv: { reset() {}, boomAt: new THREE.Vector3(), boomK: 0, ember: 0 }, hud: { verse(s: string) { verse = s; }, say() {}, won() { wins++; } }, fx: { sparks: { emit }, gore: { emit }, puffs: { emit }, bursts: { add: emit } } };
  return { f, kit: kit as never, view: kit.k1, wins: () => wins, verse: () => verse, emissions: () => emissions };
}
const run = (scene: { step(dt: number, t: number): unknown }, seconds: number) => { for (let i = 0; i < seconds * 60; i++) scene.step(1 / 60, i / 60); };
describe('King cinematic handoffs', () => {
  it('frames the arrival and clears its verse and authored pose when skipped', () => {
    const s = setup(), intro = new Intro(s.kit); intro.start();
    expect(classes.has('cine')).toBe(true);
    run(intro, 10); intro.skip();
    expect(intro.active).toBe(false); expect(classes.has('cine')).toBe(false);
    expect(s.verse()).toBe(''); expect(s.view.scenePose).toBeNull();
  });
  it('stopping the transformation releases scene-owned movement and text', () => {
    const s = setup(), turn = new Turn(s.kit, { value: 0 }); turn.start(); run(turn, 4);
    expect(s.f.sceneMove.z).not.toBe(0); turn.stop();
    expect(s.f.sceneMove).toEqual({ x: 0, z: 0 }); expect(s.verse()).toBe('');
  });
  it('stages the fall when a finishing hit leaves the keeper at the same position as the King', () => {
    const s = setup(), turn = new Turn(s.kit, { value: 0 });
    const { boss, m } = s.f;
    boss.x = 4; boss.z = -2;
    m.revive(boss.x, boss.z, 0);
    turn.start();
    expect(Math.hypot(m.x - boss.x, m.z - boss.z)).toBeCloseTo(3);
    const cam = new THREE.PerspectiveCamera();
    turn.camera(cam, 0);
    expect(Math.hypot(cam.position.x - boss.x, cam.position.z - boss.z)).toBeGreaterThan(4);
  });
  it('holds a quiet final frame after the ending and only awards the win once', () => {
    const s = setup(), ending = new Ending(s.kit); ending.start(); run(ending, END_LEN + 1);
    const emissions = s.emissions(); run(ending, 30);
    expect(ending.t).toBe(END_LEN); expect(s.wins()).toBe(1); expect(s.emissions()).toBe(emissions);
  });
  it('skipping an active ending caption clears it before the victory screen', () => {
    const s = setup(), ending = new Ending(s.kit); ending.start(); run(ending, 10);
    expect(s.verse()).not.toBe(''); ending.skip(); run(ending, 1);
    expect(s.verse()).toBe(''); expect(ending.over).toBe(true); expect(s.wins()).toBe(1);
  });
});
