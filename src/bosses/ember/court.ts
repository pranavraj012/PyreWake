import * as THREE from 'three';
import type { BuildKit } from '../../game/fightPage.ts';
import { Ruin } from '../../arena/ruin.ts';
import type { Prop } from '../../arena/props.ts';
import { makeAsh, makeEmbers, makeFires, makeSmoke, STORM } from '../../render/ambient.ts';
import { loadGeo, loadJson } from '../../render/assets.ts';
import { DAWN, ECLIPSE, LINE, MOONK, SUN, SUNDIR } from '../../render/sky.ts';
import { DEPTH, FOG, RIM } from '../../render/surface.ts';
import { ARENA_RADIUS } from './ember.ts';
import { join, oculus, strut, TAU, tag, V } from './geometry.ts';

const hearth = V(0, 0, -4);
const white = new THREE.Color(.91, .81, .63);
const dusk = new THREE.Color(.72, .83, 1);
const basalt = new THREE.Color(.022, .023, .034);
const morning = new THREE.Color(.22, .105, .060);
const moonFog = new THREE.Color(.084, .096, .122);
const dayFog = new THREE.Color(.32, .21, .155);
const blueRim = new THREE.Vector4(.53, .65, .90, .49);
const dayRim = new THREE.Vector4(.86, .62, .38, .36);
const moon = V(-.24, .57, -.78).normalize();
const east = V(.08, .085, -.993).normalize();

function splitmix(seed: number) {
  let x = seed;
  return () => { x = (Math.imul(1664525, x) + 1013904223) >>> 0; return x / 4294967296; };
}

function paving(segments: number) {
  const rng = splitmix(228067);
  const tiles: THREE.BufferGeometry[] = [];
  const rings = [0, 1.63, 3.02, 4.9, 6.77, 8.37, 10.56, 12.14, 14.31, 16.17, 18.04, 19.50];
  for (let row = 0; row < rings.length - 1; row++) {
    const n = Math.max(5, Math.round(segments * (row + 2) / 9)), inner = rings[row] + .021, outer = rings[row + 1] - .029;
    const a0 = row * 1.379;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i + .015) * TAU / n, b = a0 + (i + .985) * TAU / n, c = (a + b) / 2;
      const h = -.017 + .031 * rng(), mid = (inner + outer) * .5;
      const p = (r: number, angle: number, dy = 0) => [Math.sin(angle) * r, h + dy, Math.cos(angle) * r + .75];
      const positions = [...p(inner, a), ...p(inner, b), ...p(outer, b), ...p(outer, c), ...p(outer, a), ...p(mid, c, .012 * rng())];
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.setIndex([0, 5, 1, 1, 5, 2, 2, 5, 3, 3, 5, 4, 4, 5, 0]);
      g.computeVertexNormals();
      const id = row === 0 ? 36 : row === 9 && i % 4 === 0 ? 38 : row % 4 === 2 && i % 3 === 0 ? 36 : rng() > .17 ? 16 : 21;
      tiles.push(tag(g, id, .70, .64 + .23 * rng()));
    }
  }
  return join(tiles);
}

/** Bare distant branches read as silhouettes without charging the foreground mesh budget for a second forest. */
function burntTree() {
  const root = V(), forks = [V(-.16, 1.7, .03), V(.31, 3.44, -.08), V(.08, 5.25, .19), V(.44, 6.46, .31)];
  const pieces = [strut(root, forks[0], .30, 19, .69), strut(forks[0], forks[1], .25, 19, .71),
    strut(forks[1], forks[2], .173, 19, .67), strut(forks[2], forks[3], .12, 19, .21)];
  for (let i = 0; i < 8; i++) {
    const a = i * 2.39996, from = forks[Math.round(i / 4)], r = 1.14 + .60 * Math.sin(i * 7) ** 2;
    const branch = V(from.x + Math.sin(a) * r, from.y + .77 + .24 * i, from.z + Math.cos(a) * r);
    pieces.push(strut(from, branch, .104, 19, .64));
    pieces.push(strut(branch, branch.clone().add(V(Math.sin(a) * .83, .88, Math.cos(a) * .65)), .063, 19, .11));
    pieces.push(strut(branch, branch.clone().add(V(Math.sin(a - .92) * .77, .57, Math.cos(a - .92) * .57)), .058, 19, .09));
  }
  return join(pieces);
}

function fallenCoal() {
  const g = new THREE.IcosahedronGeometry(1, 1), positions = g.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const breakage = 1 + .17 * Math.cos(x * 9.4) * Math.sin(y * 8.6 + z * 7.7);
    positions.setXYZ(i, x * .286 * breakage + y * .049, Math.max(-.127, y * .167 * breakage), z * .212 * breakage);
  }
  g.computeVertexNormals();
  tag(g, 19, .43, .75);
  const info = g.attributes.aInfo;
  for (let i = 0; i < info.count; i += 3) {
    if (Math.sin(positions.getX(i) * 36 + positions.getY(i) * 18 - positions.getZ(i) * 27) < .74) continue;
    for (let j = i; j < i + 3; j++) info.setW(j, 22 / 255);
  }
  return g;
}

/** The first kiln is open to the sky, with a recessed fire line beyond the combat floor. */
export async function buildEmberCourt(k: BuildKit) {
  const { c, surf } = k, { tier } = c;
  const group = new THREE.Group();
  const phone = tier.name === 'phone', rng = splitmix(85029);
  const stone = surf({ world: true, ash: .30, scars: true });
  const trim = surf({ world: true, ash: .12 });
  const shadow = surf({ world: true, ash: .23 });
  const heat = { value: .28 };
  const coals = surf({ world: true, ash: .03, fx: { dis: { value: 0 }, flash: { value: new THREE.Vector4() }, at: { value: new THREE.Vector4(0, 0, 0, 1) }, ember: heat } });
  const skyFloor = tag(new THREE.PlaneGeometry(270, 270).rotateX(-Math.PI / 2).translate(0, -.095, 0), 21, .54, .76);
  const mesh = (g: THREE.BufferGeometry, material: THREE.Material, castShadow = false) => {
    const object = new THREE.Mesh(g, material);
    object.castShadow = castShadow && !phone;
    object.receiveShadow = true;
    object.customDepthMaterial = DEPTH.still;
    group.add(object);
    return object;
  };
  mesh(skyFloor, stone);
  mesh(paving(phone ? 25 : 32), stone);
  const [stele, p0, p1, p2, sb, b0, b1, b2, s0, s1, sx, p0x, p1x, p2x] = await Promise.all(
    ['stele', 'pillar0', 'pillar1', 'pillar2', 'steleBits', 'pillar0Bits', 'pillar1Bits', 'pillar2Bits', 'shard0', 'shard1', 'stele.xs', 'pillar0.xs', 'pillar1.xs', 'pillar2.xs']
      .map(name => { const [base, lod] = name.split('.'); return loadGeo(base, lod ? '.' + lod : undefined); }),
  );
  const info = await Promise.all(['steleBits', 'pillar0Bits', 'pillar1Bits', 'pillar2Bits'].map(name => loadJson(name)));
  const props: Prop[] = [-2.36, -1.15, 1.15, 2.36].map((a, id) => ({
    id, x: Math.sin(a) * 16.4, z: Math.cos(a) * 16.4, r: .73, yaw: a, kind: 'pillar', shape: id % 2 ? 2 : 1,
    h: id % 2 ? 2.6 : 4.4, hp: 5, max: 5, broken: false,
  }));
  const ruin = new Ruin({ stele, steleXs: sx, pillars: [p0, p1, p2], pillarsXs: [p0x, p1x, p2x], bits: [sb, b0, b1, b2], info,
    shards: [s0, s1], stone: trim, loose: surf({ ash: .20, skinned: true }), tier, depth: DEPTH }, props);
  group.add(ruin.group);

  const matrix = (pos: THREE.Vector3, scale: THREE.Vector3, yaw = 0, roll = 0, pitch = 0) => new THREE.Matrix4().compose(pos,
    new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')), scale);
  const instances = (g: THREE.BufferGeometry, matrices: THREE.Matrix4[], mat: THREE.Material, cast = false) => {
    const object = new THREE.InstancedMesh(g, mat, matrices.length);
    matrices.forEach((m, i) => object.setMatrixAt(i, m));
    object.castShadow = cast && !phone;
    object.receiveShadow = true;
    object.customDepthMaterial = DEPTH.inst;
    group.add(object);
    return object;
  };
  const blocks = new Map<number, THREE.Matrix4[]>();
  const block = (id: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw = 0, roll = 0, pitch = 0) => {
    const list = blocks.get(id) ?? [];
    list.push(matrix(V(x, y, z), V(sx, sy, sz), yaw, roll, pitch));
    blocks.set(id, list);
  };
  const flues: THREE.Matrix4[] = [], embers: THREE.Matrix4[] = [], col: THREE.Matrix4[] = [];
  const roundX = (radius: number, a: number) => Math.sin(a) * radius;
  const roundZ = (radius: number, a: number) => Math.cos(a) * radius;
  for (let i = 0; i < 96; i++) {
    const a = i * TAU / 96;
    const x = roundX(19.15, a), z = roundZ(19.15, a);
    // The embers are beyond the edge and sit below the step.
    if (Math.abs(x) > 3.0 || z < 0) {
      block(16, x, .17, z, 1.19, .38, .72, a, .016 * Math.sin(i * 7));
      const r = 20.02 + rng() * .47, h = .22 + rng() * .37;
      embers.push(matrix(V(roundX(r, a), -.22, roundZ(r, a)), V(.7 + rng() * .78, h, .38 + rng() * .37), a));
      block(19, roundX(21.03, a), .26, roundZ(21.03, a), 1.27, .50, .82, a);
    }
  }

  // Walls recede into the interior. Their open windows and ribbed flues repeat around the court.
  for (let i = 0; i < 14; i++) {
    const a = i * TAU / 14;
    if (i === 0 || i === 7) continue;
    const x = roundX(26.65, a), z = roundZ(26.65, a), h = 4.71 + .86 * Math.sin(i * 4.23), w = 7.35;
    const local = (id: number, u: number, y: number, v: number, sx: number, sy: number, sz: number, roll = 0) =>
      block(id, x + Math.cos(a) * u + Math.sin(a) * v, y, z - Math.sin(a) * u + Math.cos(a) * v, sx, sy, sz, a, roll);
    local(16, 0, .37, -.43, w + .76, .74, 4.2);
    local(36, 0, 1.80, .15, w, 2.6, 2.15);
    local(16, 0, 3.04, -1.05, w + .5, .36, 3.62);
    local(19, 0, h + .22, .17, w + .23, .51, 1.87);
    local(16, 0, h + .54, -.27, w + .75, .30, 3.3);
    for (const u of [-3.05, -.84, .84, 3.05]) {
      const H = h - 1.5 + .46 * rng();
      local(16, u, h - H * .5, -.99, .56, H, .98);
      local(36, u, h - .36, -1.0, .91, .29, 1.25);
      local(45, u, 1.28, -1.035, .09, 2.12, .13);
    }
    for (let j = 0; j < 13; j++) local(j % 4 === 2 ? 38 : 16, -3.48 + .58 * j, 3.46, -.69, .22, .31, .16, .34);
    if (i % 3 !== 0) {
      const r = 31 + rng() * 6, h2 = 9.2 + rng() * 7.6, slope = (rng() - .5) * .14;
      for (let s = 0; s < 5; s++) {
        const width = 2.6 - s * .38, y = h2 * (s + .5) / 5;
        flues.push(matrix(V(roundX(r, a), y, roundZ(r, a)), V(width, h2 / 5 * 1.09, width), a + .27, slope));
      }
      col.push(matrix(V(roundX(23.8, a - .04), .10, roundZ(23.8, a - .04)), V(.8, 1.17, .8), a));
    }
  }

  // A tall stone throat frames the rising sun behind the altar.
  for (const side of [-1, 1]) {
    const x = side * 7.33;
    for (const [y, width, height, depth, id] of [[.3, 3.5, .60, 6.8, 16], [.82, 3.10, .45, 6.10, 36], [4.8, 2.41, 7.62, 4.95, 36], [8.63, 3.15, .43, 5.46, 16], [8.98, 3.42, .25, 5.95, 38]]) block(id, x, y, -26.2, width, height, depth);
    for (let j = 0; j < 5; j++) {
      block(16, x, 1.53 + j * 1.38, -23.66, 2.48, .24, .14);
      block(45, x - side * .59, 1.80 + j * 1.38, -23.51, .12, .72, .17);
      block(45, x + side * .59, 1.80 + j * 1.38, -23.51, .12, .72, .17);
    }
    for (let step = 0; step < 7; step++) {
      const r = 1.5 + step * 1.14;
      block(16, side * (7.8 + r), .34 + .28 * step, -26.9 - .64 * step, 1.35, .65 + .64 * step, 3.52);
      block(36, side * (9.65 + r), .69 + .36 * step, -31.4 - .31 * step, 2.05, 1.15 + .69 * step, 4.55);
    }
  }
  for (let i = 0; i < 27; i++) {
    const a = (i + .5) * Math.PI / 27;
    block(i % 4 === 2 ? 16 : 36, Math.cos(a) * 7.32, 8.64 + Math.sin(a) * 7.91, -26.24, .89, 1.96, 4.91, 0, a - Math.PI / 2);
    block(45, Math.cos(a) * 8.4, 8.64 + Math.sin(a) * 9.07, -23.82, 1.07, .33, .27, 0, a - Math.PI / 2);
    block(16, Math.cos(a) * 6.35, 8.64 + Math.sin(a) * 6.88, -23.71, .78, .32, .38, 0, a - Math.PI / 2);
  }
  block(37, 0, 16.69, -23.67, .72, 1.24, .30, 0, Math.PI / 4);
  const seal = mesh(oculus(.64,.64,.062, 38), trim);
  seal.position.set(0, 16.65, -23.44);

  const backdrop = Array.from({ length: phone ? 24 : 38 }, (_, i) => {
    const x = (i % 2 ? 1 : -1) * (13 + (i * 11.28) % 52), z = -41 - (i * 9.16) % 31, s = .8 + rng() * 2.1;
    return matrix(V(x, -.39, z), V(s * 1.05, s * (.61 + .47 * rng()), s), rng() * TAU, -.22 + .44 * rng());
  });
  instances(burntTree(), backdrop, shadow);
  const fragments = Array.from({ length: phone ? 85 : 146 }, (_, i) => {
    const a = i * 2.39996, r = 21.67 + rng() ** 1.65 * 21, w = .33 + rng() * 1.49;
    return matrix(V(roundX(r, a), -.14 - .1 * rng(), roundZ(r, a)), V(w, w * .53, w * .63), rng() * TAU);
  });
  instances(s0, fragments, trim);
  instances(p1, col, trim, true);
  for (const [id, matrices] of blocks) instances(tag(new THREE.BoxGeometry(), id), matrices, id === 19 ? shadow : trim, id !== 45 && id !== 38);
  instances(tag(new THREE.BoxGeometry(), 51), flues, shadow);
  instances(tag(new THREE.IcosahedronGeometry(1, 0), 22, .44, .59), embers, coals);

  const rimFires = [V(-15.1,.22,-14.6),V(15.1,.22,-14.6),V(-20.4,.22,-1.0),V(20.4,.22,-1),V(-13.4,.22,16.0),V(13.4,.22,16.0)];
  const fire = makeFires(rimFires, phone ? 3 : 5, 1.08, 1);
  const smoke = makeSmoke(rimFires.filter((_p, i) => !phone || i % 2 === 0));
  const sparks = makeEmbers(rimFires, tier);
  const ash = makeAsh(tier);
  const pyres = await loadGeo('pyre');
  instances(pyres, rimFires.map((p, i) => matrix(p, V(.85,.80,.85), i * .7)), shadow);
  group.add(fire, smoke, sparks, ash);
  const lamps = rimFires.slice(0, tier.lights).map(() => {
    const light = new THREE.PointLight(0xffa064, 22, 22, 1.8);
    group.add(light);
    return light;
  });
  const coreLight = new THREE.PointLight(0xff7840, 8, 11.8, 1.8);
  coreLight.position.copy(hearth).y = 2.3;
  group.add(coreLight);
  const coal = mesh(fallenCoal(), coals, true);
  coal.position.copy(hearth).y = .15;
  coal.visible = false;
  coal.rotation.set(.21, .7, -.32);
  const wake = new THREE.PointLight(0xffc77a, 0, 5, 1.8);
  wake.position.copy(hearth).y = .35;
  group.add(wake);
  const emberLight = new THREE.Vector3();
  let stageHeat = 0, sunlight = 0;

  const warmth = (amount: number, dawn = 0) => {
    stageHeat = amount;
    sunlight = dawn;
    heat.value = Math.max(.075, .34 + amount * .47 - dawn * .54);
    FOG.uFogCol.value.copy(basalt).lerp(morning, dawn * .69);
    FOG.uFogMoon.value.copy(moonFog).lerp(dayFog, dawn);
    FOG.uFogP.value.set(.0040 - dawn * .0016, .0135 - dawn * .0041, .46, FOG.uFogP.value.w);
    FOG.uGlowC.value.setRGB(1, .32 + .17 * dawn, .09 + .12 * dawn);
    rimFires.forEach((p, i) => FOG.uGlowP.value[i].set(p.x, 1.09, p.z, (.0061 + amount * .0071) * (1 - dawn * .79)));
    c.moonDir.copy(moon).lerp(east, dawn).normalize();
    FOG.uMoonDir.value.copy(c.moonDir);
    c.moon.position.copy(c.moonDir).multiplyScalar(55);
    c.moon.color.copy(dusk).lerp(white, dawn);
    c.moon.intensity = 2.2 + dawn * 1.9;
    c.hemi.color.setRGB(.62 + dawn * .30, .70 + dawn * .11, .88 - dawn * .17);
    c.hemi.groundColor.setRGB(.23 + .13 * dawn, .13 + .12 * dawn, .12 + .05 * dawn);
    c.hemi.intensity = .82 + dawn * .21;
    c.kick.color.setRGB(1 - dawn * .22, .52 + dawn * .20, .32 + dawn * .26);
    c.kick.intensity = 1.36 - .57 * dawn;
    c.post.exposure.value = 1.36 - .12 * dawn;
    c.post.shaft.value.set(.38 + dawn * .26, .36 + dawn * .08, .52 - dawn * .12);
    SUNDIR.value.copy(east);
    ECLIPSE.value = LINE.value = 0;
    DAWN.value = dawn;
    SUN.value = dawn * .92;
    MOONK.value = Math.max(0, 1 - dawn * 1.65);
    RIM.value.copy(blueRim).lerp(dayRim, dawn);
    fire.material.uniforms.uGain.value = (.62 + amount * .45) * (1 - .76 * dawn);
    sparks.visible = dawn < .96;
    smoke.visible = dawn < .96;
    STORM.k.value = (.16 + amount * .20) * (1 - dawn);
  };
  warmth(0);

  return { group, ruin, warmth, coal,
    setCoal(amount: number) {
      coal.visible = amount > 0;
      coal.scale.setScalar(amount);
      coal.position.y = .15 * amount;
      wake.intensity = 3.5 * amount;
    },
    setEmberPosition(x: number, z: number, y: number, glow: number) { emberLight.set(x, y, z); coreLight.intensity = glow * (1 - sunlight); },
    breach(_x: number, _z: number, _r: number, _n: number) {}, tear(_x: number, _z: number, _r: number, _n: number) {},
    update(t: number, focus: THREE.Vector3) {
      const closest = rimFires.slice().sort((a, b) => a.distanceToSquared(focus) - b.distanceToSquared(focus));
      lamps.forEach((lamp, i) => {
        lamp.position.copy(closest[i]).y += .91;
        lamp.intensity = (24 + stageHeat * 21) * (1 - .61 * sunlight) * (1 + .096 * Math.sin(t * 6.8 + i));
      });
      coreLight.position.copy(emberLight);
    },
  };
}

export type EmberCourt = Awaited<ReturnType<typeof buildEmberCourt>>;
