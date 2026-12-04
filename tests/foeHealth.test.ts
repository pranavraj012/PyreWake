import { describe, expect, it } from 'vitest';
import { Scene, Vector3 } from 'three';
import { Mourner, HangingOne } from '../src/foes/ashfields/index.ts';
import { FoeHealth, showFoeHealth } from '../src/world/foeHealth.ts';

describe('exploration foe health bars', () => {
  it('shows only living, active foes that are close enough to fight', () => {
    const f = new Mourner(1, 2);
    expect(showFoeHealth({ awake: false, foe: f }, 2)).toBe(false);
    expect(showFoeHealth({ awake: true, foe: f }, 30)).toBe(false);
    expect(showFoeHealth({ awake: true, foe: f }, 2)).toBe(true);
    expect(showFoeHealth({ awake: true, foe: new HangingOne(1, 2) }, 2)).toBe(false);
    f.dead = true;
    expect(showFoeHealth({ awake: true, foe: f }, 2)).toBe(false);
  });

  it('updates the same batch with the current health fraction and drops old entries between frames', () => {
    const scene = new Scene();
    const bars = new FoeHealth(scene, false);
    bars.begin(720, 16 / 9);
    bars.add(new Vector3(1, 2, 3), 18, 36, 7, true);
    bars.finish();
    expect(bars.mesh.visible).toBe(true);
    expect(bars.mesh.geometry.instanceCount).toBe(1);
    expect(bars.mesh.geometry.getAttribute('aHealth').getX(0)).toBe(0.5);
    bars.begin(720, 16 / 9);
    bars.finish();
    expect(bars.mesh.visible).toBe(false);
    expect(bars.mesh.geometry.instanceCount).toBe(0);
  });
});
