import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const UP = V(0, 1, 0);
export const TAU = 2 * Math.PI;

/** Vertex curvature, ambient occlusion, mask and palette index for surface(). */
export function tag(g: THREE.BufferGeometry, id: number, curvature = .73, occlusion = .81) {
  const p = g.attributes.position;
  const info = new Uint8Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const wear = Math.sin(p.getX(i) * 16.27 + p.getY(i) * 9.13) * Math.sin(p.getZ(i) * 11.07 + p.getY(i) * 7.17);
    info.set([Math.round(255 * (curvature + .095 * wear)), Math.round(255 * (occlusion + .08 * wear)), 80, id], i * 4);
  }
  g.setAttribute('aInfo', new THREE.BufferAttribute(info, 4, true));
  return g;
}

export function join(parts: THREE.BufferGeometry[]) {
  const sources = parts.map(source => {
    const g = source.index ? source.toNonIndexed() : source;
    g.deleteAttribute('uv');
    if (g !== source) source.dispose();
    return g;
  });
  const combined = mergeGeometries(sources)!;
  sources.forEach(g => g.dispose());
  return combined;
}

export function tube(points: THREE.Vector3[], radius: number, id: number, n = 18, round = 6, closed = false) {
  return tag(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed), n, radius, round, closed), id);
}

export function strut(a: THREE.Vector3, b: THREE.Vector3, radius: number, id: number, top = 1) {
  const direction = b.clone().sub(a);
  return tag(new THREE.CylinderGeometry(radius * top, radius, direction.length(), 7)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, direction.normalize()))
    .translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), id);
}

export function oculus(rx: number, ry: number, width: number, id: number, n = 36) {
  return tube(Array.from({ length: n }, (_, i) => V(Math.sin(i / n * TAU) * rx, Math.cos(i / n * TAU) * ry, 0)), width, id, n, 7, true);
}

export function plate(outline: [number, number][], depth: number, bevel: number, id: number) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  return tag(new THREE.ExtrudeGeometry(shape, { depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, steps: 1, curveSegments: 1 }).translate(0, 0, -depth / 2), id);
}

type Profile = [y: number, rx: number, rz: number, z: number];
function profile(rings: Profile[], sides: number, id: number, folds: number, cut = 0) {
  const p: number[] = [], indices: number[] = [];
  for (let j = 0; j < rings.length; j++) {
    const [y, rx, rz, z] = rings[j], hem = (1 - j / (rings.length - 1)) ** 4;
    for (let i = 0; i <= sides; i++) {
      const a = cut + (TAU - 2 * cut) * i / sides;
      const dr = folds * (.46 * Math.sin(a * 13 + y * 2.4) + .28 * Math.cos(a * 7 - y * 2.35) + .24 * Math.cos(a * 5 + y * 11));
      p.push(Math.sin(a) * (rx + dr), y + hem * folds * 1.5 * Math.sin(a * 9), Math.cos(a) * (rz + dr * .65) + z);
      if (i < sides && j < rings.length - 1) {
        const k = i + j * (sides + 1), row = sides + 1;
        indices.push(k, k + 1, k + row, k + 1, k + row + 1, k + row);
      }
    }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return tag(g, id);
}

function facets(x: number, y: number, z: number, sx: number, sy: number, sz: number, id: number, n = 1) {
  return tag(new THREE.IcosahedronGeometry(1, n).scale(sx, sy, sz).translate(x, y, z), id);
}

/** Bent, stitched burial cloth, wider at the roots and open in front of the core. */
function tail(x: number, phase: number, rows: number, id: number) {
  const positions: number[] = [], index: number[] = [];
  const columns = 7;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
    const u = j / rows, v = i / columns - .5;
    const taper = .13 + .42 * Math.sin(Math.PI * (.12 + .77 * u));
    positions.push(x * (1 + .8 * u) + v * taper + .17 * u * Math.sin(u * 8 + phase),
      3.35 - u * (3.03 + .19 * Math.sin(phase)), -.32 - u * .81 + .19 * Math.sin(u * 9 + phase) * u + .09 * Math.sin(i * 2.15 + u * 3));
    if (j < rows && i < columns) {
      const a = j * (columns + 1) + i, b = a + columns + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(index); g.computeVertexNormals();
  return tag(g, id);
}

function deathMask(open: boolean) {
  const porcelain = open ? 16 : 10;
  const face = profile([[ -.44, .09, .085, .15 ], [ -.32, .25, .165, .14 ], [ -.13, .31, .213, .09 ], [ .12, .34, .252, .08 ], [ .22, .35, .24, .07 ], [ .36, .30, .20, .04 ], [ .49, .18, .143, .025 ], [ .54, .06, .072, 0 ]], 24, porcelain, .055);
  const pieces = [face, facets(0, -.04, .345, .074, .15, .075, porcelain), facets(0, -.29, .299, .125, .032, .014, 43)];
  for (const s of [-1, 1]) {
    pieces.push(plate([[s * .04, .032], [s * .26, .086], [s * .278, .031], [s * .16, -.026], [s * .075, -.007]], .07, .014, 45).translate(0, 0, .303));
    pieces.push(plate([[s * .078, .01], [s * .225, .044], [s * .248, .033], [s * .143, -.009]], .025, .009, 44).translate(0, 0, .351));
    pieces.push(tube([V(.30 * s, .26, .26), V(.34 * s, .04, .29), V(.265 * s, -.24, .29), V(.12 * s, -.35, .28)], .047, 38, 12));
    pieces.push(plate([[s * .11, -.115], [s * .30, -.09], [s * .258, -.24], [s * .11, -.223]], .045, .013, 12).translate(0, 0, .263));
  }
  for (let i = -2; i <= 2; i++) pieces.push(facets(i * .042, -.315, .305, .01, .019, .01, 37, 0));
  return join(pieces);
}

function brassRib(s: number, j: number) {
  const y = 3.16 - j * .31, span = .71 - j * .073;
  return tube([V(s * .17, y - .16, .61), V(s * span * .68, y, .56), V(s * span, y + .13, .27), V(s * span * .86, y + .16, -.11)], .075 - j * .007, j === 0 ? 37 : 38, 13);
}

function funeraryHalo() {
  const bits = [oculus(1.07, 1.13, .047, 45), oculus(.91, .97, .041, 37), oculus(1.165, 1.23, .023, 38)];
  for (let i = 0; i < 28; i++) {
    const a = TAU * i / 28;
    const long = i % 7 === 0, r = long ? 1.53 : i % 2 === 0 ? 1.33 : 1.28;
    const point = (d: number, z = 0) => V(Math.sin(a) * d, Math.cos(a) * d * 1.06, z);
    bits.push(strut(point(1.03), point(r), long ? .052 : .035, long ? 37 : 38, .18));
    if (i % 7 === 0) bits.push(facets(point(1.22).x, point(1.22).y, .02, .11, .14, .08, 36, 0));
  }
  return join(bits);
}

/** Three raised segments remain after the sealed bronze corona splits. */
function brokenCorona() {
  const pieces: THREE.BufferGeometry[] = [];
  for (let band = 0; band < 3; band++) {
    const width = [1.94, 1.51, 1.74][band], start = band * TAU / 3 + .15;
    const path = (index: number, segments: number, radius: number) => {
      const a = start + index / segments * width, ripple = radius + .04 * Math.cos(a * 7);
      return V(Math.sin(a) * ripple, Math.cos(a) * ripple * 1.13, -.08 + .16 * Math.cos(a * 2));
    };
    pieces.push(tube(Array.from({ length: 18 }, (_, i) => path(i, 17, 1.28)), .077, 45, 22));
    pieces.push(tube(Array.from({ length: 18 }, (_, i) => path(i, 17, 1.18).add(V(0, 0, .06))), .037, 42, 20));
    for (let i = 0; i <= 7; i++) {
      const endpoint = i % 3 === 2 ? 1.64 : i % 7 === 0 ? 1.47 : 1.43;
      pieces.push(strut(path(i, 7, 1.23), path(i, 7, endpoint), .047, i % 3 === 2 ? 37 : 38, .15));
    }
  }
  return join(pieces);
}

function crossingBrow() {
  return join([
    profile([[0,.92,.51,0],[.047,.89,.48,0],[.112,.66,.39,-.028],[.19,.51,.33,-.052],[.37,.31,.22,-.09],[.46,.13,.125,-.1]], 32, 28, .066),
    oculus(.93,.52,.051, 11, 36).rotateX(Math.PI / 2).translate(0,.01,0),
    oculus(.70,.41,.034, 38, 30).rotateX(Math.PI / 2).translate(0,.108,-.019),
  ]);
}

function vigilVeil() {
  return join([-1, 1].flatMap(side => [
    plate([[0,.03],[.25,.55],[.87,.78],[.69,.19],[.51,-.18],[.31,-.30]].map(([x,y]) => [x * side,y]) as [number, number][], .046, .026, 34).rotateY(.37 * side),
    tube([V(.27 * side,-.23,.088),V(.37 * side,-.51,.19),V(.62 * side,-.96,.098),V(.48 * side,-1.19,.16)], .043, 32, 14),
  ]));
}

function carryFrame() {
  const g: THREE.BufferGeometry[] = [];
  for (const x of [-.77, .77]) {
    g.push(strut(V(x, -.11, -.91), V(x, .03, 2.26), .105, 19));
    g.push(strut(V(x, -.11, 2), V(x * .8, .06, 2.94), .087, 38, .27));
    for (const z of [-.67, .11, .95, 1.8]) {
      g.push(strut(V(-.92, .04, z), V(.92, .04, z), .067, 24));
      g.push(tag(new THREE.TorusGeometry(.115, .028, 5, 12).rotateY(Math.PI / 2).translate(x, 0, z), 11));
    }
    g.push(plate([[-.17, -.7], [.14, -.67], [.22, -.22], [.19, .9], [.105, 1.2], [-.19, 1.1], [-.25, .15]], .025, .014, 6).translate(0, -.035, 0).rotateX(Math.PI / 2).translate(x * .54, .05, .68));
  }
  return join(g);
}

export function forgeEmber(phone: boolean, scythe: THREE.BufferGeometry) {
  const sides = phone ? 24 : 36;
  const chest = profile([[1.1,.44,.32,0],[1.35,.48,.37,0],[1.65,.49,.4,0],[1.98,.48,.36,0],[2.35,.5,.42,0],[2.63,.75,.5,-.04],[2.96,.86,.51,-.04],[3.24,.84,.48,-.07],[3.48,.59,.34,0],[3.60,.26,.25,0]], sides, 51, .10);
  const fabric = profile([[.025,1.07,.62,-.3],[.16,1.03,.58,-.29],[.39,.94,.56,-.25],[.8,.85,.5,-.17],[1.14,.73,.46,-.1],[1.53,.62,.4,-.06],[1.91,.58,.37,-.06],[2.24,.48,.37,-.04]], sides, 46, .145, .21);
  const drapes = join(Array.from({ length: 8 }, (_, i) => tail(-.90 + i * .26, i * 1.24, phone ? 8 : 16, i % 3 === 1 ? 6 : i % 3 === 0 ? 48 : 23)));
  const ribs = join([-1, 1].flatMap(s => Array.from({ length: 5 }, (_, j) => brassRib(s, j))));
  const collar = join([-1, 1].flatMap(s => [
    plate([[0,.04],[.25,.33],[.74,.43],[1.20,.20],[1.36,-.13],[1.11,-.34],[.33,-.23]].map(([x,y]) => [s * x, y]) as [number, number][], .19, .07, 45).rotateX(-.42).translate(0, 3.28, .05),
    tube([V(.25*s,3.46,.13),V(.59*s,3.57,.19),V(1.04*s,3.51,.23),V(1.28*s,3.25,.19)], .05, 37, 13),
    tube([V(.38*s,3.34,.28),V(.65*s,3.35,.41),V(.89*s,3.29,.42),V(1.22*s,3.13,.25)], .036, 38, 12),
  ]));
  const arm = join([
    profile([[0,.17,.15,0],[.17,.26,.23,.035],[.36,.29,.24,.067],[.59,.23,.19,.03],[.84,.17,.15,0],[1,.13,.105,0]], 13, 51, .052),
    ...[.24,.52,.80].map(y => tube([V(-.2,y,0),V(-.14,y+.05,.17),V(.07,y+.08,.22),V(.21,y+.03,.10)], .043, 38, 9)),
  ]);
  const forearm = join([
    profile([[0,.13,.12,0],[.28,.17,.136,0],[.5,.18,.136,.036],[.72,.165,.11,.05],[.9,.128,.115,.01],[1,.098,.085,0]], 12, 1, .045),
    plate([[-.14,.06],[.10,.05],[.177,.29],[.105,.88],[.035,1.03],[-.09,.77],[-.18,.28]], .11, .025, 45).translate(0, 0, .135),
    tube([V(.01,.08,.19),V(.085,.49,.235),V(.025,.97,.21)], .025, 37, 9),
  ]);
  const hand = join([
    facets(0,.035,.02,.205,.14,.133,51),
    ...[-.15,-.055,.052,.155].map((x, i) => tube([V(x,.065,.05),V(x * 1.38,.10,.20),V(x * 1.64,.025,.36 - .02 * i),V(x * 1.35,-.06,.405 - .028 * i)], .046, i % 2 ? 45 : 12, 8, 6)),
    tube([V(-.13,.02,-.03),V(-.245,-.105,.027),V(-.236,-.14,.17)], .058, 45, 8),
  ]);
  const heart = join([facets(0,0,0,.48,.71,.34,22,2), facets(0,.02,.25,.235,.46,.15,44), oculus(.54,.76,.075,45,28).translate(0,0,.04), oculus(.44,.63,.04,37,28).translate(0,0,.17)]);
  const shell = join([plate([[-.48,-.32],[-.61,.14],[-.38,.54],[.0,.62],[.41,.45],[.57,.11],[.42,-.31],[.0,-.48]], .18, .065, 45), oculus(.43,.48,.048,38,28).translate(0,.068,.12), oculus(.31,.36,.037,37,22).translate(0,.063,.16), facets(0,.04,.14,.17,.25,.115,36,0)]);
  const crown = join([
    oculus(.48,.15,.052,38,25).rotateX(Math.PI / 2),
    ...Array.from({ length: 7 }, (_, i) => {
      const a = Math.PI * (.12 + .76 * i / 6), x = Math.cos(a) * .47, z = Math.sin(a) * .18;
      return strut(V(x,0,z), V(x * 1.22, .22 + .17 * Math.sin(a), z * .67), .062, 37, .17);
    }),
    tube([V(-.48,-.08,0),V(-.53,-.34,-.08),V(-.44,-.9,-.20),V(-.54,-1.35,-.33)], .041, 11),
  ]);
  const sword = join([
    plate([[-.16,.34],[-.20,1.21],[-.37,2.31],[-.30,3.08],[-.06,3.47],[.225,3.23],[.31,2.6],[.15,1.38],[.21,.35]], .07, .05, 14).rotateX(Math.PI / 2),
    plate([[-.045,.53],[-.07,3.00],[0,3.22],[.09,2.81],[.03,.51]], .046, .015, 42).rotateX(Math.PI / 2).translate(0,.072,0),
    strut(V(0,0,-.58), V(0,0,.43), .079,11), strut(V(-.39,0,.38),V(.39,0,.38),.064,37,.7),
  ]);
  const oar = join([
    strut(V(0,0,-2.1),V(0,0,2.22),.075,61),
    plate([[-.10,1.64],[-.38,2.17],[-.51,3.27],[-.25,3.78],[.18,3.89],[.48,3.47],[.45,2.3],[.11,1.64]], .105,.065,24).rotateX(Math.PI / 2),
    plate([[-.25,3.30],[-.33,3.54],[-.15,3.79],[.19,3.85],[.39,3.52],[.28,3.34]], .119,.025,38).rotateX(Math.PI / 2),
    ...Array.from({ length: 7 }, (_, i) => oculus(.19,.29,.041,12,14).rotateY(i % 2 ? Math.PI / 2 : 0).translate(.08 * Math.sin(i), -i * .35, 1.52)),
  ]);
  const hook = join([
    plate([[-.12,.35],[-.41,1.38],[-.46,2.22],[-.15,3.06],[.54,3.60],[1.32,3.86],[.59,3.18],[.23,2.39],[.22,1.62],[.14,.39]], .15,.061,45).rotateX(Math.PI / 2),
    plate([[-.21,1.33],[-.29,2.23],[-.04,3.04],[.64,3.64],[1.32,3.86],[.65,3.18],[.19,2.51],[.13,1.36]], .16,.024,42).rotateX(Math.PI / 2),
    strut(V(0,0,-.54),V(0,0,.73),.085,11), oculus(.28,.29,.052,38,21).rotateX(.6),
  ]);
  const shatter = join([
    plate([[-.28,-.33],[-.68,.19],[-.15,.78],[.03,.32],[.51,.25],[.39,-.28],[.08,-.47]], .19,.06,45),
    tube([V(-.15,.68,.104),V(-.24,.24,.15),V(-.08,.15,.16),V(.02,-.35,.14)], .042,42,10),
    tube([V(-.59,.16,.18),V(-.22,.29,.20),V(.17,.22,.20),V(.43,.20,.195)], .025,37,11),
  ]);
  return { chest, fabric, drapes, ribs, collar, arm, forearm, hand, heart, shell, crown, sword, oar, hook,
    halo: funeraryHalo(), corona: brokenCorona(), reed: crossingBrow(), veil: vigilVeil(), frame: carryFrame(),
    mask: deathMask(false), heartMask: deathMask(true), scythe, shatter };
}

export type EmberGeometry = ReturnType<typeof forgeEmber>;
