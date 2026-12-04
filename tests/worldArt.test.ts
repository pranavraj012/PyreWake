import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TIERS } from '../src/core/quality.ts';
import { LAYERS } from '../src/render/assets.ts';
import { groundAt } from '../src/world/ground.ts';
import { ASHFIELDS } from '../src/world/regions/ashfields.ts';
import { BURNING_STREET } from '../src/world/regions/burningStreet.ts';
import { GHATS } from '../src/world/regions/ghats.ts';
import { HILL_ROAD } from '../src/world/regions/hillRoad.ts';
import { HUB } from '../src/world/regions/hub.ts';
import type { ReachView } from '../src/world/reachView.ts';
import { dressWorldArt } from '../src/world/worldArt.ts';
import { pyreScorch } from '../src/world/weatheredSurface.ts';

const tex = { col: new THREE.DataArrayTexture(), nrm: new THREE.DataArrayTexture(), avg: Array.from({ length: LAYERS }, () => new THREE.Vector3(.4, .4, .4)) };
const regions = [ASHFIELDS, HUB, GHATS, HILL_ROAD, BURNING_STREET];
const down = new THREE.Vector3(0, -1, 0);
const routes: Record<string, [number, number][]> = {
  road: [[24, -84], [24, -116], [-26, -101], [-8, -138], [34, -87]],
  pyres: [[0, 16], [0, -2], [19, -48]], yard: [[24, -152], [24, -171], [24, -203]],
  pyre: [[0, 14], [-9, 4.8], [9, 4], [0, -20], [22, 0], [0, 22]],
  'ferry-steps': [[-1.9, 28], [0, 12], [-6, -8], [3, -14]],
  'lamp-banks': [[0, 4], [0, -12], [3, -25], [1, -34], [4, -44]],
  'toll-quay': [[0, 4], [0, -15], [0, -22], [4, -36]],
  'shore-steps': [[0, 5.5], [0, -10], [0, -22], [9, -19]],
  'sick-houses': [[0, 6], [0, -10], [0, -24], [-9, -33]],
  'cinder-gate': [[0, 8], [0, -14], [-16, 4], [5, -33]],
  'cloth-market': [[0, 6], [5, -29], [14, -25], [-5, -31]],
  'procession-rise': [[0, 6], [0, -20], [-17, -12], [0, -49]],
};

describe('regional scenery', () => {
  for (const region of regions) for (const reach of Object.values(region.reaches)) {
    it(`${region.name}, ${reach.name} keeps markers and passages free and releases its streamed meshes`, () => {
      const group = new THREE.Group();
      const view: ReachView = {
        group, doors: new Map(), doorsOpen: new Map(), people: new Map(), pickups: new Map(), glows: [], shrines: [],
        update() { }, dispose() { group.clear(); }
      };
      dressWorldArt(view, tex, TIERS.high, reach, region.id);
      group.updateMatrixWorld(true);
      const sets = group.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[];
      expect(sets.length).toBeGreaterThan(1);
      const markers: [number, number][] = [...routes[reach.id]];
      for (const e of reach.exits) markers.push([(e.x0 + e.x1) / 2, (e.z0 + e.z1) / 2]);
      for (const e of reach.entities) if (e.kind !== 'door') markers.push([e.x, e.z]);
      const ray = new THREE.Raycaster();
      ray.far = 2.46;
      for (const [x, z] of markers) {
        ray.set(new THREE.Vector3(x, (groundAt(reach, x, z) ?? 0) + 2.55, z), down);
        const hit = ray.intersectObjects(sets)[0];
        expect(hit?.object.name, `unexpected scenery at ${x}, ${z}`).toBeUndefined();
      }
      let geometries = 0, materials = 0;
      for (const mesh of sets) mesh.geometry.addEventListener('dispose', () => geometries++);
      sets[0].material.addEventListener('dispose', () => materials++);
      const count = sets.length;
      view.dispose();
      expect(geometries).toBe(count);
      expect(materials).toBe(1);
      expect(group.children).toHaveLength(0);
    });
  }

  it('bakes charcoal into the ground where pyres actually stand and streams it when needed', () => {
    expect(pyreScorch([])).toBeUndefined();
    const field = pyreScorch([{ model: 'ashPyre0', x: 0, z: 0 }])!;
    const data = field.texture.image.data as Uint8Array;
    const centre = (48 * 96 + 48) * 2;
    expect(data[centre]).toBeGreaterThan(240);
    expect(data[0]).toBeLessThan(4);
    expect(data[centre + 1]).toBeLessThan(data[centre]);
    field.texture.dispose();
  });

  it('reduces the repeated canopy only on phone Banyan Road and releases the shared replacement once', () => {
    const source = new THREE.TorusGeometry(2.8, .48, 16, 60);
    const p = source.getAttribute('position'), info = new Uint8Array(p.count * 4);
    for (let i = 0; i < p.count; i++) info.set([210, 128, 0, p.getY(i) > 1 ? 49 : 17], i * 4);
    source.setAttribute('aInfo', new THREE.Uint8BufferAttribute(info, 4, true));
    let sourceDisposals = 0;
    source.addEventListener('dispose', () => sourceDisposals++);
    for (const [tier, reach] of [[TIERS.phone, ASHFIELDS.reaches.road], [TIERS.high, ASHFIELDS.reaches.road],
      [TIERS.phone, ASHFIELDS.reaches.pyres]] as const) {
      const group = new THREE.Group(), skin = new THREE.MeshBasicMaterial();
      const near = new THREE.InstancedMesh(source, skin, 4), far = new THREE.InstancedMesh(source, skin, 6);
      near.name = far.name = 'ashArch0';
      group.add(near, far);
      const view: ReachView = { group, doors: new Map(), doorsOpen: new Map(), people: new Map(), pickups: new Map(),
        shrines: [], glows: [], update() {}, dispose() { group.clear(); } };
      dressWorldArt(view, tex, tier, reach, 'ashfields');
      if (tier === TIERS.phone && reach.id === 'road') {
        expect(near.geometry).toBe(far.geometry);
        expect(near.geometry.index!.count).toBeLessThan(source.index!.count / 2);
        const smallInfo = near.geometry.getAttribute('aInfo');
        expect(new Set(Array.from({ length: smallInfo.count }, (_, i) => Math.round(255 * smallInfo.getW(i))))).toEqual(new Set([17, 49]));
        let disposals = 0;
        near.geometry.addEventListener('dispose', () => disposals++);
        view.dispose();
        expect(disposals).toBe(1);
      } else {
        expect(near.geometry).toBe(source);
        view.dispose();
      }
      near.dispose(); far.dispose(); skin.dispose();
    }
    expect(sourceDisposals).toBe(0);
    source.dispose();
  });
});
