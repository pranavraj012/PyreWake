import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Tier } from '../core/quality.ts';
import { tagMat } from '../foes/ashfields/foeView.ts';
import { makeEmbers, makeFires, makeSmoke } from '../render/ambient.ts';
import type { TexSet } from '../render/assets.ts';
import { DEPTH, surface } from '../render/surface.ts';
import { kilnTreadMaterial, kilnWorksites } from './intoPyreWorksites.ts';
import { BASALT, CHAR, Masonry, PAVER, SANDSTONE, SLATE } from './masonry.ts';
import type { Reach } from './reach.ts';
import type { ReachView } from './reachView.ts';
import { rng } from './regions/build.ts';
import { EMBER_SHORTCUT } from './regions/intoPyre.ts';

const STONE = 16, DARK = 59, ASH = 21, BRASS = 37, IRON = 45, COAL = 22;

function kilnArchitecture(vault: boolean, phone: boolean, end: number): THREE.BufferGeometry {
  const b = new Masonry(phone, rng(vault ? 9721 : 4713));
  if (vault) {
    // Vault coffers lie above the ribs and block the open sky between them.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const z = 2.83 - i * 11.6;
        b.block(side * 10.96, 3.9, z, 2.52, 5.5, 11.51, BASALT);
        b.block(side * 9.92, 6.62, z, 1.23, .35, 11.52, PAVER);
        b.block(side * 7.55, 8.18, z, 4.15, .38, 11.46, SLATE);
        b.block(side * 4.03, 9.66, z, 3.8, .44, 11.51, BASALT);
      }
    }
    b.block(0, 10.26, -14.4, 6.4, .41, 47.4, BASALT);
    // A larger arch behind the live opening reads as the face of the vault.
    b.at(0, 0, end - 1.63, 0, 1, () => {
      b.arch(0, 4.71, 0, 7.58, 6.27, 1.1, BASALT);
      b.arch(0, 4.57, .71, 6.42, 5.65, .27, SANDSTONE, false);
      for (const side of [-1, 1]) {
        b.block(side * 6.91, -.54, 0, 2.59, 5.27, 1.47, BASALT);
        b.block(side * 7.03, 3.96, .81, 2.8, .31, .52, PAVER);
      }
    });
  } else {
    for (const [side, z, h, r] of [[-1, end - 2.2, 11.6, 2.19], [1, end -.55, 9.4, 2.17], [-1, -19.1, 7.0, 1.49]]) {
      const x = side * (z > -30 ? 10.04 : 7.33);
      b.turned(x, -.34, z, [[r * 1.16, 0], [r * 1.16, .57], [r, .78], [r, h * .37], [r * .7, h * .48], [r * .57, h - .57], [r * .68, h - .43], [r * .68, h]], phone ? 8 : 13, BASALT);
      b.turned(x, h * .37 - .48, z, [[r * 1.035, 0], [r * 1.035, .25]], 12, CHAR);
      b.arch(x, 1.39, z + r * .93, r * .48, r * .51, .43, SANDSTONE, false);
      b.block(x, -.17, z + r * 1.01, r * .87, 1.9, .17, CHAR);
    }
    // The throat is still open, with timber stoking galleries asymmetrically overhead.
    for (let i = 0; i < 4; i++) {
      const z = -5.2 - 2.65 * i;
      b.beam([-8.97, 5.64, z], [-4.53 - .29 * (i % 2), 5.64, z], .19, CHAR, 4);
      b.beam([-8.83, 4.18, z], [-5.87, 5.54, z], .123, CHAR, 4);
    }
    for (let i = 0; i < 5; i++) b.block(-8.4 + i * .65, 5.68, -9.1, .57, .18, 9.6 - (i % 3) * .68, CHAR);
  }
  return b.geometry();
}

function extrude(points: [number, number][], depth: number, bevel: number) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, steps: 1,
  });
}

/** Separately cut voussoirs keep a readable masonry seam under the firelight. */
function arch(rx: number, ry: number, depth: number, n: number, band: number, trim = false) {
  const stones: THREE.BufferGeometry[] = [];
  const p = (a: number, r: number): [number, number] => [Math.cos(a) * rx * r, Math.sin(a) * ry * r];
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (i + 0.024) / n, b = Math.PI * (i + 0.976) / n, mid = (a + b) / 2;
    const inner = 1 - band;
    const g = extrude([p(a, inner), p(mid, inner), p(b, inner), p(b, 1), p(mid, 1), p(a, 1)], depth, 0.033);
    g.translate(0, 0, -depth / 2);
    stones.push(tagMat(g, trim ? BRASS : i % 4 ? STONE : DARK, 226, 177));
  }
  const rib = mergeGeometries(stones);
  stones.forEach(g => g.dispose());
  return rib;
}

/** The exposed throat of an old kiln and the vaulted chamber below it. */
export function dressIntoPyre(view: ReachView, tex: TexSet, tier: Tier, _pieces: Map<string, THREE.BufferGeometry>, reach: Reach): void {
  const vault = reach.id === 'heart-vault', phone = tier.name === 'phone';
  const random = rng(vault ? 7927 : 1947), width = vault ? 10 : 8;
  const material = surface(tex, tier, { world: true, ash: 0.075 });
  const owned: THREE.BufferGeometry[] = [];
  const own = <G extends THREE.BufferGeometry>(g: G): G => { owned.push(g); return g; };
  const geo = (g: THREE.BufferGeometry, mat: number, wear = 166) => own(tagMat(g, mat, 229, wear));
  const brick = geo(new THREE.BoxGeometry(), DARK), iron = geo(new THREE.BoxGeometry(), IRON);
  const brass = geo(new THREE.BoxGeometry(), BRASS);
  const scoria = geo(new THREE.DodecahedronGeometry(1), DARK, 126);
  const ash = geo(new THREE.DodecahedronGeometry(1), ASH, 130);
  const coal = geo(new THREE.DodecahedronGeometry(1), COAL, 116);
  const jar = geo(new THREE.LatheGeometry([
    [0, 0.04], [0.27, 0.04], [0.42, 0.19], [0.49, 0.4], [0.44, 0.67], [0.25, 0.83],
    [0.25, 0.95], [0.31, 0.96], [0.31, 1], [0.22, 1], [0.2, 0.85], [0, 0.75],
  ].map(([x, y]) => new THREE.Vector2(x, y)), phone ? 8 : 13), 25);
  const pier = geo(new THREE.LatheGeometry([
    [0, 0], [0.92, 0], [0.94, 0.1], [0.76, 0.14], [0.71, 0.22], [0.53, 0.25], [0.43, 0.72],
    [0.55, 0.85], [0.75, 0.88], [0.76, 0.94], [0.9, 0.97], [0.9, 1], [0, 1],
  ].map(([x, y]) => new THREE.Vector2(x, y)), phone ? 8 : 12), STONE);
  const bowl = geo(new THREE.LatheGeometry([
    [0, 0], [0.37, 0], [0.24, 0.15], [0.23, 0.32], [0.43, 0.37], [0.62, 0.58],
    [0.62, 0.64], [0.54, 0.64], [0.45, 0.53], [0.23, 0.43], [0, 0.43],
  ].map(([x, y]) => new THREE.Vector2(x, y)), phone ? 10 : 18), BRASS);
  const slabShape: [number, number][] = [[-0.5, -0.27], [-0.31, -0.49], [0.33, -0.48], [0.49, -0.33], [0.46, 0.33], [0.30, 0.49], [-0.22, 0.48], [-0.49, 0.29]];
  const pavers = [STONE, STONE, DARK, ASH].map((id, i) => geo(extrude(slabShape.map(([x, y]) => [x + (random() - 0.5) * 0.07, y + (random() - 0.5) * 0.07]), 0.096, 0.018)
    .rotateX(-Math.PI / 2), id, 137 + i * 11));
  const shafts = [5, 6, 7].map((s, i) => {
    const g = new THREE.CylinderGeometry(0.72 + i * 0.06, 0.92, 2, s, 3);
    const p = g.getAttribute('position');
    for (let j = 0; j < p.count; j++) {
      const x = p.getX(j), y = p.getY(j), z = p.getZ(j);
      const shear = Math.sin(x * 2.9 + z * 3.7 + i) * (0.19 + y * 0.1);
      p.setXYZ(j, x + y * (0.08 + i * 0.07) + shear, y + (y > 0.8 ? Math.sin(x * 2.1 + z * 2 - i) * 0.24 : 0), z + shear * 0.66);
    }
    g.computeVertexNormals();
    return geo(g, i ? DARK : STONE, 131);
  });
  const archRib = own(arch(width + 0.62, vault ? 6.1 : 4.7, vault ? 1.02 : 0.65, phone ? 13 : 17, 0.12));
  const doorRib = own(arch(4.7, vault ? 5.4 : 3.65, 1.6, phone ? 11 : 15, 0.18));
  const doorTrim = own(arch(4.06, vault ? 4.66 : 3.04, 0.2, 15, 0.041, true));
  const eyeRim = geo(new THREE.TorusGeometry(1, 0.084, 5, phone ? 24 : 42), BRASS);
  const eyeStone = geo(new THREE.TorusGeometry(1, 0.26, 6, phone ? 24 : 42), DARK);
  const tablet = geo(extrude([[-0.5, 0], [-0.53, 0.7], [-0.28, 1], [0.3, 0.96], [0.51, 0.63], [0.46, 0]], 0.25, 0.044), STONE);

  const dummy = new THREE.Object3D(), batches = new Map<THREE.BufferGeometry, THREE.Matrix4[]>();
  const meshes: THREE.InstancedMesh[] = [];
  function put(g: THREE.BufferGeometry, x: number, y: number, z: number, sx: number, sy = sx, sz = sx, yaw = 0, roll = 0) {
    dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz);
    dummy.rotation.set(0, yaw, roll, 'YXZ'); dummy.updateMatrix();
    const batch = batches.get(g) ?? [];
    batch.push(dummy.matrix.clone()); batches.set(g, batch);
  }
  const lights: THREE.Vector3[] = [], fires: THREE.Vector3[] = [], smoke: THREE.Vector3[] = [];
  function vent(x: number, y: number, z: number, w = 0.008) {
    fires.push(new THREE.Vector3(x, y, z)); lights.push(new THREE.Vector3(x, y + 0.7, z));
    view.glows.push({ x, y: y + 0.4, z, w });
  }
  function altar(x: number, z: number) {
    put(pier, x, 0, z, 0.62, 0.54, 0.62);
    put(bowl, x, 0.48, z, 0.88);
    put(coal, x, 0.92, z, 0.27, 0.12, 0.26);
    vent(x, 0.88, z);
  }

  // Broken stone blocks over a single ash bed. Small gaps never open into collision holes.
  for (const slab of reach.ground) {
    if (slab.kind !== 'box') continue;
    const { x0, x1, z0, z1, top } = slab;
    put(brick, (x0 + x1) / 2, top - 0.455, (z0 + z1) / 2, x1 - x0, 0.82, z1 - z0);
    const step = phone ? 2.5 : 1.95, cols = Math.ceil((x1 - x0) / step), rows = Math.ceil((z1 - z0) / step);
    const w = (x1 - x0) / cols, d = (z1 - z0) / rows;
    for (let iz = 0; iz < rows; iz++) for (let ix = 0; ix < cols; ix++) {
      const x = x0 + (ix + 0.5) * w, z = z0 + (iz + 0.5) * d;
      const roll = random();
      put(pavers[kilnTreadMaterial(x, z, vault, roll)], x, top - 0.104, z, w + 0.07, 1, d + 0.07, (random() - 0.5) * 0.09);
    }
  }
  // Recessed stone drains lead the eye to the door without looking like an attack cue.
  for (const side of [-1, 1]) {
    const x = side * (width - 0.74);
    put(iron, x, 0.012, -12, 0.35, 0.025, 32);
    for (let z = 3; z > -29; z -= 1.28) put(brass, x, 0.02, z, 0.44, 0.02, 0.065);
    for (let i = 0; i < (phone ? 27 : 43); i++) {
      const z = 9 - i * (phone ? 1.72 : 1.1) + random() * 0.9;
      const bypass = side < 0 && (vault ? z > -15.6 && z < -4.4 : z > -1.5 && z < 9.5);
      const h = 5.2 + random() * 6.4, outer = side * (bypass ? width + 12.7 : width + 3.15);
      put(shafts[i % shafts.length], outer + side * random() * 0.7, h * 0.43 - 0.7, z, 1.9 + random() * 0.6, h * 0.5, 1.4, random() * 6.28, side * -0.1);
      put(shafts[(i + 1) % shafts.length], outer + side * 3.9, h * 0.88 - 0.8, z - 0.9, 2.8, h * 0.86, 2.8, random() * 6.28, side * -0.17);
      if (bypass) continue;
      for (let j = 0; j < 2; j++) {
        const a = side * (width + 0.9 + random() * 1.8);
        put(j ? ash : scoria, a, 0.13 + random() * 0.38, z + random(), 0.24 + random() * 0.83, random() * 0.6, 0.46 + random(), random() * 6.28);
      }
      if (i % 4 === 2) put(jar, side * (width + 0.57), -0.05, z + 0.6, 0.62 + random() * 0.5, 0.8 + random() * 0.66, 0.79, random() * 6.28);
    }
  }

  const arches = vault ? [5.5, -6, -17, -26.5] : [-2.5, -13, -25.5];
  for (const z of arches) {
    put(archRib, 0, 3.75, z, 1);
    for (const side of [-1, 1]) {
      put(pier, side * (width + 1.18), -0.1, z, 1.23, 3.95, 1.24);
      put(iron, side * (width - 0.84), 2.57, z, 0.15, 0.77, 0.3);
      put(bowl, side * (width - 0.72), 2.67, z, 0.64);
      vent(side * (width - 0.63), 3.03, z, 0.0045);
    }
  }

  // The last two arches frame the great oven. Height and light increase as the player nears it.
  const end = vault ? -31.75 : -35.1, spring = vault ? 4.1 : 2.9;
  const architecture = new THREE.Mesh(own(kilnArchitecture(vault, phone, end)), material);
  architecture.name = vault ? 'heart vault coffers' : 'kiln stacks and gallery';
  architecture.receiveShadow = true;
  view.group.add(architecture);
  const worksites = new THREE.Mesh(own(kilnWorksites(vault, phone)), material);
  worksites.name = 'furnace tending tools and work surfaces';
  worksites.receiveShadow = true;
  worksites.castShadow = !phone;
  worksites.customDepthMaterial = DEPTH.still;
  view.group.add(worksites);
  put(doorRib, 0, spring, end, 1);
  put(doorTrim, 0, spring, end + 0.93, 1);
  for (const side of [-1, 1]) {
    put(pier, side * 4.23, 0, end + 0.22, 1.05, spring + 0.2, 1.12);
    put(pier, side * 6.67, -0.12, end - 0.6, 1.78, spring + 4.7, 1.54);
    put(shafts[0], side * 9.4, 5.1, end - 2.9, 3.35, 7.9, 3.5, side * 0.8);
    put(brass, side * 3.86, spring / 2, end + 0.96, 0.11, spring, 0.11);
    put(bowl, side * 6.67, spring + 4.44, end - 0.6, 1.06);
    vent(side * 6.67, spring + 4.91, end - 0.6, 0.006);
  }
  put(eyeStone, 0, spring + (vault ? 6.08 : 4.28), end - 0.03, vault ? 2.3 : 1.7);
  put(eyeRim, 0, spring + (vault ? 6.08 : 4.28), end + 0.71, vault ? 1.88 : 1.4);
  const heart = new THREE.Vector3(0, 0.1, end - 2.45);
  for (let i = -2; i <= 2; i++) put(coal, i * 0.92, -0.15, heart.z, 0.84, 0.46, 0.55, i);
  view.glows.push({ x: 0, y: 1.8, z: heart.z, w: vault ? 0.027 : 0.016 });
  lights.push(new THREE.Vector3(0, 2.6, heart.z + 1), new THREE.Vector3(0, 1.65, heart.z + 2.5));
  smoke.push(new THREE.Vector3(0, 4.15, heart.z));

  if (vault) {
    altar(-8.3, -22); altar(8.3, -22);
  } else {
    altar(5.8, -6); altar(-6.2, -22);
    const grateRim = geo(new THREE.TorusGeometry(1.91, 0.18, 6, phone ? 24 : 48).rotateX(-Math.PI / 2), IRON);
    const well = geo(new THREE.CylinderGeometry(1.99, 2.24, 0.57, phone ? 14 : 24), DARK);
    put(well, 0, 0.22, -15, 1); put(grateRim, 0, 0.61, -15, 1);
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.39, d = Math.sqrt(1.81 ** 2 - x ** 2);
      put(iron, x, 0.57, -15, 0.09, 0.09, d * 2);
      put(coal, x, 0.56, -15 + (random() - 0.5) * d, 0.16, 0.12, 0.42);
    }
    vent(0, 0.53, -15, 0.014); smoke.push(new THREE.Vector3(0, 1.3, -15));

    const plain = view.doors.get(EMBER_SHORTCUT);
    if (plain) {
      plain.visible = false;
      const grate = new THREE.Group();
      grate.position.set(-10.8, 0, 4);
      const bars = new THREE.InstancedMesh(iron, material, 13);
      for (let i = 0; i < 13; i++) {
        bars.setMatrixAt(i, new THREE.Matrix4().makeScale(0.22, 2.28, 0.12).setPosition(0, 1.14, -3.85 + i * 0.64));
      }
      const braces = new THREE.InstancedMesh(brass, material, 3);
      [0.4, 1.26, 2.23].forEach((y, i) => braces.setMatrixAt(i, new THREE.Matrix4().makeScale(0.36, 0.12, 7.92).setPosition(0, y, 0)));
      grate.add(bars, braces); meshes.push(bars, braces);
      view.doors.set(EMBER_SHORTCUT, grate);
      view.group.add(grate);
      put(pier, -10.8, 0, -0.72, 0.72, 3.7, 0.62); put(pier, -10.8, 0, 8.72, 0.72, 3.7, 0.62);
      put(doorTrim, -10.8, 2.63, 4, 1.13, 0.5, 1.5, Math.PI / 2);
    }
  }

  // Low inscribed plinths beside the routes to the shrine and the gate.
  for (const entity of reach.entities) {
    if (entity.kind !== 'speak') continue;
    const { x, z } = entity;
    put(ash, x, -0.07, z - 0.08, 0.7, 0.17, 0.47);
    put(tablet, x, 0, z - 0.36, 1.12, 1.22, 1.16);
    for (let i = 0; i < 4; i++) put(brass, x - 0.013, 0.44 + i * 0.135, z - 0.006, 0.41 + random() * 0.18, 0.026, 0.016, 0, (random() - 0.5) * 0.09);
  }

  for (const [g, transforms] of batches) {
    const mesh = new THREE.InstancedMesh(g, material, transforms.length);
    transforms.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.receiveShadow = true;
    mesh.castShadow = !phone && (g === pier || g === doorRib);
    mesh.customDepthMaterial = DEPTH.inst;
    view.group.add(mesh); meshes.push(mesh);
  }
  const furnace = makeFires([-1.55, 0, 1.55].map(dx => heart.clone().add(new THREE.Vector3(dx, 0, 0))), phone ? 2 : 4, vault ? 2.25 : 1.65, 0.43);
  const effects = [furnace, makeFires(fires, phone ? 1 : 2, 0.6, 0.14), makeSmoke(smoke), makeEmbers([...fires, heart], tier)];
  const light = new THREE.PointLight(0xffa75d, 31, vault ? 16 : 13, 2);
  view.group.add(...effects, light);

  const update = view.update, dispose = view.dispose;
  view.update = (dt, t, focus) => {
    update(dt, t, focus);
    if (!focus) return;
    let nearest = lights[0], distance = Infinity;
    for (const point of lights) {
      const d = (point.x - focus.x) ** 2 + (point.z - focus.z) ** 2;
      if (d < distance) { nearest = point; distance = d; }
    }
    light.position.copy(nearest);
    light.intensity = 30 + Math.sin(t * 8.5 + nearest.z) * 2.8 + Math.sin(t * 3.13) * 2.1;
  };
  view.dispose = () => {
    dispose();
    meshes.forEach(mesh => mesh.dispose());
    owned.forEach(g => g.dispose());
    for (const fx of effects) { fx.geometry.dispose(); fx.material.dispose(); }
    material.dispose(); light.dispose();
  };
}
