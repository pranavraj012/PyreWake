import * as THREE from 'three';
import type { Tier } from '../core/quality.ts';
import { tagMat } from '../foes/ashfields/foeView.ts';
import { makeFires, makeSmoke } from '../render/ambient.ts';
import type { TexSet } from '../render/assets.ts';
import { DEPTH, FOG, surface } from '../render/surface.ts';
import { LEVEL, Water } from '../render/water.ts';
import type { ReachView } from './reachView.ts';
import { rng } from './regions/build.ts';
import { LAMP_GROUND, SHALLOWS_DROWNED } from './regions/ghats.ts';
import { GHAT_HULLS } from './ghatWorksites.ts';

/** A ruined water gate frames the flooded shrine court and the Boatwright's slip. */
export function dressLampReach(view: ReachView, tex: TexSet, tier: Tier, pieces: Map<string, THREE.BufferGeometry>) {
  const river = new Water(tier, FOG.uMoonDir.value);
  river.u.uT = FOG.uFogP;
  river.line.value = 0.14;
  view.group.add(river.mesh);
  const random = rng(6702);
  const material = surface(tex, tier, { world: true, wet: 0.55, ash: 0.02 });
  const owned: THREE.BufferGeometry[] = [];
  const geometry = (geo: THREE.BufferGeometry, id: number) => { owned.push(geo); return tagMat(geo, id); };
  const stone = geometry(new THREE.BoxGeometry(), 16);
  const sandstone = geometry(new THREE.BoxGeometry(), 36);
  const wood = geometry(new THREE.BoxGeometry(), 24);
  const copper = geometry(new THREE.CylinderGeometry(0.48, 0.22, 1, 10), 38);
  const ashlar = geometry(new THREE.DodecahedronGeometry(0.7, 0), 16);
  const bollard = geometry(new THREE.CylinderGeometry(0.48, 0.54, 1, 8), 24);
  const arch = geometry(new THREE.TorusGeometry(1, 0.14, 6, 16, Math.PI), 16);
  const batch = new Map<THREE.BufferGeometry, THREE.Matrix4[]>();
  const ob = new THREE.Object3D();
  function place(g: THREE.BufferGeometry, x: number, y: number, z: number, w: number, h = w, d = w, yaw = 0, tilt = 0) {
    ob.position.set(x, y, z); ob.scale.set(w, h, d); ob.rotation.set(0, yaw, tilt, 'YXZ'); ob.updateMatrix();
    const transforms = batch.get(g) ?? [];
    transforms.push(ob.matrix.clone());
    batch.set(g, transforms);
  }
  for (const floor of LAMP_GROUND) {
    const paved = floor.z0 >= -41;
    for (let z = floor.z0; z < floor.z1; z += 1.25) {
      const depth = Math.min(1.25, floor.z1 - z);
      for (let x = floor.x0; x < floor.x1;) {
        const width = Math.min(paved ? 1.3 + random() * 1.36 : 8, floor.x1 - x);
        place(paved ? (random() < 0.16 ? sandstone : stone) : wood, x + width / 2, floor.top - 0.28,
          z + depth / 2, Math.max(0.02, width - 0.025), 0.56, depth - 0.02);
        x += width;
      }
    }
  }
  const fires: THREE.Vector3[] = [], smoke: THREE.Vector3[] = [], lights: THREE.Vector3[] = [];
  function lamp(x: number, y: number, z: number, size: number, light = false) {
    place(copper, x, y, z, size, size * 0.36, size);
    fires.push(new THREE.Vector3(x, y + 0.17 * size, z));
    if (light) {
      lights.push(new THREE.Vector3(x, y + 0.54 * size, z));
      view.glows.push({ x, y: y + 0.34 * size, z, w: 0.009 });
    }
  }
  // The two tall lanterns and the broken arch frame the direction of travel.
  for (const side of [-1, 1]) {
    const x = side * 4.18;
    place(sandstone, x, 0.3, -4.3, 1.63, 1.1, 1.8);
    for (let row = 0; row < 9; row++) {
      const size = row % 3 === 0 ? 1.3 : 1.13;
      place(row % 4 ? stone : sandstone, x, 0.68 + 0.41 * row, -4.3, size, 0.55, size);
    }
    place(sandstone, x, 4.19, -4.3, 1.78, 0.3, 1.75);
    lamp(x, 4.44, -4.3, 1.22, true);
    place(stone, side * 3.82, 0.18, 1.8, 0.83, 0.75, 0.85);
    lamp(side * 3.82, 0.61, 1.8, 0.7);
  }
  place(arch, 0, 3.62, -4.3, 4.04, 1.99, 2);
  place(arch, 0, 3.72, -4.5, 4.24, 2.08, 1.2);
  place(sandstone, 0, 5.93, -4.56, 1.55, 0.58, 1.03);
  for (const [x, z] of [[-10, -11], [-11, -21], [6.4, -12], [5.9, -18]]) {
    lamp(x, LEVEL + 0.13, z - 0.5, 1, true);
    lamp(x + 0.34, LEVEL + 0.04, z + 0.67, 0.5);
  }
  lamp(SHALLOWS_DROWNED.x - 0.63, LEVEL + 0.12, SHALLOWS_DROWNED.z + 0.26, 0.75);
  for (let i = 0; i < 28; i++) {
    const t = i / 28;
    lamp(-9 - 20 * t + random() * 5, LEVEL + 0.035, -7 - 43 * t + random() * 4, 0.36 + random() * 0.43);
  }
  const ruined = pieces.get('ashGhat0.lo') ?? pieces.get('ashGhat0');
  if (ruined) {
    place(ruined, -14.6, -0.84, -17.1, 1.48, 1.18, 1.6, 0.33);
    place(ruined, 12.5, -0.48, -26.7, 1.63, 1.17, 1.42, 2.32);
  }
  for (let i = 0; i < 33; i++) {
    const side = i % 2 ? 1 : -1;
    place(ashlar, side * (8.7 + random() * 9), 0.16, -8.5 - random() * 28,
      0.72 + random() * 1.4, 0.38 + random(), 0.7 + random(), random() * Math.PI);
  }
  const shrine = pieces.get('ashFarShrineFar');
  if (shrine) {
    place(shrine, -21, -2.75, -37, 1.45, 1.4, 1.45, 0.22);
    place(shrine, 31, -3.1, -65, 2, 1.82, 2, 2.84);
    place(shrine, -35, -3, -64, 1.8, 1.65, 1.8, 0.67);
  }
  for (let i = 0; i < 14; i++) place(stone, -69 + i * 9, -0.72, -66 - random() * 8, 8.6, 3 + random() * 2.8, 6.2);
  for (const x of [-6.8, 8]) {
    place(stone, x, 0.44, -37.2, 1.4, 0.47, 4.6);
    for (const z of [-35.5, -39]) {
      place(bollard, x, 1.05, z, 0.39, 2.2, 0.39, 0, x * 0.014);
      lamp(x - 0.3, 1, z + 0.55, 0.82, true);
    }
  }
  const skiff = pieces.get('boat.lo') ?? pieces.get('boat');
  const hull = GHAT_HULLS.skiff;
  if (skiff) place(skiff, hull.x, hull.y, hull.z, hull.width, hull.height, hull.length, hull.yaw);
  for (const x of [0.74, 7.28]) {
    for (const z of [-42.5, -45.9]) place(bollard, x, 0.62, z, 0.31, 1.58);
    lamp(x, 1.44, -45.9, 0.72, true);
  }
  for (let i = 0; i < 5; i++) place(arch, -11.4, 0.23, -34.5 - i * 0.65, 1.4, 1.14, 0.78, 0, -0.16);
  smoke.push(new THREE.Vector3(-12.1, 0.55, -33.2), new THREE.Vector3(12.2, LEVEL, -43.7));

  for (const [g, transforms] of batch) {
    const mesh = new THREE.InstancedMesh(g, material, transforms.length);
    transforms.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.castShadow = g !== shrine && g !== ruined;
    mesh.receiveShadow = true;
    mesh.customDepthMaterial = DEPTH.inst;
    view.group.add(mesh);
  }
  const flames = makeFires(fires, 2, 0.31, 0.045);
  const mist = makeSmoke(smoke);
  const warm = new THREE.PointLight(0xffa860, 20, 13, 2);
  view.group.add(flames, mist, warm);
  const update = view.update, dispose = view.dispose;
  let stepX = Infinity, stepZ = Infinity, nextRipple = 0;
  view.update = (dt, t, focus) => {
    update(dt, t, focus);
    if (!focus || t < nextRipple) return;
    nextRipple = t + 0.24;
    warm.position.copy(lights.reduce((best, p) =>
      Math.hypot(p.x - focus.x, p.z - focus.z) < Math.hypot(best.x - focus.x, best.z - focus.z) ? p : best));
    if (focus.z > -21 && focus.z < -8 && Math.hypot(stepX - focus.x, stepZ - focus.z) > 0.48) {
      river.ripple(focus.x, focus.z, 0.62, t);
      stepX = focus.x; stepZ = focus.z;
    }
  };
  view.dispose = () => {
    dispose();
    for (const g of owned) g.dispose();
    for (const obj of [flames, mist, river.mesh]) {
      obj.geometry.dispose();
      (obj.material as THREE.Material).dispose();
    }
    material.dispose();
  };
}
