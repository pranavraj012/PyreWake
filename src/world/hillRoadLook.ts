import * as THREE from 'three';
import type { Tier } from '../core/quality.ts';
import { tagMat } from '../foes/ashfields/foeView.ts';
import { makeFires, makeSmoke } from '../render/ambient.ts';
import type { TexSet } from '../render/assets.ts';
import { DEPTH, FOG, surface } from '../render/surface.ts';
import { Water } from '../render/water.ts';
import { groundAt } from './ground.ts';
import { windCloth } from './ashLook.ts';
import { hospiceLife } from './hospiceLife.ts';
import { hospiceStone, wardCurtain } from './hospiceSurfaces.ts';
import { Masonry, type Point } from './masonry.ts';
import { saggingLine } from './ghatWorksites.ts';
import type { Reach } from './reach.ts';
import type { ReachView } from './reachView.ts';
import { weatheredSurface } from './weatheredSurface.ts';
import { rng } from './regions/build.ts';
import { HOSPICE_FERRY, HOSPICE_MOORINGS } from './regions/hillRoad.ts';

/** Red sandstone from the ferry landing to the Waiting House. */
export function dressHillRoad(view: ReachView, tex: TexSet, tier: Tier, pieces: Map<string, THREE.BufferGeometry>, reach: Reach) {
  const shore = reach.id === 'shore-steps', random = rng(shore ? 4086 : 7167);
  const stone = hospiceStone(weatheredSurface(tex, tier, { world: true, ash: 0.12, wet: shore ? 0.16 : 0.04 }), shore);
  const linen = windCloth(surface(tex, tier, { world: true, ash: 0.13, side: THREE.DoubleSide }), 0.50);
  const clothDepth = windCloth(new THREE.MeshDepthMaterial(), 0.50);
  const owned: THREE.BufferGeometry[] = [];
  // The hospice owns the furniture beneath its sleeping actors along with their cots.
  const furniture = new Masonry(tier.name === 'phone', rng(shore ? 841 : 966));
  hospiceLife(furniture, shore);
  const beds = new THREE.Mesh(furniture.geometry(), stone);
  beds.name = shore ? 'Ferry intake and litter' : 'Ward beds and wash bench';
  beds.castShadow = tier.name !== 'phone';
  beds.receiveShadow = true;
  beds.customDepthMaterial = DEPTH.still;
  owned.push(beds.geometry);
  view.group.add(beds);
  const geo = (model: THREE.BufferGeometry, id: number) => { owned.push(model); return tagMat(model, id, 220); };
  const red = geo(new THREE.BoxGeometry(), 67);
  const ash = geo(new THREE.BoxGeometry(), 16);
  const timber = geo(new THREE.BoxGeometry(), 41);
  const cloth = wardCurtain(tier.name === 'phone');
  owned.push(cloth);
  const ink = geo(new THREE.BoxGeometry(), 40);
  const brass = geo(new THREE.BoxGeometry(), 37);

  const bowl = geo(new THREE.LatheGeometry([
    [0,-.5],[.20,-.5],[.22,-.41],[.26,-.33],[.39,.00],[.48,.29],[.50,.43],
    [.50,.49],[.46,.5],[.44,.35],[.37,.09],[.24,-.17],[0,-.20],
  ].map(([r,h]) => new THREE.Vector2(r,h)), tier.name === 'phone' ? 12 : 20), 38);
  const arch = geo(new THREE.TorusGeometry(1, 0.135, 7, 24, Math.PI), 36);
  const dial = geo(new THREE.TorusGeometry(1, 0.04, 6, 32), 38);
  const warp = new THREE.Object3D(), batches = new Map<THREE.BufferGeometry, THREE.Matrix4[]>();
  const backdrops = new Set<THREE.BufferGeometry>();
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
        place(random() < 0.56 ? ash : red, x + width / 2, top - 0.058, z + depth / 2,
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
  // Trees rise from the high strata beyond the hospice walls.
  if (trees) for (const side of [-1, 1]) {
    for (let i = 0; i < (tier.name === 'phone' ? 3 : 5); i++) {
      place(trees, side * (30.2 + random() * 1.7), 4.1, -3.5 - i * 12, 0.83 + random() * 0.49);
    }
  }

  let water: Water | undefined, tide: ((t: number) => void) | undefined;
  if (shore) {
    tablet(-4.8, 0.32, 2.8);
    terrace(7, 12, -22, -17, 2.88, 1);
    // A pilgrim left the fare beside an empty litter, high above the river.
    votive(11.2, 2.88, -19.5, 0.72, true);
    water = new Water(tier, FOG.uMoonDir.value);
    water.u.uT = FOG.uFogP;
    water.line.value = 0.24;
    water.mesh.scale.setScalar(0.23);
    water.mesh.position.z = 45;
    view.group.add(water.mesh);
    const boat = pieces.get('boat.lo') ?? pieces.get('boat');
    const ferry = HOSPICE_FERRY;
    if (boat) {
      const hull = new THREE.Mesh(boat, stone);
      hull.name = 'Hospice ferry';
      hull.position.set(ferry.x, ferry.y, ferry.z);
      hull.scale.set(ferry.width, ferry.height, ferry.length);
      hull.rotation.set(0, ferry.yaw, 0, 'YXZ');
      hull.receiveShadow = hull.castShadow = true;
      hull.customDepthMaterial = DEPTH.still;
      view.group.add(hull);
      const target = new THREE.Vector3();
      const ties = [new THREE.Vector3(0, .94, -2.95), new THREE.Vector3(.67, .53, -1.4)];
      const lines = HOSPICE_MOORINGS.map((post, i) => {
        const fixed = new THREE.Vector3(post.x, .69, post.z);
        const end = hull.localToWorld(ties[i].clone()).sub(fixed);
        const build = new Masonry(tier.name === 'phone', rng(526 + i));
        saggingLine(build, [0, 0, 0], end.toArray() as Point, i === 0 ? .13 : .17);
        const rope = new THREE.Mesh(build.geometry(), stone);
        rope.name = 'Hospice mooring line';
        rope.position.copy(fixed);
        rope.receiveShadow = true;
        owned.push(rope.geometry);
        view.group.add(rope);
        return { rope, fixed, length: end.length(), direction: end.normalize(), tie: ties[i] };
      });
      tide = t => {
        // The keel heaves and rolls gently. Both lines stay fast at the quay and follow the hull at the other end.
        hull.position.y = ferry.y + .022 * Math.sin(t * .83);
        hull.rotation.x = .012 * Math.sin(t * .83 + .5);
        hull.rotation.z = .022 * Math.sin(t * 1.06 + 1.3);
        hull.updateMatrixWorld();
        for (const line of lines) {
          hull.localToWorld(target.copy(line.tie)).sub(line.fixed);
          line.rope.scale.setScalar(target.length() / line.length);
          line.rope.quaternion.setFromUnitVectors(line.direction, target.normalize());
        }
      };
    }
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
      votive(side * 3.5, 2.88, -22.5, 1.13, true);
      smokes.push(new THREE.Vector3(side * 5.1, 3.4, -24.7));
    }
    place(arch, 0, 5.45, -23.45, 4.2, 2.13, 1.95);
    place(red, 0, 7.96, -23.6, 12.3, 0.57, 2.7);
    place(ash, 0, 8.36, -23.66, 12.83, 0.24, 3.05);
    for (const x of [-4.1, 4.1]) place(cloth, x, 7.71, -22.87, 0.8, 1.9, 1);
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
    tablet(6.6, 0, -2.5);
    tablet(3.8, 1.92, -36.5);
    terrace(-12, -7, -36, -30, 1.92, -1);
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
        // Some curtains are drawn along the rail to admit an attendant.
        const gathered = (side < 0 ? i === 0 || i === 3 : i === 2);
        const width = gathered ? .61 : 1.82 - .14 * (i % 2);
        place(cloth, side * (gathered ? 8.18 : 7.45), 3.50, z - 1.18,
          width, gathered ? 1.69 : 1.94, gathered ? 1.35 : .95);
        if (i !== (side < 0 ? 2 : 1)) {
          if (i % 2 === 0) {
            place(ash, side * 7.5, .065, z - 1.5, .81, .13, .72, side * .07);
            votive(side * 7.5, .13, z - 1.5, .60, true);
          } else {
            place(bowl, side * 7.72, .071, z - 1.5, .52, .141, .52);
          }
        }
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
      votive(side * 3.02, 1.92, -39.29, 1.16, true);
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
    for (const x of [-4.9, 4.9]) place(cloth, x, 7.56, -39.98, 1, 2.4, 1, x * 0.025);
  }
  for (const [model, transforms] of batches) {
    const mesh = new THREE.InstancedMesh(model, model === cloth ? linen : stone, transforms.length);
    transforms.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.castShadow = !backdrops.has(model) && (tier.name !== 'phone' || model !== cloth);
    mesh.receiveShadow = true;
    mesh.customDepthMaterial = model === cloth ? clothDepth : DEPTH.inst;
    view.group.add(mesh);
  }
  const flames = makeFires(fires, 2, 0.32, 0.07), smoke = makeSmoke(smokes);
  const warm = new THREE.PointLight(0xffac71, 25, 12.5, 2);
  view.group.add(flames, smoke, warm);
  const update = view.update, dispose = view.dispose;
  view.update = (dt, t, focus) => {
    update(dt, t, focus);
    tide?.(t);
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
    clothDepth.dispose();
    warm.dispose();
  };
}
