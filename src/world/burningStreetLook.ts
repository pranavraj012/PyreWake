import * as THREE from 'three';
import type { Tier } from '../core/quality.ts';
import type { TexSet } from '../render/assets.ts';
import { makeFires, makeSmoke } from '../render/ambient.ts';
import { DEPTH, surface } from '../render/surface.ts';
import { tagMat } from '../foes/ashfields/foeView.ts';
import type { ReachView } from './reachView.ts';
import type { Reach } from './reach.ts';
import { rng } from './regions/build.ts';

/** One city, three compositions: the gate, the market and the processional square. */
export function dressBurningStreet(view: ReachView, tex: TexSet, tier: Tier, _pieces: Map<string, THREE.BufferGeometry>, reach: Reach): void {
  const market = reach.id === 'cloth-market', rise = reach.id === 'procession-rise';
  const random = rng(market ? 8822 : rise ? 9918 : 7813);
  const stone = surface(tex, tier, { world: true, ash: 0.18, wet: 0.04 });
  const clothMat = surface(tex, tier, { world: true, ash: 0.12, side: THREE.DoubleSide });
  const owned: THREE.BufferGeometry[] = [];
  const geo = (g: THREE.BufferGeometry, id: number) => { owned.push(g); return tagMat(g, id, 220); };
  const brick = geo(new THREE.BoxGeometry(), 36), flagstone = geo(new THREE.BoxGeometry(), 16);
  const char = geo(new THREE.BoxGeometry(), 19), iron = geo(new THREE.BoxGeometry(), 45);
  const red = geo(new THREE.PlaneGeometry(), 6), linen = geo(new THREE.PlaneGeometry(), 52);
  const shroud = geo(new THREE.SphereGeometry(1, 10, 6), 39), wheel = geo(new THREE.TorusGeometry(0.65, 0.10, 5, 14), 41);
  const bowl = geo(new THREE.CylinderGeometry(0.5, 0.28, 0.22, 10), 38);
  const arch = geo(new THREE.TorusGeometry(1, 0.12, 6, 24, Math.PI), 36);
  const matrices = new Map<THREE.BufferGeometry, THREE.Matrix4[]>(), dummy = new THREE.Object3D();
  function put(g: THREE.BufferGeometry, x: number, y: number, z: number, sx: number, sy = sx, sz = sx, yaw = 0, roll = 0) {
    dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz); dummy.rotation.set(0, yaw, roll, 'YXZ'); dummy.updateMatrix();
    const batch = matrices.get(g) ?? []; batch.push(dummy.matrix.clone()); matrices.set(g, batch);
  }
  const fires: THREE.Vector3[] = [], smokeAt: THREE.Vector3[] = [], lights: THREE.Vector3[] = [];
  function flame(x: number, y: number, z: number, light = false) {
    fires.push(new THREE.Vector3(x, y, z));
    if (light) { lights.push(new THREE.Vector3(x, y + 0.4, z)); view.glows.push({ x, y: y + 0.4, z, w: 0.012 }); }
  }
  function brazier(x: number, y: number, z: number) {
    put(brick, x, y + 0.34, z, 0.9, 0.68, 0.9); put(bowl, x, y + 0.79, z, 1.25); flame(x, y + 0.93, z, true);
  }
  function standard(x: number, y: number, z: number, height: number, torn = false) {
    put(char, x, y + height / 2, z, 0.13, height, 0.13);
    put(iron, x + 0.6, y + height - 0.15, z, 1.5, 0.07, 0.08);
    put(red, x + 0.62, y + height - 1.65, z, 1.2, 2.8, 1, 0.06, -0.04);
    put(linen, x + 0.62, y + height - 1.45, z + 0.012, 0.13, 2.3, 1);
    if (torn) put(linen, x + 0.25, y + height - 2.5, z + 0.02, 0.28, 1.2, 1, 0, 0.15);
  }
  function tablet(x: number, z: number) {
    put(brick, x, 0.16, z - 0.35, 1.2, 0.32, 0.9);
    put(flagstone, x, 1.05, z - 0.45, 1.0, 1.5, 0.2);
    for (let i = 0; i < 5; i++) put(char, x - 0.04, 1.53 - i * 0.21, z - 0.335, 0.62 - i * 0.07, 0.035, 0.02);
  }
  function bier(x: number, y: number, z: number, covered = true) {
    put(char, x, y + 0.56, z, 1.25, 0.15, 2.8);
    for (const dx of [-0.48, 0.48]) {
      put(char, x + dx, y + 0.68, z, 0.1, 0.1, 4.1);
      for (const dz of [-1.05, 1.05]) put(char, x + dx, y + 0.25, z + dz, 0.11, 0.5, 0.11);
    }
    if (covered) { put(shroud, x, y + 0.7, z, 0.42, 0.28, 1.12); put(shroud, x, y + 0.81, z - 0.85, 0.22, 0.19, 0.25); }
  }
  // The paving is authored over the collision slabs, including the market's walkable steps.
  for (const slab of reach.ground) {
    if (slab.kind !== 'box') continue;
    put(brick, (slab.x0 + slab.x1) / 2, slab.top - 0.52, (slab.z0 + slab.z1) / 2, slab.x1 - slab.x0, 1, slab.z1 - slab.z0);
    for (let z = slab.z0; z < slab.z1 - 0.01; z += 2.0) {
      for (let x = slab.x0; x < slab.x1 - 0.01; x += 2.0) {
        const w = Math.min(2, slab.x1 - x), d = Math.min(2, slab.z1 - z);
        put(random() > 0.16 ? flagstone : brick, x + w / 2, slab.top - 0.025, z + d / 2, w - 0.035, 0.05, d - 0.035);
      }
    }
  }
  const sideX = market ? [-15, 20] : rise ? [-16.2, 16.2] : [-11.3, 11.3];
  for (const [side, x] of sideX.entries()) {
    const inward = side ? -1 : 1;
    for (let row = 0; row < 8; row++) {
      const z = 6 - row * 7.6, h = 6.1 + random() * 3.4, front = x + inward * 2.1;
      // Leave the return alley mouth clear; the city continues behind its lower walls.
      if (side === 0 && ((!market && !rise && row === 0) || (rise && (row === 2 || row === 3)))) continue;
      put(brick, x, h / 2, z, 4.2, h, 6.9);
      put(char, front + inward * 0.03, 2.0, z, 0.13, 3.8, 2.65);
      put(iron, front + inward * 0.11, 2.5, z, 0.12, 0.13, 2.78);
      for (const dz of [-2.25, 2.25]) {
        put(char, front, h * 0.54, z + dz, 0.25, h + 0.4, 0.22, 0, (random() - 0.5) * 0.06);
        put(flagstone, front + inward * 0.04, h * 0.57, z + dz * 0.75, 0.18, 1.9, 1.4);
        put(char, front + inward * 0.15, h * 0.57, z + dz * 0.75, 0.12, 1.5, 1.12);
        if ((row + side) % 3 !== 0) flame(front + inward * 0.3, h * 0.57 - 0.65, z + dz * 0.75);
      }
      put(char, front + inward * 0.5, 3.5, z, 1.6, 0.18, 6.8);
      put(char, x, h + 0.15, z, 4.6, 0.32, 7.2, 0, (row % 3 - 1) * 0.02);
      for (let k = 0; k < 5; k++) put(char, front + inward * 0.45, 4.2, z - 2.5 + k * 1.25, 0.09, 1.25, 0.09);
      put(char, front + inward * 0.45, 4.8, z, 0.1, 0.1, 6.5);
      if (row % 2 === 0) {
        standard(front + inward * 0.55, 0, z - 2.4, 5.3 + row * 0.08, true);
        smokeAt.push(new THREE.Vector3(x, h * 0.7, z));
      }
      // Window rows and roof profiles deepen the city beyond the first facade.
      put(char, x - inward * 5.2, h * 0.6, z - 1.5, 6, h * 1.2, 7.4);
      put(brick, x - inward * 8.2, h * 0.8, z - 2.7, 4.6, h * 1.6, 5.4);
    }
  }
  for (const x of market ? [-10.8, 10.8] : rise ? [-11.3, 11.3] : [-6.8, 6.8]) {
    for (const z of [-4, -20, -43]) brazier(x, 0, z);
  }
  // A burning arch is the distant destination in all three reaches.
  const gateZ = rise ? -55.8 : market ? -62 : -57;
  for (const side of [-1, 1]) {
    put(brick, side * 5.8, 4.7, gateZ, 2.1, 9.4, 2.4);
    put(flagstone, side * 5.8, 9.5, gateZ, 2.7, 0.5, 3.0);
    put(char, side * 9.1, 6.2, gateZ - 2.0, 4.5, 12.4, 5);
    put(brick, side * 9.1, 12.7, gateZ - 2.0, 5, 0.6, 5.5);
    flame(side * 5.8, 9.8, gateZ, true); standard(side * 4.45, 0, gateZ + 0.7, 7.4);
    smokeAt.push(new THREE.Vector3(side * 6, 10.3, gateZ));
  }
  put(arch, 0, 5.2, gateZ, 5.8, 4.2, 2.4);
  put(char, 0, 10.0, gateZ, 14.2, 0.8, 3.0);
  for (let i = -2; i <= 2; i++) flame(i * 2.1, 10.4, gateZ);
  if (!market && !rise) {
    tablet(-5.5, 8);
    // Empty cart, its dropped purse visible from the road.
    put(char, -6.2, 0.8, -22.8, 2.3, 0.18, 2.2);
    for (const x of [-7.3, -5.1]) put(wheel, x, 0.65, -22.9, 1, 1, 1, Math.PI / 2);
    put(char, -6.2, 1.3, -23.7, 2.3, 0.85, 0.12, 0, 0.08);
    for (const z of [0.2, 7.8]) { put(brick, -11, 1.5, z, 1.3, 3, 0.5); flame(-11, 3.05, z); }
    put(char, -11, 3.3, 4, 0.6, 0.4, 8.5);
  } else if (market) {
    tablet(-8.6, -5.5);
    // The collapsed awning makes two flanks; its footprint is a real blocker.
    put(char, 0, 0.45, -29, 5.2, 0.9, 4);
    put(linen, 0, 1.1, -28.1, 5.5, 2.2, 1, 0, 0.12);
    for (const x of [-10, 10]) { put(char, x, 2.8, -19, 0.32, 5.6, 0.32); standard(x, 0, -20.8, 5.4); }
    // Raised flanking arcade; the two stair flights remain clear.
    for (let z = -18; z >= -34; z -= 4) {
      put(char, 17.1, 3.2, z, 0.28, 4.0, 0.28);
      put(char, 14.5, 5.2, z, 5.8, 0.22, 0.22);
      put(linen, 17.1, 3.8, z - 1.5, 2.8, 1.8, 1, Math.PI / 2, 0.04);
    }
    put(char, 14.5, 5.3, -26, 5.8, 0.12, 17.5);
    for (const z of [-35, -44]) { put(char, -10.6, 0.7, z, 1.0, 1.4, 3.4); put(bowl, -10.4, 1.5, z, 0.7); }
    bier(14.8, 1.2, -29.5, false);
  } else {
    tablet(-8, -5); bier(9.5, 0, -42); bier(-11.4, 0, -35, false);
    for (const x of [-8.4, 8.4]) for (const z of [-22, -32, -45]) standard(x, 0, z, 6.4, true);
    // Processional paving makes the Herald's lanes legible before his first call.
    for (const x of [-4.5, 0, 4.5]) put(brick, x, 0.012, -33, 0.10, 0.012, 24);
    for (const z of [-7.3, -16.7]) put(char, -18, 2.8, z, 8, 5.6, 0.28);
    flame(-17.2, 0.15, -16.1, true);
  }
  const winds: { mesh: THREE.InstancedMesh; rests: THREE.Matrix4[] }[] = [];
  for (const [g, transforms] of matrices) {
    const cloth = g === red || g === linen;
    const mesh = new THREE.InstancedMesh(g, cloth ? clothMat : stone, transforms.length);
    transforms.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.castShadow = !cloth || tier.name !== 'phone'; mesh.receiveShadow = true; mesh.customDepthMaterial = DEPTH.inst;
    if (cloth) { mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); winds.push({ mesh, rests: transforms }); }
    view.group.add(mesh);
  }
  const flames = makeFires(fires, tier.name === 'phone' ? 2 : 3, 0.75, 0.13), smoke = makeSmoke(smokeAt);
  const warm = new THREE.PointLight(0xff7b37, 26, 15, 2);
  view.group.add(flames, smoke, warm);
  const update = view.update, dispose = view.dispose;
  view.update = (dt, t, focus) => {
    update(dt, t, focus);
    for (const { mesh, rests } of winds) {
      for (let i = 0; i < rests.length; i++) {
        rests[i].decompose(dummy.position, dummy.quaternion, dummy.scale);
        const sway = Math.sin(t * 1.3 + i * 2.1) * 0.055;
        dummy.rotateZ(sway); dummy.position.x += Math.sin(sway) * dummy.scale.y / 2;
        dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (focus) {
      let distance = Infinity;
      for (const p of lights) { const d = (p.x - focus.x) ** 2 + (p.z - focus.z) ** 2; if (d < distance) { distance = d; warm.position.copy(p); } }
    }
  };
  view.dispose = () => {
    dispose(); for (const g of owned) g.dispose();
    for (const mesh of [flames, smoke]) { mesh.geometry.dispose(); mesh.material.dispose(); }
    stone.dispose(); clothMat.dispose(); warm.dispose();
  };
}
