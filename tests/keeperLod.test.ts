import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { loadGeo } from '../src/render/assets.ts';

afterEach(() => vi.unstubAllGlobals());

it('keeps both corneas at the eyelid surface in phone close-ups', async () => {
  vi.stubGlobal('fetch', async (url: string) => {
    const path = new URL(url, 'https://game.test/').pathname;
    return new Response(await readFile('public' + path));
  });
  const meshes = await Promise.all(['', '.lo'].map(async lod => new THREE.Mesh(await loadGeo('player', lod))));
  for (const side of [-1, 1]) {
    const pupil = new THREE.Vector3(side * 0.0292, side > 0 ? 1.6779 : 1.6767, 0.098);
    for (const angle of [-0.4, 0, 0.4]) {
      const front = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
      const ray = new THREE.Raycaster(pupil.clone().addScaledVector(front, 0.5), front.negate());
      const distances = meshes.map(mesh => {
        const hit = ray.intersectObject(mesh, false)[0];
        expect(hit?.face).toBeTruthy();
        const info = mesh.geometry.getAttribute('aInfo');
        expect(Math.round(info.getW(hit.face!.a) * 255)).toBe(73);
        return hit.distance;
      });
      expect(Math.abs(distances[0] - distances[1])).toBeLessThan(0.001);
    }
  }
});
