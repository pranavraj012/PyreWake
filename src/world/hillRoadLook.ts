import * as THREE from 'three';
import type { Tier } from '../core/quality.ts';
import { tagMat } from '../foes/ashfields/foeView.ts';
import { makeFires, makeSmoke } from '../render/ambient.ts';
import type { TexSet } from '../render/assets.ts';
import { DEPTH, FOG, surface } from '../render/surface.ts';
import { Water } from '../render/water.ts';
import { groundAt } from './ground.ts';
import type { Reach } from './reach.ts';
import type { ReachView } from './reachView.ts';
import { rng } from './regions/build.ts';
import { SICK_BEDS, SICK_COT_HEIGHT } from './regions/hillRoad.ts';

/** Red sandstone from the ferry landing to the Waiting House. */
export function dressHillRoad(view: ReachView, tex: TexSet, tier: Tier, pieces: Map<string, THREE.BufferGeometry>, reach: Reach) {
  const shore = reach.id === 'shore-steps', random = rng(shore ? 4086 : 7167);
  const stone = surface(tex, tier, { world: true, ash: 0.12, wet: shore ? 0.16 : 0.04 });
  const linen = surface(tex, tier, { world: true, ash: 0.16, side: THREE.DoubleSide });
  const owned: THREE.BufferGeometry[] = [];
  const geo = (model: THREE.BufferGeometry, id: number) => { owned.push(model); return tagMat(model, id, 220); };
  const red = geo(new THREE.BoxGeometry(), 36);
  const ash = geo(new THREE.BoxGeometry(), 16);
  const timber = geo(new THREE.BoxGeometry(), 41);
  const cloth = geo(new THREE.PlaneGeometry(), 52);
  const shroud = geo(new THREE.SphereGeometry(1, 10, 6), 39);
  const ink = geo(new THREE.BoxGeometry(), 40);
  const brass = geo(new THREE.BoxGeometry(), 37);
  const rock = geo(new THREE.DodecahedronGeometry(1), 36);
  const bowl = geo(new THREE.CylinderGeometry(0.5, 0.24, 1, 12), 38);
  const arch = geo(new THREE.TorusGeometry(1, 0.135, 7, 24, Math.PI), 36);
  const dial = geo(new THREE.TorusGeometry(1, 0.04, 6, 32), 38);
  const warp = new THREE.Object3D(), batches = new Map<THREE.BufferGeometry, THREE.Matrix4[]>();
  const backdrops = new Set<THREE.BufferGeometry>([rock]);
  function place(model: THREE.BufferGeometry, x: number, y: number, z: number, width: number, height = width, depth = width, yaw = 0, roll = 0) {
    warp.position.set(x, y, z); warp.scale.set(width, height, depth); warp.rotation.set(0, yaw, roll, 'YXZ'); warp.updateMatrix();
    const list = batches.get(model) ?? [];
    list.push(warp.matrix.clone());
    batches.set(model, list);
  }
  for (const slab of reach.ground) {
    if (slab.kind !== 'box') continue;
    const { x0, x1, z0, z1, top } = slab;
    place(red, (x0 + x1) / 2, top - 0.82, (z0 + z1) / 2, x1 - x0, 1.47, z1 - z0);
    for (let z = z0; z < z1 - 0.001;) {
      const depth = Math.min(1.5, z1 - z);
      for (let x = x0; x < x1 - 0.001;) {
        const width = Math.min(1.22 + random() * 1.76, x1 - x);
        place(random() < 0.26 ? ash : red, x + width / 2, top - 0.058, z + depth / 2,
          Math.max(0.01, width - 0.024), 0.116, Math.max(0.01, depth - 0.026));
        x += width;
      }
      z += depth;
    }
  }

  const fires: THREE.Vector3[] = [], smokes: THREE.Vector3[] = [], lights: THREE.Vector3[] = [];
  function votive(x: number, y: number, z: number, scale: number, nearLight = false) {
    place(bowl, x, y + 0.12 * scale, z, scale, 0.25 * scale, scale);
    fires.push(new THREE.Vector3(x, y + 0.29 * scale, z));
    if (!nearLight) return;
    lights.push(new THREE.Vector3(x, y + 0.6 * scale, z));
    view.glows.push({ x, y: y + 0.6 * scale, z, w: 0.012 });
  }
  function pier(x: number, y: number, z: number, height: number, width = 1.05) {
    place(ash, x, y + 0.19, z, width + 0.5, 0.38, width + 0.4);
    let row = 0;
    for (let base = 0.38; base < height - 0.22; base += 0.41) {
      const size = row % 5 === 0 ? width + 0.16 : width;
      place(row % 5 ? red : ash, x, y + base + 0.204, z, size, 0.398, size, row % 2 ? 0.02 : -0.02);
      row++;
    }
    place(red, x, y + height - 0.18, z, width + 0.37, 0.36, width + 0.37);
  }
  function cot(x: number, z: number, y = 0, covered = false) {
    for (const dx of [-0.4, 0.4]) {
      for (const dz of [-0.9, 0.9]) place(timber, x + dx, y + 0.24, z + dz, 0.085, 0.48, 0.087);
      place(timber, x + dx, y + 0.41, z, 0.09, 0.09, 1.92);
    }
    for (const dz of [-0.91, 0.91]) place(timber, x, y + 0.41, z + dz, 0.84, 0.08, 0.09);
    place(ash, x, y + SICK_COT_HEIGHT - 0.025, z, 0.75, 0.05, 1.78);
    if (covered) {
      place(shroud, x, y + 0.52, z + 0.05, 0.34, 0.21, 0.77);
      place(shroud, x, y + 0.55, z - 0.62, 0.19, 0.17, 0.2);
    }
  }
  function tablet(x: number, y: number, z: number) {
    place(red, x, y + 0.18, z - 0.3, 1.15, 0.36, 0.85);
    place(ash, x, y + 0.95, z - 0.42, 0.94, 1.34, 0.22, 0, -0.035);
    for (let i = 0; i < 7; i++) place(ink, x - 0.29 + i * 0.095, y + 1.16, z - 0.299, 0.025, 0.24 - (i % 3) * 0.03, 0.01);
    for (let row = 0; row < 3; row++) place(ink, x - 0.04, y + 0.87 - row * 0.14, z - 0.299, 0.52 - row * 0.09, 0.023, 0.01);
  }
  function terrace(x0: number, x1: number, z0: number, z1: number, y: number, side: number) {
    const outside = side > 0 ? x1 : x0;
    for (const z of [z0, z1]) {
      place(red, (x0 + x1) / 2, y + 0.31, z, x1 - x0, 0.62, 0.24);
      place(ash, (x0 + x1) / 2, y + 0.68, z, x1 - x0, 0.12, 0.32);
    }
    place(red, outside, y + 0.31, (z0 + z1) / 2, 0.24, 0.62, z1 - z0);
    place(ash, outside, y + 0.68, (z0 + z1) / 2, 0.32, 0.12, z1 - z0);
    for (const z of [z0 + 0.45, z1 - 0.45]) votive(outside - side * 0.35, y + 0.75, z, 0.6);
  }
  const trees = pieces.get('ashTree0Far') ?? pieces.get('ashTree0.lo');
  if (trees) backdrops.add(trees);
  for (const side of [-1, 1]) {
    for (let row = 0; row < 9; row++) {
      const z = (shore ? 7 : 4) - row * 7 + random() * 2;
      const x = side * (shore ? 14.7 : 16.5);
      const height = (shore ? 1.5 : 3.4) + row * 1.03 + random() * 1.4;
      place(rock, x, height * 0.1 - 0.4, z, 5 + random() * 2.4, height, 5.6, random() * Math.PI, side * 0.1);
      place(rock, x + side * 6.5, height * 0.25, z - 2, 6.8, height + 2.1, 7.8, random() * Math.PI, -side * 0.15);
      if (trees && row % 2 === 0) place(trees, x + side * 3.8, height * 0.91, z + 2, 0.7 + random() * 0.8);
    }
  }

  let water: Water | undefined;
  if (shore) {
    tablet(-4.8, 0.32, 2.8);
    terrace(7, 12, -22, -17, 2.88, 1);
    // A pilgrim left the fare beside an empty litter, high above the river.
    cot(10.4, -20.8, 2.88);
    votive(11.2, 2.88, -19.5, 0.72, true);
    place(cloth, 10.45, 3.65, -21.1, 0.82, 1.1, 1, 0.3, 0.08);
    water = new Water(tier, FOG.uMoonDir.value);
    water.u.uT = FOG.uFogP;
    water.line.value = 0.24;
    water.mesh.scale.setScalar(0.23);
    water.mesh.position.z = 45;
    view.group.add(water.mesh);
    const boat = pieces.get('boat.lo') ?? pieces.get('boat');
    if (boat) place(boat, 4.85, -0.1, 12, 1.35, 1.12, 1.3, 0.22);
    for (const side of [-1, 1]) {
      for (let step = 0; step < 8; step++) {
        const x = side * 4.5, z = -4.75 - step * 1.5;
        const y = groundAt(reach, 0, z) ?? 0;
        place(red, x, y - 0.35, z, 1.16, 1.8, 1.48);
        place(ash, x, y + 0.66, z, 1.27, 0.23, 1.47);
        if (step % 3 === 0) votive(x, y + 0.81, z, 0.69, true);
      }
      pier(side * 4.1, 2.88, -23.4, 4.25, 1.15);
      place(ash, side * 5.5, 5, -23.45, 2.3, 4.2, 0.9);
      votive(side * 3.5, 3.3, -22.5, 1.13, true);
      smokes.push(new THREE.Vector3(side * 5.1, 3.4, -24.7));
    }
    place(arch, 0, 5.45, -23.45, 4.2, 2.13, 1.95);
    place(red, 0, 7.96, -23.6, 12.3, 0.57, 2.7);
    place(ash, 0, 8.36, -23.66, 12.83, 0.24, 3.05);
    for (const x of [-4.1, 4.1]) place(cloth, x, 6.76, -22.87, 0.8, 1.9, 1, 0, x * 0.024);
    // The same handless dial crowns the distant house: a landmark before the first step.
    for (const side of [-1, 1]) {
      pier(side * 6.8, 2.88, -38, 10.4, 1.9);
      place(red, side * 4.6, 7.4, -39.1, 4.3, 8.9, 2);
      place(ink, side * 4.6, 8.0, -37.99, 1.2, 4.2, 0.14);
    }
    place(red, 0, 11.4, -38.7, 14.6, 0.65, 3);
    place(ash, 0, 11.85, -38.7, 15.2, 0.26, 3.3);
    place(red, 0, 13.25, -38.5, 4.3, 2.6, 2);
    place(dial, 0, 13.3, -37.42, 1.06, 1.06, 1);
    place(ash, 0, 14.7, -38.5, 4.8, 0.3, 2.4);
  } else {
    for (const b of SICK_BEDS) cot(b.x, b.z, 0, !b.sleeper);
    tablet(6.6, 0, -2.5);
    tablet(3.8, 1.92, -36.5);
    terrace(-12, -7, -36, -30, 1.92, -1);
    cot(-10.4, -34.2, 1.92, true);
    votive(-11.0, 1.92, -32.7, 0.76, true);
    // Seven empty vessels lead the eye to the gate; no bell or struck metal.
    for (let i = 0; i < 7; i++) {
      const z = -28.1 - i * 1.55;
      place(brass, 0, 1.929, z, 3.8 + i * 0.2, 0.014, 0.048);
    }
    for (const [x, z] of [[7.1, -10.8], [8.2, -11.3], [7.8, -10.5]]) place(bowl, x, 0.16, z, 0.52, 0.24, 0.52);
    for (const side of [-1, 1]) {
      const x = side * 9.45;
      for (let i = 0; i < 4; i++) {
        const z = -2.7 - i * 4.15;
        pier(x, 0, z, 4.15, 0.7);
        pier(x, 0, z - 3.85, 4.15, 0.7);
        place(arch, x + side * 0.55, 2.75, z - 1.92, 1.96, 1.2, 0.75, -side * Math.PI / 2);
        place(red, x + side * 0.9, 4.4, z - 1.92, 1.95, 0.52, 4.47);
        place(timber, side * 7.5, 3.52, z - 1.2, 2.6, 0.085, 0.075);
        place(cloth, side * 7.75, 2.7, z - 1.3, 1.3, 1.64, 1, side * 0.15, -side * 0.16);
        place(timber, side * 8.3, 2.91, z - 1.25, 0.025, 1.15, 0.025);
        place(bowl, side * 8.3, 2.29, z - 1.25, 0.62, 0.22, 0.62);
        votive(side * 7.5, 0.24, z - 1.5, 0.62, i % 2 === 0);
      }
      for (let step = 0; step < 6; step++) {
        const z = -18.75 - step * 1.5, y = groundAt(reach, 0, z) ?? 0;
        place(red, side * 4.45, y - 0.17, z, 1.04, 1.09, 1.49);
        place(ash, side * 4.45, y + 0.44, z, 1.23, 0.15, 1.48);
        if (step % 2 === 0) votive(side * 4.45, y + 0.55, z, 0.69, true);
      }
      pier(side * 4.95, 1.92, -34.8, 4.25, 1.15);
      votive(side * 4.95, 6.18, -34.8, 0.98, true);
      pier(side * 3.35, 1.92, -40.25, 5.65, 1.26);
      pier(side * 6.4, 1.92, -40.75, 7.4, 1.5);
      place(red, side * 5.25, 4.55, -41.45, 4.46, 5.26, 1.2);
      place(ash, side * 5.27, 4.63, -40.72, 0.85, 2.42, 0.26);
      place(red, side * 8.06, 4.14, -42.5, 3.03, 4.7, 3.8);
      smokes.push(new THREE.Vector3(side * 8.3, 0.25, -5.2), new THREE.Vector3(side * 8.4, 0.3, -13.5));
      smokes.push(new THREE.Vector3(side * 3.85, 2.04, -39.25));
      votive(side * 3.02, 2.38, -39.29, 1.16, true);
    }
    // A handless clock marks the entrance across the ward.
    place(arch, 0, 4.04, -40.65, 3.32, 2.92, 2.25);
    place(arch, 0, 4.06, -40.84, 2.99, 2.65, 1.3);
    place(ash, 0, 4.45, -43.85, 6.12, 5.05, 0.7);
    place(red, 0, 7.33, -41.1, 13.9, 0.67, 2.35);
    place(ash, 0, 7.85, -41.18, 14.6, 0.3, 2.74);
    place(red, 0, 9.15, -41.24, 3.44, 2.43, 1.9);
    place(ash, 0, 10.52, -41.32, 4, 0.29, 2.26);
    place(dial, 0, 9.21, -40.24, 1.08, 1.08, 1);
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6;
      place(ash, 0.85 * Math.sin(angle), 9.21 + 0.85 * Math.cos(angle), -40.23, 0.065, 0.18, 0.09, 0, -angle);
    }
    for (const x of [-4.9, 4.9]) place(cloth, x, 6.36, -39.98, 1, 2.4, 1, x * 0.025, x * 0.012);
  }
  let windLinen: THREE.InstancedMesh | undefined;
  for (const [model, transforms] of batches) {
    const mesh = new THREE.InstancedMesh(model, model === cloth ? linen : stone, transforms.length);
    transforms.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.castShadow = !backdrops.has(model) && (tier.name !== 'phone' || model !== cloth);
    mesh.receiveShadow = true;
    mesh.customDepthMaterial = DEPTH.inst;
    if (model === cloth) { windLinen = mesh; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
    view.group.add(mesh);
  }
  const flames = makeFires(fires, 2, 0.32, 0.07), smoke = makeSmoke(smokes);
  const warm = new THREE.PointLight(0xffac71, 25, 12.5, 2);
  view.group.add(flames, smoke, warm);
  const update = view.update, dispose = view.dispose;
  view.update = (dt, t, focus) => {
    update(dt, t, focus);
    if (windLinen) {
      const rests = batches.get(cloth)!;
      for (let i = 0; i < rests.length; i++) {
        rests[i].decompose(warp.position, warp.quaternion, warp.scale);
        // Keep the top edge tied; only the hanging end catches the draught.
        const sway = Math.sin(t * 0.9 + i * 2.3) * 0.045;
        warp.rotateZ(sway);
        warp.position.x += Math.sin(sway) * warp.scale.y * 0.5;
        warp.updateMatrix(); windLinen.setMatrixAt(i, warp.matrix);
      }
      windLinen.instanceMatrix.needsUpdate = true;
    }
    if (!focus) return;
    let distance = Infinity;
    for (const p of lights) {
      const d = (focus.x - p.x) ** 2 + (focus.z - p.z) ** 2;
      if (d >= distance) continue;
      warm.position.copy(p);
      distance = d;
    }
  };
  view.dispose = () => {
    dispose();
    for (const model of owned) model.dispose();
    for (const object of [flames, smoke, water?.mesh]) {
      object?.geometry.dispose();
      (object?.material as THREE.Material | undefined)?.dispose();
    }
    stone.dispose();
    linen.dispose();
  };
}
