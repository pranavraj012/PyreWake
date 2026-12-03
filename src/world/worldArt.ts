import * as THREE from 'three';
import type { Tier } from '../core/quality.ts';
import type { TexSet } from '../render/assets.ts';
import { DEPTH } from '../render/surface.ts';
import { ashDistrict, burningDistrict, ghatDistrict, hillDistrict, lastPyreDistrict } from './cityDistricts.ts';
import { Masonry } from './masonry.ts';
import { phoneRoadScenery } from './phoneRoad.ts';
import type { Reach } from './reach.ts';
import type { ReachView } from './reachView.ts';
import { rng } from './regions/build.ts';
import { pyreScorch, weatheredSurface, weatherMaterial } from './weatheredSurface.ts';

const districts: Record<string, typeof ashDistrict> = {
  ashfields: ashDistrict, hub: lastPyreDistrict, ghats: ghatDistrict, 'hill-road': hillDistrict, 'burning-street': burningDistrict,
};

/** Compact sections each cull as one draw. The existing reach owns its actors, collision and effects. */
export function dressWorldArt(view: ReachView, tex: TexSet, tier: Tier, reach: Reach, regionId: string): void {
  const district = districts[regionId];
  if (!district) return;
  const material = weatheredSurface(tex, tier, { world: true, ash: 0.1, wet: regionId === 'ghats' ? 0.53 : 0.12 });
  const seed = [...reach.id].reduce((n, c) => Math.imul(n, 31) + c.charCodeAt(0), 421);
  const simple = tier.name === 'phone', geometries: THREE.BufferGeometry[] = [];
  if (simple && regionId === 'ashfields' && reach.id === 'road') geometries.push(...phoneRoadScenery(view.group));
  district(reach, (name, shadow, draw) => {
    const localSeed = [...name].reduce((n, c) => Math.imul(n, 31) + c.charCodeAt(0), seed);
    const build = new Masonry(simple, rng(localSeed));
    draw(build);
    const geometry = build.geometry();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.receiveShadow = true;
    mesh.castShadow = shadow && !simple;
    mesh.customDepthMaterial = DEPTH.still;
    view.group.add(mesh);
    geometries.push(geometry);
  });
  let scorch: ReturnType<typeof pyreScorch>;
  if (regionId === 'ashfields' || regionId === 'hub') {
    // Land and the walk surface share this reach-owned material. Their scan scale stays consistent.
    const land = view.group.children.find(o => o.name === 'land') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | undefined;
    if (land) {
      scorch = pyreScorch(reach.props ?? []);
      weatherMaterial(land.material, false, scorch);
    }
  }
  const dispose = view.dispose;
  view.dispose = () => { dispose(); for (const geometry of geometries) geometry.dispose(); material.dispose(); scorch?.texture.dispose(); };
}
