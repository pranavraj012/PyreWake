import * as THREE from 'three';
import type { Tier } from '../core/quality.ts';
import { tagMat } from '../foes/ashfields/foeView.ts';
import { makeFires, makeSmoke } from '../render/ambient.ts';
import type { TexSet } from '../render/assets.ts';
import { DEPTH, FOG, surface } from '../render/surface.ts';
import { LEVEL, Water } from '../render/water.ts';
import type { ReachView } from './reachView.ts';
import { rng } from './regions/build.ts';
import { TOLL_GROUND } from './regions/ghats.ts';
import { GHAT_HULLS, hullPoint } from './ghatWorksites.ts';

/** The tollhouse is built around a fare coin. Its square eye is the road to the ferry. */
export function dressTollQuay(view: ReachView, tex: TexSet, tier: Tier, pieces: Map<string, THREE.BufferGeometry>) {
  const { group } = view;
  const water = new Water(tier, FOG.uMoonDir.value);
  water.u.uT = FOG.uFogP;
  water.line.value = 0.12;
  group.add(water.mesh);
  const random = rng(4093);
  const masonry = surface(tex, tier, { world: true, wet: 0.38, ash: 0.03 });
  const gilt = surface(tex, tier, { world: true, wet: 0.25 });
  gilt.emissive.setRGB(0.013, 0.006, 0.002);
  const sail = surface(tex, tier, { world: true, side: THREE.DoubleSide });
  sail.emissive.setRGB(0.056, 0.012, 0.002);
  const owned: THREE.BufferGeometry[] = [];
  const geometry = (source: THREE.BufferGeometry, mat: number) => {
    owned.push(source);
    return tagMat(source, mat);
  };
  const stone = geometry(new THREE.BoxGeometry(), 16);
  const trim = geometry(new THREE.BoxGeometry(), 36);
  const timber = geometry(new THREE.BoxGeometry(), 24);
  const column = geometry(new THREE.CylinderGeometry(0.42, 0.54, 1, 10), 16);
  const brass = geometry(new THREE.CylinderGeometry(0.5, 0.5, 1, 12).rotateX(Math.PI / 2), 38);
  const bowl = geometry(new THREE.CylinderGeometry(0.5, 0.28, 1, 12), 38);
  const disc = new THREE.Shape();
  disc.absarc(0, 0, 4.08, 0, Math.PI * 2, false);
  const eye = new THREE.Path();
  eye.moveTo(-2.22, -2.95); eye.lineTo(-2.22, 0.98); eye.lineTo(2.22, 0.98);
  eye.lineTo(2.22, -2.95); eye.closePath();
  disc.holes.push(eye);
  const coin = geometry(new THREE.ExtrudeGeometry(disc, { depth: 0.16, bevelSize: 0.12, bevelThickness: 0.10, bevelSegments: 1, curveSegments: 20 }), 29);
  const border = geometry(new THREE.TorusGeometry(3.94, 0.062, 5, 56), 38);
  const roof = geometry(new THREE.PlaneGeometry(8, 4, 12, 9).rotateX(-Math.PI / 2), 6);
  const roofPoints = roof.getAttribute('position');
  const canopyRise = (x: number, z: number) => .99 * Math.cos(z * Math.PI / 4) + Math.sin(x * 2.7) * .07;
  for (let i = 0; i < roofPoints.count; i++) {
    roofPoints.setY(i, canopyRise(roofPoints.getX(i), roofPoints.getZ(i)));
  }
  roof.computeVertexNormals();
  const copies = new Map<THREE.BufferGeometry, THREE.Matrix4[]>();
  const cursor = new THREE.Object3D();
  function place(shape: THREE.BufferGeometry, x: number, y: number, z: number, w: number, h = w, d = w, yaw = 0, tilt = 0) {
    cursor.position.set(x, y, z);
    cursor.scale.set(w, h, d);
    cursor.rotation.set(0, yaw, tilt, 'YXZ');
    cursor.updateMatrix();
    const transforms = copies.get(shape) ?? [];
    transforms.push(cursor.matrix.clone());
    copies.set(shape, transforms);
  }
  for (const floor of TOLL_GROUND) {
    if (floor.z0 < -31) {
      for (let z = -41.78; z < -31; z += 0.46) place(timber, 4, floor.top - 0.14, z, 6, 0.28, 0.43);
      continue;
    }
    for (let z = floor.z0; z < floor.z1; z += 1.5) {
      const depth = Math.min(1.5, floor.z1 - z);
      for (let x = floor.x0; x < floor.x1;) {
        const width = Math.min(1.3 + random() * 1.8, floor.x1 - x);
        place(random() < 0.29 ? trim : stone, x + width / 2, floor.top - 0.3, z + depth / 2,
          Math.max(0.01, width - 0.022), 0.6, depth - 0.021);
        x += width;
      }
    }
  }
  const fires: THREE.Vector3[] = [], smoke: THREE.Vector3[] = [], lights: THREE.Vector3[] = [];
  function lamp(x: number, y: number, z: number, size: number, castsLight = false) {
    place(bowl, x, y, z, size, size * 0.29, size);
    fires.push(new THREE.Vector3(x, y + size * 0.19, z));
    if (castsLight) {
      lights.push(new THREE.Vector3(x, y + 0.62 * size, z));
      view.glows.push({ x, y: y + size * 0.45, z, w: 0.012 });
    }
  }
  for (const side of [-1, 1]) {
    const x = side * 5.28;
    place(stone, x, 0.51, -15.15, 5.7, 0.39, 2.74);
    place(trim, x, 1.3, -15.15, 5.2, 1.32, 2.27);
    place(stone, x, 2.83, -15.37, 4.5, 1.94, 2.05);
    place(trim, x, 4.31, -15.29, 4.4, 1.13, 2.24);
    place(stone, x, 5.04, -15.22, 5.32, 0.37, 2.9);
    place(stone, x, 5.42, -15.22, 4.72, 0.4, 2.42);
    place(column, side * 4.5, 1.36, -13.5, 0.9, 2.04, 0.9);
    place(trim, side * 4.5, 2.41, -13.5, 1.2, 0.21, 1.12);
    lamp(side * 4.5, 2.64, -13.5, 1.16, true);
    lamp(side * 2.37, 0.55, -14.14, 0.58);
    lamp(side * 8.7, 0.53, -7.1, 0.72, true);
    for (const z of [-19.4, -24.1, -28.6]) lamp(side * 8.3, 0.56, z, 0.64);
  }
  place(coin, 0, 3.28, -13.72, 1);
  place(border, 0, 3.28, -13.44, 1);
  const ticks = tier.name === 'phone' ? 27 : 39;
  for (let i = 0; i < ticks; i++) {
    const a = -.69 + i / (ticks - 1) * (Math.PI + 1.38), major = i % 3 === 0;
    place(brass, Math.cos(a) * 3.46, 3.28 + Math.sin(a) * 3.46, -13.42,
      major ? .29 : .13, major ? .45 : .22, .13, 0, a - Math.PI / 2);
  }
  // Raised rails and a riveted lintel mark the square aperture even when the bronze is backlit.
  for (const side of [-1, 1]) {
    place(timber, side * 2.33, 2.4, -13.42, .19, 3.94, .17);
    for (let i = 0; i < 4; i++) place(brass, side * 2.53, 2.03 + i * .58, -13.37, .20, .2, .13);
  }
  place(timber, 0, 4.39, -13.43, 4.85, .28, .19);
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * .41, y = 4.99 + .39 * Math.sin(i * Math.PI / 6);
    place(brass, x, y, -13.39, .12, .67 - Math.abs(i - 3) * .12, .19, 0, x * -.16);
  }
  place(trim, 0, 0.34, -13.45, 4.42, 0.13, 0.78);
  for (const x of [-6.8, 7.6]) {
    const z = x < 0 ? -26.5 : -24.5;
    place(stone, x, 0.54, z, 1.7, 0.45, 1.7);
    place(column, x, 1.32, z, 1.37, 1.45, 1.37);
    lamp(x, 2.06, z, 1.01, true);
    for (let i = 0; i < 15; i++) {
      const a = random() * Math.PI * 2, r = 0.57 + random() * 0.65;
      place(brass, x + Math.cos(a) * r, 0.35 + random() * 0.1, z + Math.sin(a) * r, 0.14, 0.14, 0.044, a, 0.35);
    }
  }
  const ferry = pieces.get('boat.lo') ?? pieces.get('boat');
  const hull = GHAT_HULLS.ferry;
  if (ferry) place(ferry, hull.x, hull.y, hull.z, hull.width, hull.height, hull.length, hull.yaw);
  const canopy = { y: 3.15, length: .94, width: .85 };
  place(roof, hull.x, canopy.y, hull.z, canopy.length, 1, canopy.width, hull.yaw + Math.PI / 2);
  for (const side of [-.55, .55]) for (const fore of [-1.38, 1.32]) {
    const [x, y, z] = hullPoint(hull, [side, .5, fore]);
    const top = canopy.y + canopyRise(-fore * hull.length / canopy.length, side * hull.width / canopy.width) - .012;
    place(timber, x, (top + y) / 2, z, .15, top - y, .15, hull.yaw);
    if (fore > 0) {
      const [lx, , lz] = hullPoint(hull, [side, .50, fore + .28]);
      place(timber, (x + lx) / 2, 1.37, (z + lz) / 2, .49, .093, .93, hull.yaw);
      lamp(lx, 1.52, lz, .84, true);
    }
  }
  for (const x of [0.93, 7.12]) {
    for (let z = -32; z >= -40; z -= 2) place(timber, x, 0.71, z, 0.24, 1.5, 0.24);
    lamp(x, 1.4, -38, 0.7, true);
  }
  const ruin = pieces.get('ashGhat0.lo') ?? pieces.get('ashGhat0');
  const spire = pieces.get('ashFarShrineFar');
  if (ruin) {
    place(ruin, -18, -0.87, -3.1, 1.12, 1.08, 1.82, 0.65);
    place(ruin, 18.2, -1.03, -24, 1.82, 1.27, 1.86, -0.54);
  }
  if (spire) for (const [x,z,s] of [[-23,-56,1.38],[22,-63,1.84],[42,-72,1.32]]) place(spire,x,-2,z,s);
  for (let i = 0; i < 30; i++) lamp(13 + random() * 39, LEVEL + 0.085, -30 - random() * 45, 0.38 + random() * 0.45);
  smoke.push(new THREE.Vector3(-18, 0.5, -3.1), new THREE.Vector3(18, 0.6, -24), new THREE.Vector3(-24, LEVEL, -56));

  for (const [shape, transforms] of copies) {
    const mat = shape === roof ? sail : [brass, coin, border].includes(shape) ? gilt : masonry;
    const batch = new THREE.InstancedMesh(shape, mat, transforms.length);
    transforms.forEach((matrix, i) => batch.setMatrixAt(i, matrix));
    batch.castShadow = shape !== spire && shape !== ruin && shape !== brass;
    batch.receiveShadow = true;
    batch.customDepthMaterial = DEPTH.inst;
    group.add(batch);
  }
  const flames = makeFires(fires, 2, 0.33, 0.045), mist = makeSmoke(smoke);
  const nearbyLamp = new THREE.PointLight(0xff9d50, 24, 14, 2);
  group.add(flames, mist, nearbyLamp);
  const update = view.update, dispose = view.dispose;
  let sampleAt = 0;
  view.update = (dt, t, focus) => {
    update(dt, t, focus);
    if (focus && t >= sampleAt) {
      sampleAt = t + 0.23;
      const spot = lights.reduce((closest, lamp) =>
        Math.hypot(lamp.x - focus.x, lamp.z - focus.z) < Math.hypot(closest.x - focus.x, closest.z - focus.z) ? lamp : closest);
      nearbyLamp.position.copy(spot);
    }
  };
  view.dispose = () => {
    dispose();
    for (const shape of owned) shape.dispose();
    for (const mesh of [flames, mist, water.mesh]) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
    masonry.dispose(); gilt.dispose(); sail.dispose();
  };
}
