import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HoursFx } from '../src/bosses/hours/hoursFx.ts';
import { Fight } from '../src/combat/fight.ts';
import { Motor } from '../src/player/motor.ts';
import { Sister } from '../src/bosses/hours/sister.ts';
import { HoursBrain } from '../src/bosses/hours/brain.ts';
import type { Fx } from '../src/render/impact.ts';

const g = globalThis as unknown as { document: unknown };
g.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {}, fillStyle: '' }) }) };
const setup = () => {
  const scene = new THREE.Scene(), mat = new THREE.MeshBasicMaterial(), geo = new THREE.BoxGeometry();
  const fx = { puffs: { emit() {} }, sparks: { emit() {} }, bursts: { add() {} } } as unknown as Fx;
  const view = new HoursFx(scene, mat, geo, geo, fx, mat);
  const k = new Sister(), f = new Fight(new Motor(), k, new HoursBrain());
  f.passive = true;
  return { view, k, f };
};

describe('Waiting House fight presentation', () => {
  it('draws the count outside its actual safe circle and clears it when interrupted', () => {
    const { view, k, f } = setup();
    k.set('sevenBreaths');
    for (let i = 0; i < 60; i++) f.step(1 / 60, 0, 0, []);
    view.step(f, k, new THREE.Vector3(), new THREE.Vector3(), 1 / 60, 1);
    const ring = view.group.getObjectByName('hours-count')!;
    expect(ring).toBeDefined();
    expect(ring.visible).toBe(true);
    const hazard = f.hazards.find(h => h.mode === 'sevenBreaths')!;
    expect(ring.scale.x).toBe(hazard.inner);
    expect(ring.position.x).toBe(hazard.x);
    k.set('lostCount');
    view.step(f, k, new THREE.Vector3(), new THREE.Vector3(), 1 / 60, 2);
    expect(ring.visible).toBe(false);
  });

  it('reset clears all attack pictures immediately, including an active hour hand', () => {
    const { view, k, f } = setup();
    f.beginRound2(); k.set('hourHand');
    for (let i = 0; i < 75; i++) f.step(1 / 60, 0, 0, []);
    view.step(f, k, new THREE.Vector3(), new THREE.Vector3(), 1 / 60, 1.25);
    expect(view.group.children.some(o => o.visible)).toBe(true);
    view.reset();
    expect(view.group.children.filter(o => o.visible)).toHaveLength(0);
  });
});
