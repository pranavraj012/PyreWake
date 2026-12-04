// The picture of a reach: its ground, walls, shrines and doors as meshes. Built when the reach streams in, disposed when it goes out.
// Every material is surface() (src/render/surface.ts); shadows as the arenas do it (DEPTH.still for the shadow pass).
import * as THREE from 'three';
import type { Tier } from '../core/quality.ts';
import type { TexSet } from '../render/assets.ts';
import { DEPTH, surface } from '../render/surface.ts';
import { makeEmbers, makeFires, makeSmoke } from '../render/ambient.ts';
import { progress } from '../game/progress.ts';
import type { Prop, Reach, Slab } from './reach.ts';
import { groundAt } from './ground.ts';
import { PersonView } from './personView.ts';
import type { MatFactory } from '../foes/ashfields/foeView.ts';
import { farSmoke, landMesh, rimField, rimProps } from './rim.ts';
import { makeBeacon, makeCrows, silhouette, windCloth } from './ashLook.ts';
import { Scatter } from './scatter.ts';

export interface ReachView {
  group: THREE.Group;
  /** Each door's leaf, by door id: the page slides it up as the flag turns on. */
  doors: Map<string, THREE.Object3D>;
  /** The open picture of a model door, by id (shown once the door's flag is set; the shut one is hidden then). */
  doorsOpen: Map<string, THREE.Object3D>;
  /** A person's stand-in figure, by the marker's id (the page shows it when the marker's `when` holds). Inscriptions have none. */
  people: Map<string, THREE.Object3D>;
  /** A pickup's small glow, by id (hidden once taken). */
  pickups: Map<string, THREE.Object3D>;
  /** Where light comes from (shrines, lamps, bowls): the page gives the nearest six to the fog's glow slots. w is the strength. */
  glows: { x: number; y: number; z: number; w: number }[];
  /** Shrine positions for the fog's glow slots, in the order they were given. */
  shrines: { x: number; y: number; z: number }[];
  /** Each frame: the people's idles, and (with a focus) what of the reach is near and in view. */
  update(dt: number, t: number, focus?: ReachFocus): void;
  dispose(): void;
}

/** The wall height when a blocker gives none. */
const WALL_H = 2.6;

type Vec3 = [number, number, number];

/** A closed convex solid from its triangles: normals point out, away from its centre. */
function convex(tris: Vec3[][], centre: Vec3): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [];
  for (const t of tris) {
    const [a, b, c] = t;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const mid = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
    const out = [mid[0] - centre[0], mid[1] - centre[1], mid[2] - centre[2]];
    const flip = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0;
    if (flip) n = n.map(x => -x);
    const l = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map(x => x / l);
    const order = flip ? [a, c, b] : [a, b, c];
    for (const p of order) { pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** Gives every vertex a material id (the surface shader reads it from aInfo.w, as the arena geometry does). */
function tag(g: THREE.BufferGeometry, id: number): THREE.BufferGeometry {
  if (g.attributes.aInfo) return g; // it carries its own ids
  const n = g.attributes.position.count, a = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) a.set([128, 128, 0, id], i * 4);
  g.setAttribute('aInfo', new THREE.BufferAttribute(a, 4, true));
  return g;
}

/** A box from x0..x1, z0..z1, from the floor `y0` up to `y1`. */
function boxGeo(x0: number, x1: number, z0: number, z1: number, y0: number, y1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** A sloped slab: the top rises from `from` to `to` across its length, and its sides go down to the floor at y = -1. */
function rampGeo(s: Extract<Slab, { kind: 'ramp' }>): THREE.BufferGeometry {
  const { x0, x1, z0, z1, axis, from, to } = s, lo = -1;
  // corner heights of the top, at the four corners
  const hAt = (x: number, z: number) => { const k = axis === 'x' ? (x - x0) / (x1 - x0) : (z - z0) / (z1 - z0); return from + (to - from) * k; };
  const A: Vec3 = [x0, hAt(x0, z0), z0], B: Vec3 = [x1, hAt(x1, z0), z0], C: Vec3 = [x1, hAt(x1, z1), z1], D: Vec3 = [x0, hAt(x0, z1), z1];
  const a: Vec3 = [x0, lo, z0], b: Vec3 = [x1, lo, z0], c: Vec3 = [x1, lo, z1], d: Vec3 = [x0, lo, z1];
  const quad = (p: Vec3, q: Vec3, r: Vec3, s2: Vec3): Vec3[][] => [[p, q, r], [p, r, s2]];
  const tris = [...quad(A, B, C, D), ...quad(a, b, B, A), ...quad(b, c, C, B), ...quad(c, d, D, C), ...quad(d, a, A, D), ...quad(a, b, c, d)];
  const centre: Vec3 = [(x0 + x1) / 2, (lo + Math.max(from, to)) / 2, (z0 + z1) / 2];
  return convex(tris, centre);
}

/** Set dressing: copies within this distance (m) of the hero draw as the full model, beyond it as the model's lo (src/world/scatter.ts). */
const HI_DIST = 30;
/** Small dressing is not drawn at all beyond this distance (m). */
const SMALL = new Set(['ashRubble', 'ashBones', 'ashEarth', 'ashBowl']), SMALL_CULL = 110;
/** A pickup uses its lo model beyond this distance (m); its beacon is not drawn beyond BEACON_FAR. */
const PICK_LO = 8, BEACON_FAR = 90;
/** A person is not posed beyond this distance (m) or off screen. */
const IDLE_FAR = 60;

const FR = new THREE.Frustum(), FM = new THREE.Matrix4(), SPH = new THREE.Sphere(undefined, 1);
const frustumOf = (cam: THREE.Camera) => FR.setFromProjectionMatrix(FM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse.copy(cam.matrixWorld).invert()));

/** What a reach needs each frame to choose what to draw: the camera, the sun's shadow camera, the hero. */
export interface ReachFocus { cam: THREE.Camera; sun: THREE.Camera | null; x: number; z: number }

/** Models that give light, and how strongly (the fog's glow slots). */
const GLOW_W: Record<string, number> = { ashShrine: 0.012, ashBowl: 0.004, ashPole: 0 };

/** Builds a reach's meshes under a new group. `pieces` holds the baked models by name (props and model doors); without them only the blocked-out shapes are drawn. */
/** The people's bodies, for a reach that has them (src/world/personView.ts): their baked geometry [drawn, shadow] by id, the scene, and their material. */
export interface Folk { geo: Map<string, [THREE.BufferGeometry, THREE.BufferGeometry]>; scene: THREE.Scene; mat: MatFactory }
/** Where each person stands and faces, and how, by reach (the marker gives x, z). */
const POSE: Record<string, { yaw: number; y?: number; clip?: string }> = {
  'pyre/ammaji': { yaw: -1.35 }, 'pyre/lohar': { yaw: 1.05 }, 'yard/lohar': { yaw: 2.14, y: -1.02, clip: 'pit' },
};

export function buildReach(reach: Reach, tex: TexSet, tier: Tier, pieces: Map<string, THREE.BufferGeometry> = new Map(), folk?: Folk): ReachView {
  const personAt = new Map<PersonView, THREE.Vector3>(), persons: PersonView[] = [], nears: { o: THREE.Object3D; pts: THREE.Vector3[]; d: number }[] = [];
  /** An atmosphere layer drawn only while the hero is within `d` m of one of its points. */
  const near = <T extends THREE.Object3D>(o: T, pts: THREE.Vector3[], d: number): T => { nears.push({ o, pts, d }); return o; };
  const people = new Map<string, THREE.Object3D>(), pickups = new Map<string, THREE.Object3D>();
  const group = new THREE.Group(), doors = new Map<string, THREE.Object3D>(), doorsOpen = new Map<string, THREE.Object3D>(), shrines: ReachView['shrines'] = [], glows: ReachView['glows'] = [];
  const geos: THREE.BufferGeometry[] = [], mats: THREE.Material[] = [];
  const ground = surface(tex, tier, { ash: 0.35 }), wall = surface(tex, tier, { ash: 0.6 }), stone = surface(tex, tier, { ash: 0.2 }), wood = surface(tex, tier, { ash: 0.45 }), piece = surface(tex, tier, { ash: 0.12 });
  mats.push(ground, wall, stone, wood, piece);
  // material ids in src/render/mats.ts: 21 ash ground, 16 rock wall, 36 rock stone, 17 bark
  const ids = new Map<THREE.Material, number>([[ground, 21], [wall, 16], [stone, 36], [wood, 17]]);
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = group) => {
    geos.push(tag(g, ids.get(m) ?? 16));
    const o = new THREE.Mesh(g, m);
    o.castShadow = true; o.receiveShadow = true; o.customDepthMaterial = DEPTH.still;
    parent.add(o); return o;
  };
  for (const s of reach.ground) {
    if (s.kind === 'box') { if (!s.unseen) mesh(boxGeo(s.x0, s.x1, s.z0, s.z1, s.top - 1, s.top), ground); }
    else if (s.kind === 'ramp') mesh(rampGeo(s), ground);
    // a void is a hole: nothing to draw
  }
  // the edge (module F art): where the rim pieces are baked, the walls are not drawn as slabs: banks of ash and earth rise from the walk's edge,
  // with ruined ghats, rubble, dead trees and bones along their foot and far ruins on the plain beyond (src/world/rim.ts). The walls stay solid.
  const rim = pieces.has('ashGhat0') && reach.blockers.some(b => b.kind === 'box' && (b.h === undefined || b.h > 0));
  let rimDressing: Prop[] = [];
  if (rim) {
    const f = rimField(reach), seed = [...reach.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7);
    rimDressing = rimProps(f, seed); // first: the ghats cut the bank the land is then made from
    for (const g of landMesh(f, tier.name === 'phone' ? 2 : 1.25, tier.name === 'phone' ? 10 : 6)) { const o = mesh(g, ground); o.castShadow = false; o.name = 'land'; }
    const smoke = farSmoke(f, seed);
    if (smoke.length) group.add(makeSmoke(smoke.flatMap(p => [p, p.clone().add(new THREE.Vector3(1.5, 6, 0.8)), p.clone().add(new THREE.Vector3(3.5, 13, 1.5))])));
  }
  for (const b of reach.blockers) {
    if (b.h === 0) continue; // solid but unseen: a prop stands there
    if (rim && b.kind === 'box') continue;
    // low walls are banks of ash and earth; tall ones are stone
    if (b.kind === 'box') mesh(boxGeo(b.x0, b.x1, b.z0, b.z1, -0.2, b.h ?? WALL_H), (b.h ?? WALL_H) <= 2.2 ? ground : wall);
    else mesh(new THREE.CylinderGeometry(b.r, b.r * 1.05, b.h ?? 2, 14).translate(b.x, (b.h ?? 2) / 2, b.z), stone);
  }
  // set dressing: one instanced mesh per model (a cloth pole brings its strip)
  const by = new Map<string, { x: number; y: number; z: number; yaw: number; s: number }[]>();
  const put = (model: string, x: number, y: number, z: number, yaw: number, s: number) => { const l = by.get(model) ?? []; l.push({ x, y, z, yaw, s }); by.set(model, l); };
  const small: THREE.Vector3[] = [], big: THREE.Vector3[] = [];
  for (const p of [...(reach.props ?? []), ...rimDressing]) {
    const y = p.y ?? 0, yaw = p.yaw ?? 0, s = p.s ?? 1;
    put(p.model, p.x, y, p.z, yaw, s);
    if (p.model === 'ashBowl') small.push(new THREE.Vector3(p.x, y + 0.22, p.z));
    if (p.lit && progress.get().burned.includes(p.lit)) { big.push(new THREE.Vector3(p.x, y + 1.2 * s, p.z)); glows.push({ x: p.x, y: y + 2.5 * s, z: p.z, w: 0.02 }); }
    if (p.model === 'ashPole') put('ashStrip', p.x, y + 2.52 * s, p.z, yaw, s);
    const w = GLOW_W[p.model];
    if (w) glows.push({ x: p.x, y: y + 0.4, z: p.z, w });
  }
  // the banyan and the far ruins are shapes against the pale horizon; the shroud strips move in the wind (src/world/ashLook.ts)
  const look = new Map<string, THREE.Material>();
  const matFor = (model: string): THREE.Material => {
    const k = model === 'ashBanyan' ? 'banyan' : model.endsWith('Far') ? 'far' : model === 'ashStrip' ? 'strip' : '';
    if (!k) return piece;
    let m = look.get(k);
    if (!m) { const b = surface(tex, tier, { ash: 0.12 }); m = k === 'banyan' ? silhouette(b, 0.85, 25, 170) : k === 'far' ? silhouette(b, 0.6, 25, 150) : windCloth(b); look.set(k, m); mats.push(m); }
    return m;
  };
  // the cold pyres: a few still smoulder, embers in the ash at their hearts and a thread of smoke (seeded per reach)
  const smoulder: THREE.Vector3[] = [], wisps: THREE.Vector3[] = [];
  {
    let sd = [...reach.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 3) >>> 0;
    const rr = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    for (const p of reach.props ?? []) {
      if (!p.model.startsWith('ashPyre') || (p.lit && progress.get().burned.includes(p.lit))) continue;
      const q = rr(), s = p.s ?? 1;
      if (q < 0.4) { smoulder.push(new THREE.Vector3(p.x, (p.y ?? 0) + 0.25 * s, p.z)); glows.push({ x: p.x, y: 0.6, z: p.z, w: 0.0025 }); }
      if (q < 0.15) wisps.push(new THREE.Vector3(p.x, (p.y ?? 0) + 0.8 * s, p.z));
    }
  }
  if (smoulder.length) group.add(near(makeEmbers(smoulder, { ...tier, particles: tier.particles * Math.min(1, smoulder.length / 6) * 0.5 }), smoulder, 70), near(makeFires(smoulder, 3, 0.16, 0.5), smoulder, 70));
  if (wisps.length) group.add(near(makeSmoke(wisps), wisps, 90));
  // crows over the banyan and over the reach
  if (pieces.has('ashGhat0')) {
    const bn = (reach.props ?? []).find(p => p.model === 'ashBanyan');
    const cx = reach.ground.reduce((a, g) => a + (g.x0 + g.x1) / 2, 0) / reach.ground.length, cz = reach.ground.reduce((a, g) => a + (g.z0 + g.z1) / 2, 0) / reach.ground.length;
    const rings: [number, number, number, number][] = [[cx + 20, 26, cz - 30, 22]];
    if (bn) rings.push([bn.x, 40 * (bn.s ?? 1) * 0.9, bn.z, 30], [bn.x - 20, 34, bn.z + 25, 18]);
    const crows = makeCrows(rings, tier.name === 'phone' ? 10 : 22); group.add(near(crows, rings.map(r => new THREE.Vector3(r[0], 0, r[2])), 130)); geos.push(crows.geometry); mats.push(crows.material as THREE.Material);
  }
  const scatters: Scatter[] = [], picks: { im: THREE.Mesh; hi: THREE.BufferGeometry; lo?: THREE.BufferGeometry; bc: THREE.Object3D; x: number; z: number }[] = [];
  for (const [model, list] of by) {
    const g = pieces.get(model); if (!g) continue;
    const far = model.endsWith('Far');
    // on the phone the models are the lo already: the "full" copies are then the ones near the hero (the only ones that cast a shadow)
    const phone = tier.name === 'phone', lo = pieces.get(model + '.lo') ?? (phone && !far ? g : undefined);
    // The Great Banyan fills the upper frame from the yard entrance even at this distance.
    const yardCanopy = model === 'ashBanyan' && reach.id === 'yard' && tier.name === 'high';
    scatters.push(new Scatter(group, model, g, lo, matFor(model), list.map(o => ({ ...o })), {
      hiDist: yardCanopy ? 160 : phone ? 22 : HI_DIST, hiK: phone ? 3 : 5, hiMin: phone ? 8 : 12,
      cullDist: SMALL.has(model) ? (phone ? SMALL_CULL / 2 : SMALL_CULL) : Infinity, depth: DEPTH.inst,
      cullK: phone && !far ? 18 : undefined, cullMin: 45,
      cast: model !== 'ashStrip' && model !== 'ashBanyan' && !far && model !== 'ashBones'
        && !(phone && reach.id === 'road' && (SMALL.has(model) || model === 'ashPole')),
    }));
  }
  for (const e of reach.entities) {
    if (e.kind === 'shrine') {
      const g = pieces.get('ashShrine');
      if (g) {
        const im = new THREE.Mesh(g, piece); im.position.set(e.x, 0, e.z); im.castShadow = im.receiveShadow = true; im.customDepthMaterial = DEPTH.still; group.add(im);
      } else {
        // a stone pier and a bowl on it
        mesh(boxGeo(e.x - 0.35, e.x + 0.35, e.z - 0.35, e.z + 0.35, -0.2, 1.0), stone);
        mesh(new THREE.CylinderGeometry(0.5, 0.3, 0.3, 12).translate(e.x, 1.15, e.z), stone);
      }
      shrines.push({ x: e.x, y: 1.35, z: e.z });
      glows.push({ x: e.x, y: 1.2, z: e.z, w: GLOW_W.ashShrine });
      small.push(new THREE.Vector3(e.x, 1.05, e.z + 0.35));
    } else if (e.kind === 'speak' && !e.id.startsWith('ins:') && folk?.geo.has(e.id)) {
      const [g, lo] = folk.geo.get(e.id)!, ps = POSE[reach.id + '/' + e.id] ?? { yaw: 0 };
      const pv = new PersonView(folk.scene, e.id as 'ammaji' | 'lohar', g, lo, folk.mat, e.x, e.z, ps.yaw, ps);
      group.add(pv.group); persons.push(pv); personAt.set(pv, new THREE.Vector3(e.x, 1, e.z)); people.set(e.id, pv.group); mats.push(pv.mesh.material as THREE.Material);
      pv.update(0, 0, null);
    } else if (e.kind === 'speak' && !e.id.startsWith('ins:')) {
      // a stand-in for a person until they have a model: a cloaked cone and a head
      const f = new THREE.Group();
      const body = mesh(new THREE.ConeGeometry(0.45, 1.5, 10).translate(0, 0.75, 0), wood, f), head = mesh(new THREE.SphereGeometry(0.17, 10, 8).translate(0, 1.62, 0), stone, f);
      void body; void head;
      f.position.set(e.x, 0, e.z); group.add(f); people.set(e.id, f);
    } else if (e.kind === 'pickup' && pieces.has('ashKauri')) {
      // the thing itself (a heap of cowries, the broken bar of pyre-iron, a bead on its thread) and its beacon: a soft column of light, motes, a glint
      const [model, col, s, dx] = e.give.kauri ? ['ashKauri', new THREE.Color(1.6, 1.25, 0.7), 1.4, 0.5] as const : e.give.iron ? ['ashIron', new THREE.Color(2.2, 0.75, 0.22), 1.5, 0] as const : ['ashBead', new THREE.Color(0.9, 1.1, 1.5), 2.4, 0] as const;
      const o = new THREE.Group(), y = Math.max(groundAt(reach, e.x, e.z) ?? 0, e.minH ?? 0) + (e.give.beads ? 0.12 : 0), im = new THREE.Mesh(pieces.get(model)!, piece);
      im.scale.setScalar(s); im.position.set(dx, 0, 0); im.rotation.y = e.x * 1.7; im.castShadow = im.receiveShadow = true; im.customDepthMaterial = DEPTH.still;
      const bc = makeBeacon(new THREE.Vector3(e.x + dx, y + 0.03, e.z), col, e.give.kauri ? 2.6 : 3.2);
      geos.push(bc.geometry); mats.push(bc.material as THREE.Material);
      // the beacon is a child of the thing (it places itself in world space), so it goes when the page hides the thing once taken
      o.add(im, bc); o.position.set(e.x, y, e.z); group.add(o); pickups.set(e.id, o);
      picks.push({ im, hi: pieces.get(model)!, lo: pieces.get(model + '.lo'), bc, x: e.x, z: e.z });
      glows.push({ x: e.x, y: y + 0.4, z: e.z, w: 0.004 });
    } else if (e.kind === 'pickup') {
      const o = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.0, 0.3) }));
      o.position.set(e.x, (e.minH ?? 0) + 0.35, e.z); group.add(o); pickups.set(e.id, o); geos.push(o.geometry); mats.push(o.material as THREE.Material);
      glows.push({ x: e.x, y: o.position.y, z: e.z, w: 0.003 });
    } else if (e.kind === 'door') {
      const gc = e.model ? pieces.get(e.model[0]) : undefined, go = e.model ? pieces.get(e.model[1]) : undefined;
      if (gc && go) {
        const at = new THREE.Vector3((e.x0 + e.x1) / 2, 0, (e.z0 + e.z1) / 2);
        const a = new THREE.Mesh(gc, piece), b = new THREE.Mesh(go, piece);
        for (const o of [a, b]) { o.position.copy(at); o.castShadow = o.receiveShadow = true; o.customDepthMaterial = DEPTH.still; group.add(o); }
        a.name = 'door:' + e.id; b.visible = false;
        doors.set(e.id, a); doorsOpen.set(e.id, b);
      } else {
        const leaf = mesh(boxGeo(e.x0, e.x1, e.z0, e.z1, 0, 2.4), wood);
        leaf.name = 'door:' + e.id;
        doors.set(e.id, leaf);
      }
    }
  }
  // fire: a small flame in each shrine and offering bowl, a great one on each lit pyre
  if (small.length) group.add(makeFires(small, 2, 0.22, 0.06));
  if (big.length) group.add(near(makeFires(big, 7, 1.7, 1.1), big, 90), near(makeSmoke(big), big, 90), near(makeEmbers(big, tier), big, 90));
  return {
    group, doors, doorsOpen, people, pickups, shrines, glows,
    update(dt, t, f) {
      if (!f) { for (const p of persons) if (p.group.visible) p.update(dt, t, null); return; }
      const fr = frustumOf(f.cam);
      // people are posed only while near and on screen (a body off screen is not seen to breathe)
      for (const p of persons) {
        if (!p.group.visible) continue;
        const at = personAt.get(p)!;
        if (Math.hypot(at.x - f.x, at.z - f.z) < IDLE_FAR && fr.intersectsSphere(SPH.set(at, 2.5))) p.update(dt, t, null);
      }
      for (const s of scatters) s.update(f.cam, f.sun, f.x, f.z);
      for (const c of nears) c.o.visible = c.pts.some(p => Math.hypot(p.x - f.x, p.z - f.z) < c.d);
      // a pickup within a few metres is the full model; the beacon of one far off is not drawn
      for (const k of picks) {
        const d = Math.hypot(k.x - f.x, k.z - f.z);
        const g = d < PICK_LO || !k.lo ? k.hi : k.lo;
        if (k.im.geometry !== g) k.im.geometry = g;
        k.bc.visible = d < BEACON_FAR;
      }
    },
    dispose() {
      for (const s of scatters) s.dispose();
      group.traverse(o => { if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); });
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      group.clear();
    },
  };
}

