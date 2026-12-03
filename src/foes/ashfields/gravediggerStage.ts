// The Gravedigger on a page: his graves in the floor, the earth he throws, the dirt on the lens, and his two staged moments with the offer of the
// hero's. One object a page drives around its crowd referee (src/combat/encounter.ts); it never steps the sim, it only reads it (every timing is the
// sim's stage clock), and every moment stops by polling the sim's state, so an interrupt, a death or a skipped frame never leaves it hanging.
//
//   "Buried to the Waist" (his grab; BURY: sink 0.6, pit 1.1, free 3.4, len 4.5)
//   t (s)     shot                         camera                                         the viewer must understand
//   0.0-0.6   medium, low, 3/4 behind hero  eased push-in, knee high                       his spade is coming down at the ground at your feet
//   0.6-1.1   wide, low, side-on            hard cut, static                               he levers the ground open; you drop in to the waist
//   1.1-3.4   POV in the pit, at the lip    locked on him, slow drift; a kick on each hit, you are stuck and he is filling the grave: three
//                                           the lens narrowing as he leans closer           spadefuls (scoop, swing back, throw at 1.62, 2.27, 2.92);
//                                                                                          each clump seen flying at the lens for 0.3 s, then wet
//                                                                                          earth on the glass, each darker; the mash prompt small,
//                                                                                          in the bottom of this shot (lowPrompt)
//   3.4-3.6   insert on the ground at the lip hard cut, him out of frame                   the earth breaks: the arm and the burning blade come through
//   3.6-3.95  low, a step back                hard cut                                       the hero rising out of it, blade up
//   3.95-4.5  medium, 3/4 front              eased pull-back, then the follow cam           you are out; he staggers back from the fire
//
//   "Into His Own Grave" (the hero's reward; RIDE: leap 0.5, hit 1.6, len 3.0). The offer, while the spade is stuck: low, side-on to the
//   stuck haft from the side away from the hero (the man heaving at it fills the frame, the hero across the shot), time at 0.35, the prompt.
//   0.0-0.85  medium, low, side-on on the   slow push in                                    you come in and your feet land on the haft (0.5); a beat
//             point of the haft he lands on                                                  of balance, crouched (time at 0.45); it springs under you
//                                                                                          and throws you up like a beam
//   0.85-1.6  low, under him, looking up    tilt up with the hero                          you are above him, blade down, falling on him (slowed)
//   1.6-2.05  insert: behind him and to his  hard cut; 100 ms hit-stop, shake               the blade's line down into his shoulder against the sky;
//             left, low, looking up past the                                                the hero above it, his body beyond the shoulder
//   2.05-3.0  wide, low, side-on             hard cut, slow drift                           he goes over backwards into a grave; you land in front
import * as THREE from 'three';
import { Moment, Offer, Prompt, offerSpec, type MomentSpec } from '../../game/moment.ts';
import { retime, warp, compose } from '../../game/rewardShots.ts';
import { sound } from '../../audio/sound.ts';
import type { Motor, Press } from '../../player/motor.ts';
import type { PlayerView } from '../../player/view.ts';
import type { Fx } from '../../render/impact.ts';
import { KHANDA } from '../../weapons/khanda.ts';
import { clip, type Clip } from '../../anim/pose.ts';
import { tagMat } from './foeView.ts';
import type { Gravedigger } from './gravedigger.ts';
import { BURY, HOLE, RIDE } from './gravediggerMoves.ts';
import { BURY_HEAP, CUT_TIP, DEATH_PIT, RIDE_PIT, type GravediggerView } from './gravediggerView.ts';

const E = (a: number, b: number, t: number) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

/** The Bury's beats, on the stage clock: the throws (each spadeful leaves the blade, and hits the lens a beat later). */
export const BURY_BEATS = { drive: 0.22, crack: 0.3, throw1: 1.62, hit1: 1.92, throw2: 2.27, hit2: 2.57, throw3: 2.92, hit3: 3.22, burst: BURY.free };
/** The three spadefuls: [throw, hit, how much earth]; each darker than the last. */
const SPADEFULS = [[BURY_BEATS.throw1, BURY_BEATS.hit1, 0.7], [BURY_BEATS.throw2, BURY_BEATS.hit2, 1.1], [BURY_BEATS.throw3, BURY_BEATS.hit3, 1.6]] as const;
/** The ride's beats: the haft springs, the blade lands. */
export const RIDE_BEATS = { land: 0.5, spring: 0.78, apex: 1.15, hit: RIDE.hit, off: 2.05, ground: 2.5 };
/** The text of the prompts (STYLE: short, a verb). */
export const DIGGER_PRESS = { mash: 'Dig free', ride: 'Ride the spade' };

// ---------------------------------------------------------------- earth: clods in the air
/** Lumps of earth and bone in flight: a small pool of meshes on the game's gravity, bouncing once and settling into the ground. */
export class Clods {
  readonly group = new THREE.Group();
  private items: { o: THREE.Mesh; v: THREE.Vector3; spin: THREE.Vector3; age: number; life: number; s: number }[] = [];
  private i = 0;
  constructor(scene: THREE.Scene, earth: THREE.Material, n = 48) {
    // a clod: a lumpy, squashed ball (not a die), the jitter fixed by vertex place so the seams stay shut
    const gE = new THREE.IcosahedronGeometry(1, 1), ep = gE.attributes.position;
    for (let i = 0; i < ep.count; i++) { const x = ep.getX(i), y = ep.getY(i), z = ep.getZ(i), j = 0.78 + 0.32 * (0.5 + 0.5 * Math.sin(x * 7.1 + y * 3.3 + z * 5.7)); ep.setXYZ(i, x * j * 1.15, y * j * 0.8, z * j); }
    gE.computeVertexNormals(); tagMat(gE, 59);
    const gB = tagMat(new THREE.CylinderGeometry(0.25, 0.32, 3, 5).rotateZ(1.2), 20);
    for (let k = 0; k < n; k++) { const o = new THREE.Mesh(k % 6 === 5 ? gB : gE, earth); o.visible = false; o.castShadow = k % 3 === 0; this.group.add(o); this.items.push({ o, v: V(), spin: V(), age: 9, life: 1, s: 0.1 }); }
    scene.add(this.group);
  }
  /** count lumps from p, along dir (spread 0-1), speed (m/s), size (m). */
  throw(p: THREE.Vector3, dir: THREE.Vector3, count: number, speed: number, spread = 0.35, size = 0.07, life = 1.6) {
    for (let k = 0; k < count; k++) {
      const it = this.items[this.i]; this.i = (this.i + 1) % this.items.length;
      it.o.position.copy(p).add(V((Math.random() - 0.5) * 0.15, (Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.15));
      it.v.copy(dir).normalize().add(V((Math.random() - 0.5) * 2 * spread, (Math.random() - 0.3) * spread, (Math.random() - 0.5) * 2 * spread)).normalize().multiplyScalar(speed * (0.6 + Math.random() * 0.6));
      it.spin.set(Math.random() * 9, Math.random() * 9, Math.random() * 9); it.age = 0; it.life = life * (0.7 + Math.random() * 0.6); it.s = size * (0.5 + Math.random());
      it.o.visible = true; it.o.scale.setScalar(it.s);
    }
  }
  /** count big lumps lobbed from p to arrive at `to` after `secs` (on the same gravity), gone just short of it (they become the earth on the lens). */
  lob(p: THREE.Vector3, to: THREE.Vector3, secs: number, count: number, size: number) {
    for (let k = 0; k < count; k++) {
      const it = this.items[this.i]; this.i = (this.i + 1) % this.items.length;
      const aim = to.clone().add(V((Math.random() - 0.5) * 0.25 * (k ? 1 : 0), (Math.random() - 0.5) * 0.15 * (k ? 1 : 0), (Math.random() - 0.5) * 0.25 * (k ? 1 : 0)));
      it.o.position.copy(p).add(V((Math.random() - 0.5) * 0.12, 0, (Math.random() - 0.5) * 0.12));
      it.v.copy(aim).sub(it.o.position).divideScalar(secs); it.v.y += 0.5 * 22 * secs;
      it.spin.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); it.age = 0; it.life = secs * 0.8; it.s = size * (k ? 0.35 + Math.random() * 0.4 : 1);
      it.o.visible = true; it.o.scale.setScalar(it.s);
    }
  }
  step(dt: number, ground: (x: number, z: number) => number) {
    for (const it of this.items) {
      if (!it.o.visible) continue;
      it.age += dt; if (it.age > it.life) { it.o.visible = false; continue; }
      const p = it.o.position, g = ground(p.x, p.z);
      it.v.y -= 22 * dt; p.addScaledVector(it.v, dt);
      if (it.life > 0.5 && p.y < g + it.s * 0.4) { p.y = g + it.s * 0.4; it.v.multiplyScalar(0.25); it.v.y = Math.abs(it.v.y) * 0.3; it.spin.multiplyScalar(0.3); }
      it.o.rotation.x += it.spin.x * dt; it.o.rotation.y += it.spin.y * dt; it.o.rotation.z += it.spin.z * dt;
      if (it.life > 0.5) it.o.scale.setScalar(it.s * (1 - E(it.life - 0.35, it.life, it.age)));
    }
  }
  clear() { for (const it of this.items) it.o.visible = false; }
}

// ---------------------------------------------------------------- the graves in the floor
interface Pit { g: THREE.Group; disc: THREE.Mesh; rim: THREE.Mesh; heap: THREE.Mesh; x: number; z: number; r: number; open: number; life: number; age: number }
/** Graves: a dark pit (its floor shaded black at the middle), a broken lip of thrown earth, and the heap of what came out. They open with a spray and fill back in. */
export class Graves {
  readonly group = new THREE.Group();
  private sim = new Map<number, Pit>();
  private extra: Pit[] = [];
  private mat: THREE.Material;
  private discG: THREE.BufferGeometry; private rimG: THREE.BufferGeometry; private heapG: THREE.BufferGeometry;
  constructor(scene: THREE.Scene, earth: THREE.Material) {
    this.mat = earth;
    // the floor of the pit: a disc, black in the middle, earth at the edge (the ao channel), a little sunk in its centre
    const d = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), n = d.attributes.position.count, info = new Uint8Array(n * 4), pos = d.attributes.position;
    for (let i = 0; i < n; i++) { const r = Math.hypot(pos.getX(i), pos.getZ(i)); info.set([Math.round(255 * Math.pow(r, 2.2) * 0.85), 128, 0, 59], i * 4); pos.setY(i, 0.012); }
    d.setAttribute('aInfo', new THREE.BufferAttribute(info, 4, true)); this.discG = d;
    // the lip: a lumpy ring of thrown earth
    const rg = new THREE.TorusGeometry(1, 0.2, 6, 26).rotateX(Math.PI / 2), rp = rg.attributes.position;
    for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), z = rp.getZ(i), a = Math.atan2(z, x), k = 1 + 0.25 * Math.sin(a * 5 + 1) + 0.15 * Math.sin(a * 11); rp.setY(i, Math.max(0, rp.getY(i)) * k * 1.4); }
    rg.computeVertexNormals(); this.rimG = tagMat(rg, 59, 200);
    const hg = new THREE.IcosahedronGeometry(1, 2), hp = hg.attributes.position;
    for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i), k = 1 + 0.18 * Math.sin(x * 7 + z * 5) + 0.12 * Math.sin(z * 11 - y * 3); hp.setXYZ(i, x * k, Math.max(-0.05, y) * k, z * k); }
    hg.computeVertexNormals(); this.heapG = tagMat(hg, 59, 220);
    scene.add(this.group);
  }
  private make(x: number, z: number, r: number, heapAt: number): Pit {
    const g = new THREE.Group(), disc = new THREE.Mesh(this.discG, this.mat), rim = new THREE.Mesh(this.rimG, this.mat), heap = new THREE.Mesh(this.heapG, this.mat);
    disc.receiveShadow = rim.receiveShadow = heap.receiveShadow = true; rim.castShadow = heap.castShadow = true;
    disc.scale.setScalar(r * 0.92); rim.scale.set(r, 1, r); heap.position.set(Math.sin(heapAt) * r * 1.55, 0, Math.cos(heapAt) * r * 1.55); heap.rotation.y = heapAt;
    g.add(disc, rim, heap); g.position.set(x, 0, z); this.group.add(g);
    return { g, disc, rim, heap, x, z, r, open: 0, life: HOLE.life, age: 0 };
  }
  /** A pit that is not a sim hole (the Bury's, the ride's grave, the death's): opens over `open` s, fills after `life` s. Returns it so it can be moved. */
  add(x: number, z: number, r: number, life: number, heapAt = Math.random() * 6.28) { const p = this.make(x, z, r, heapAt); p.life = life; this.extra.push(p); return p; }
  /** Follows the sim's holes (new ones open, old ones fill), and ages the extra pits. `ground` gives the floor height. */
  step(dt: number, d: Gravedigger | null, ground: (x: number, z: number) => number) {
    const seen = new Set<number>();
    for (const h of d?.holes ?? []) {
      seen.add(h.id);
      let p = this.sim.get(h.id);
      if (!p) { p = this.make(h.x, h.z, h.r, Math.atan2(h.x - (d!.x), h.z - (d!.z)) + 0.6); this.sim.set(h.id, p); }
      p.open = Math.min(1, p.open + dt / 0.25); this.shape(p, d!.holeDepth(h), ground);
    }
    for (const [id, p] of this.sim) if (!seen.has(id)) { p.g.removeFromParent(); this.sim.delete(id); }
    for (const p of this.extra) { p.age += dt; p.open = Math.min(1, p.open + dt / 0.3); this.shape(p, Math.max(0, 1 - p.age / p.life), ground); }
    this.extra = this.extra.filter(p => { if (p.age < p.life) return true; p.g.removeFromParent(); return false; });
  }
  private shape(p: Pit, depth: number, ground: (x: number, z: number) => number) {
    const o = E(0, 1, p.open), k = o * Math.pow(depth, 0.6);
    p.g.position.set(p.x, ground(p.x, p.z), p.z);
    p.disc.scale.setScalar(p.r * (0.3 + 0.62 * k)); p.rim.scale.set(p.r * (0.55 + 0.45 * o), Math.max(0.01, k), p.r * (0.55 + 0.45 * o));
    p.heap.scale.set(p.r * 0.55 * o, Math.max(0.01, 0.42 * k), p.r * 0.4 * o);
  }
  clear() { for (const p of this.sim.values()) p.g.removeFromParent(); this.sim.clear(); for (const p of this.extra) p.g.removeFromParent(); this.extra = []; }
}

// ---------------------------------------------------------------- the dirt on the lens
/** One clump of wet earth on the glass: a ragged outline (radius per angle), a crumb ring and grit, and a drip that runs down from its bottom. */
interface Clump { x: number; y: number; r: number; edge: number[]; crumbs: number[]; drip: number; dripV: number; dripW: number; tone: number }
/** Earth on the lens (the Bury's spadefuls) and the brown edges of the Shovelful's blinding: a canvas over the picture, under the HUD and the prompt.
 *  The earth is wet and dark: opaque warm-brown cores with a wet sheen, crumbly edges with grit flung round them, and drips that slide down. */
export class Dirt {
  readonly el: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  /** 0-1: how much earth is on the lens. */
  load = 0; private edge = 0; private clumps: Clump[] = []; private moving = false;
  constructor(parent: HTMLElement) {
    this.el = document.createElement('canvas'); this.el.className = 'dirt';
    Object.assign(this.el.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '2', opacity: '0' });
    parent.appendChild(this.el); this.g = this.el.getContext('2d')!;
  }
  /** A spadeful hits the lens: k 0.5-1.3, how big. Clumps land round the point it struck (low and to the middle), the biggest where it struck. */
  splat(k = 1) {
    const cx = 0.5 + (Math.random() - 0.5) * 0.36, cy = 0.6 + (Math.random() - 0.5) * 0.14, n = Math.round(2 + 5 * k);
    for (let i = 0; i < n; i++) {
      const main = i === 0, a = Math.random() * 6.283, d = main ? 0 : Math.pow(Math.random(), 0.8) * (0.22 + 0.25 * k);
      const r = main ? 0.05 + 0.06 * k : (0.018 + Math.random() * 0.05) * (1 - d * 0.9);
      const edge: number[] = [], crumbs: number[] = [];
      for (let e = 0; e < 11; e++) edge.push(0.78 + Math.random() * 0.34);
      for (let c = 0; c < 10 + 160 * r; c++) { const ca = Math.random() * 6.283, cd = 1.02 + Math.pow(Math.random(), 2.5) * 0.8; crumbs.push(Math.cos(ca) * cd, Math.sin(ca) * cd * 0.86, 0.015 + Math.random() * 0.045); }
      this.clumps.push({ x: cx + Math.cos(a) * d * 0.95, y: cy + Math.sin(a) * d * 0.55, r, edge, crumbs, drip: 0, dripV: Math.random() < 0.55 ? 0.05 + Math.random() * 0.12 : 0, dripW: 0.18 + Math.random() * 0.2, tone: Math.random() });
    }
    this.load = Math.min(1, this.load + 0.45 * k); this.moving = true;
  }
  /** Earth knocked off (a mash press shakes a little loose; the burst throws it all off). */
  shake(k: number) {
    this.load = Math.max(0, this.load - k);
    // the smallest clumps fall away first
    if (this.clumps.length) { this.clumps.sort((a, b) => b.r - a.r); this.clumps.length = Math.ceil(this.clumps.length * (1 - Math.min(0.5, k * 2))); this.moving = true; }
    if (this.load <= 0.01) this.clumps = [];
  }
  /** Draws: the brown edge `blind` (0-1); `dt` runs the drips. */
  step(blind: number, dt = 1 / 60) {
    blind = Math.max(blind, Math.min(0.85, this.load * 0.75));
    const w = this.el.clientWidth, h = this.el.clientHeight;
    for (const c of this.clumps) if (c.dripV > 0 && c.drip < 0.35) { c.drip += c.dripV * dt; this.moving = true; }
    if (w && (this.el.width !== Math.round(w / 2) || this.moving || Math.abs(this.edge - blind) > 0.02)) {
      this.el.width = Math.round(w / 2); this.el.height = Math.round(h / 2); this.moving = false; this.edge = blind;
      const g = this.g, W = this.el.width, H = this.el.height;
      g.clearRect(0, 0, W, H);
      if (blind > 0) { const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.22, W / 2, H / 2, Math.max(W, H) * 0.7); gr.addColorStop(0, 'rgba(40,24,12,0)'); gr.addColorStop(0.6, `rgba(52,32,16,${0.6 * blind})`); gr.addColorStop(1, `rgba(32,19,9,${0.96 * blind})`); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
      for (const c of this.clumps) this.clump(g, c, W, H);
    }
    this.el.style.opacity = this.clumps.length || blind > 0 ? '1' : '0';
  }
  private clump(g: CanvasRenderingContext2D, c: Clump, W: number, H: number) {
    const x = c.x * W, y = c.y * H, r = c.r * W, n = c.edge.length;
    // warm earth: dark umber, a little redder or yellower clump to clump
    const R = 58 + 18 * c.tone, G = 36 + 8 * c.tone, B = 18;
    // the drip: a tapering run of wet earth sliding down from under it
    if (c.drip > 0) {
      const dl = c.drip * H, dw = r * c.dripW;
      g.fillStyle = `rgba(${R - 14},${G - 10},${B - 6},0.92)`;
      g.beginPath(); g.moveTo(x - dw, y + r * 0.5); g.quadraticCurveTo(x - dw * 0.6, y + r * 0.6 + dl * 0.6, x, y + r * 0.6 + dl); g.quadraticCurveTo(x + dw * 0.6, y + r * 0.6 + dl * 0.6, x + dw, y + r * 0.5); g.fill();
      g.beginPath(); g.arc(x, y + r * 0.55 + dl, dw * 0.9, 0, 6.283); g.fill();
    }
    // the core: an opaque ragged lump
    g.beginPath();
    const pt = (e: number) => { const a = (e % n) / n * 6.283, rr = r * c.edge[e % n]; return [x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.86]; };
    // a smooth, lumpy outline: curves through the midpoints, each edge point a control
    const m0 = pt(0), m1 = pt(1); g.moveTo((m0[0] + m1[0]) / 2, (m0[1] + m1[1]) / 2);
    for (let e = 1; e <= n; e++) { const a = pt(e), b = pt(e + 1); g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
    g.closePath();
    const core = g.createRadialGradient(x - r * 0.2, y - r * 0.25, r * 0.05, x, y, r * 1.15);
    core.addColorStop(0, `rgba(${R + 22},${G + 14},${B + 8},1)`); core.addColorStop(0.45, `rgba(${R - 8},${G - 8},${B - 4},1)`); core.addColorStop(1, `rgba(${R - 26},${G - 20},${B - 10},0.97)`);
    g.fillStyle = core; g.fill();
    // the wet sheen: a hard little highlight near the top
    g.fillStyle = 'rgba(190,150,110,0.28)'; g.beginPath(); g.ellipse(x - r * 0.28, y - r * 0.35, r * 0.22, r * 0.09, -0.5, 0, 6.283); g.fill();
    // the crumbly edge and the grit flung round it
    for (let i = 0; i < c.crumbs.length; i += 3) {
      const px = x + c.crumbs[i] * r, py = y + c.crumbs[i + 1] * r, cr = c.crumbs[i + 2] * r + 0.6;
      g.fillStyle = i % 2 ? `rgba(${R - 20},${G - 16},${B - 8},0.95)` : `rgba(${R + 30},${G + 20},${B + 10},0.85)`;
      g.beginPath(); g.arc(px, py, cr, 0, 6.283); g.fill();
    }
  }
  clear() { this.load = 0; this.clumps = []; this.moving = true; }
  dispose() { this.el.remove(); }
}

// ---------------------------------------------------------------- the hero's clips in the two moments
let burstClip: Clip | null = null, rideClip: Clip | null = null;
/** Bursting out of the pit: the rising cut, the blade coming up out of the earth on fire. */
export function heroBurst(): Clip { return burstClip ??= retime('gdBurst', KHANDA.clips.risingCut, BURY.len - BURY.free, warp([[0, 0.1], [0.22, 0.28], [0.5, 0.5], [1.05, 1.1]])); }
/** The ride: crouched on the haft, in the air blade down, then the plunge into his shoulder at RIDE.hit. */
export function heroRide(): Clip {
  if (rideClip) return rideClip;
  const c = compose('gdRide', RIDE.len, [{ src: KHANDA.clips.plunge, hit: 0.3, at: 1.3, k: 1 }, { src: KHANDA.clips.plungeHit, hit: 0.0, at: RIDE.hit, k: 1.05 }]);
  // crouched on the haft, feet on it, the sword arm out for balance; the knees load before the spring
  const k0 = c.keys[0] as unknown as Record<string, number>;
  const crouch = (t: number, low: number) => ({ ...k0, t, air: 1, hy: -0.18 - 0.12 * low, hp: 18 + 10 * low, sp: 10 + 6 * low, np: -14, re: 40, rl: 0.4, be: -40, le: 40, ll: 0.3, fly: 0.03, fry: 0.03, flz: 0.2, frz: -0.24, flp: 0, frp: 0 });
  const keys = [...c.keys.filter(k => k.t < 0.46 || k.t > 0.79), crouch(0.5, 0.6), crouch(0.58, 0.2), crouch(0.74, 1)].sort((a, b) => a.t - b.t) as typeof c.keys;
  return rideClip = clip('gdRide', { ...c, keys });
}

// ---------------------------------------------------------------- the prompt, low in the shot
let lowStyle = false;
/** A Prompt that sits low and small in the frame (the bottom fifth, under the subject, never over a face), for the Gravedigger's two moments.
 *  The region page can make its own quick-time prompt with this too, so it reads the same as on the test stage. */
export function lowPrompt(app: HTMLElement): Prompt {
  if (!lowStyle) {
    lowStyle = true;
    const st = document.createElement('style');
    st.textContent = '.gd-low{position:absolute;inset:0;pointer-events:none;z-index:6}.gd-low .qte{bottom:6.5%;transform:translateX(-50%) scale(.56);transform-origin:50% 100%;gap:6px}.gd-low .qte kbd{box-shadow:0 0 22px #ff7a1e80}';
    document.head.appendChild(st);
  }
  const box = document.createElement('div'); box.className = 'gd-low'; app.appendChild(box);
  return new Prompt(box);
}

// ---------------------------------------------------------------- the stage
export interface DiggerStageOpts {
  scene: THREE.Scene;
  /** Where the overlay and the prompt go (the page's #app). */
  app: HTMLElement;
  d: Gravedigger;
  view: GravediggerView;
  m: Motor;
  pv: PlayerView;
  fx: Fx;
  /** Material for the earth (graves, clods): a surface() material with world: false. */
  earth: THREE.Material;
  /** The floor height at (x, z) (0 on a flat stage). */
  ground?: (x: number, z: number) => number;
  /** The input device, for the prompt's key. */
  device?: () => 'keys' | 'pad' | 'touch';
  /** false: the page shows its own prompts and takes the ride press itself (the region: Spawns.prompt() and its jump press); the stage then never
   *  shows its Prompt, and press() only knocks earth off the lens. Default true (the test stage: attack rides, the stage prompts). */
  prompts?: boolean;
}

/** Drives the Gravedigger's staging on a page. Call, each step: press() before the referee (it takes the ride press), rate() for the step's time scale,
 *  step() after the referee. Each frame: hero() before the hero view's update, camera() (true: it took the camera), settle() after the follow camera. */
export class DiggerStage {
  readonly moment = new Moment();
  readonly qte: Prompt;
  readonly graves: Graves;
  readonly clods: Clods;
  readonly dirt: Dirt;
  /** 'bury' | 'ride' | null: the moment on now. */
  staged: 'bury' | 'ride' | null = null;
  private o: DiggerStageOpts;
  private offer: Offer;
  private ground: (x: number, z: number) => number;
  private buryPit: ReturnType<Graves['add']> | null = null;
  private crack: THREE.Mesh;
  private done = new Set<string>();
  private hitAt = -1;
  /** Real seconds stepped (the hit-stops count these, so they hold the same on any frame rate and in a headless run). */
  private real = 0;
  private heroHid = false;
  private from = V(); private landAt = V(); private airFrom = V(); private P = V(); private shoulder = V();
  private lastStage = 0; private dead = false;
  private off = V(); private tumble = 0;

  constructor(o: DiggerStageOpts) {
    this.o = o; this.ground = o.ground ?? (() => 0);
    this.qte = lowPrompt(o.app);
    this.graves = new Graves(o.scene, o.earth);
    this.clods = new Clods(o.scene, o.earth);
    this.dirt = new Dirt(o.app);
    this.offer = new Offer(this.moment, this.offerShot(), (_r, secs) => { if (o.prompts !== false) this.qte.show('attack', DIGGER_PRESS.ride, secs, this.dev()); });
    this.crack = new THREE.Mesh(tagMat(new THREE.PlaneGeometry(1, 1, 8, 1).rotateX(-Math.PI / 2).translate(0, 0.015, 0.5), 59, 20), o.earth);
    this.crack.visible = false; o.scene.add(this.crack);
  }
  private dev() { return this.o.device?.() ?? 'keys'; }

  /** The time scale for this step: the offer's slow time, the ride's slow fall and its hit-stop. */
  rate(): number {
    const d = this.o.d;
    if (this.staged === 'ride') {
      const t = d.stage;
      if (t >= RIDE_BEATS.hit) { if (this.hitAt < 0) this.hitAt = this.real * 1000; if (this.real * 1000 - this.hitAt < 100) return 0.02; return 1; }
      return t > RIDE_BEATS.apex ? 0.55 : t > RIDE_BEATS.land && t < RIDE_BEATS.spring ? 0.45 : 1;
    }
    if (this.staged === 'bury') {
      const t = d.stage;
      if (t >= BURY.free) { if (this.hitAt < 0) this.hitAt = this.real * 1000; if (this.real * 1000 - this.hitAt < 80) return 0.03; }
      return t > BURY.sink && t < BURY.sink + 0.2 ? 0.6 : 1;
    }
    return this.moment.active ? this.moment.rate(0) : 1;
  }

  /** The step's presses: a press while the ride is offered takes the ride (and is not a swing); a press in the pit knocks earth off the lens. */
  press(ev: Press[]): Press[] {
    const d = this.o.d, hit = ev.some(e => e.a === 'attack' && !e.up);
    if (hit && this.qte.on && !this.staged && d.mode === 'stuck' && d.ride()) { this.qte.hide(); return ev.filter(e => !(e.a === 'attack' && !e.up)); }
    if (hit && this.staged === 'bury' && d.stage >= BURY.pit && d.stage < BURY.free) { this.dirt.shake(0.07); this.moment.kick(0.12); }
    return ev;
  }

  /** After the referee's step. dt: real seconds; t: the page clock. */
  step(dt: number, t: number) {
    this.real += dt;
    const { d, m, fx, view } = this.o;
    // the graves follow the sim; a hole that opened this step sprays earth
    for (const n of d.notes) {
      const P = V(n.x ?? d.x, this.ground(n.x ?? d.x, n.z ?? d.z), n.z ?? d.z);
      if (n.e === 'dig' || n.e === 'slam') { this.clods.throw(P.clone().setY(P.y + 0.1), UP, n.e === 'dig' ? 14 : 8, 5.5, 0.6, 0.08); fx.puffs.emit(P, 10, 2.2, 0.9, t); sound.play('slam', { gain: 0.7, x: P.x, z: P.z }); this.moment.kick(0.25); }
      else if (n.e === 'pull') { this.clods.throw(P.clone().setY(P.y + 0.1), UP, 6, 3.5, 0.5, 0.06); sound.play('scrape', { gain: 0.6, x: P.x, z: P.z }); }
      else if (n.e === 'shovel') { const dir = V(Math.sin(d.yaw), 0.18, Math.cos(d.yaw)); this.clods.throw(view.tip.clone(), dir, 22, 13, 0.32, 0.06, 1.2); fx.puffs.emit(view.tip.clone().setY(0.3), 6, 3, 1.0, t); sound.play('whooshH', { gain: 0.6, x: d.x, z: d.z }); }
      else if (n.e === 'trip') { fx.puffs.emit(V(m.x, 0, m.z), 6, 1.6, 0.7, t); sound.play('land', { gain: 0.6, x: m.x, z: m.z }); }
    }
    if (d.dead && !this.dead) { this.dead = true; const p = this.local(DEATH_PIT); this.graves.add(p.x, p.z, 1.25, 14); }
    this.graves.step(dt, d, this.ground);
    this.clods.step(dt, this.ground);

    // the staged moments follow the sim's own state: start when it stages one, stop the frame it ends (or is cut short)
    const want = m.dead ? null : d.staging;
    if (want !== this.staged) {
      if (this.staged) this.end();
      if (want) this.begin(want);
    }
    if (this.staged === 'bury') this.buryStep(t);
    else if (this.staged === 'ride') this.rideStep(t);
    this.lastStage = d.stage;
    // the offer of the ride: the low looming shot while the spade is stuck, then the press
    this.offer.step(dt, !this.staged && d.mode === 'stuck' && d.open > 0 && !m.dead ? 'ride' : null, d.open, this.staged !== null);
    this.qte.step(dt);
    if (this.qte.on && !this.staged && d.mode !== 'stuck' && d.mode !== 'bury') this.qte.hide();
    this.dirt.step(Math.min(1, d.blind * 1.4), dt);
    document.body.classList.toggle('letter', this.moment.letterbox);
    // first person: the hero's body, eye trail and blade trail out of the lens
    const hide = this.moment.hideHero;
    if (hide !== this.heroHid) { this.heroHid = hide; this.o.pv.group.visible = !hide; this.o.pv.eye.mesh.visible = !hide; this.o.pv.blade.mesh.visible = !hide; }
  }

  /** The hero's drawn offset and roll for this frame: add `out` to the page's own offset (its floor height), set pv.tumble to the return. */
  hero(out: THREE.Vector3): number { out.copy(this.off); return this.tumble; }

  /** The staged camera, if any. Returns false when the page's follow camera should run. */
  camera(cam: THREE.PerspectiveCamera, dt: number, t: number): boolean {
    return this.moment.active && this.moment.camera(cam, dt, this.staged ? this.o.d.stage : 0, t);
  }
  /** After the follow camera: eases out of a moment's last shot. */
  settle(cam: THREE.PerspectiveCamera, dt: number) { this.moment.settle(cam, dt); }

  /** Everything back to nothing (a fresh fight, a reload of the reach). */
  reset() {
    if (this.staged) this.end();
    this.moment.reset(); this.offer.reset(); this.qte.hide(); this.graves.clear(); this.clods.clear(); this.dirt.clear(); this.dead = false;
    document.body.classList.remove('letter');
  }
  dispose() { this.reset(); this.graves.group.removeFromParent(); this.clods.group.removeFromParent(); this.crack.removeFromParent(); this.dirt.dispose(); }

  // ---- helpers
  /** A point in his space (he faces +z) to the world, on the floor. */
  private local(p: number[] | THREE.Vector3, out = V()) {
    const d = this.o.d, x = (p as number[])[0] ?? (p as THREE.Vector3).x, y = (p as number[])[1] ?? (p as THREE.Vector3).y, z = (p as number[])[2] ?? (p as THREE.Vector3).z, c = Math.cos(d.yaw), s = Math.sin(d.yaw);
    return out.set(d.x + x * c + z * s, y, d.z - x * s + z * c);
  }
  private once(name: string, t: number, at: number, f: () => void) { if (t >= at && !this.done.has(name)) { this.done.add(name); f(); } }

  private begin(kind: 'bury' | 'ride') {
    const { m, d } = this.o;
    this.staged = kind; this.done.clear(); this.hitAt = -1; this.off.set(0, 0, 0); this.tumble = 0; this.lastStage = 0;
    this.qte.hide(); this.dirt.clear();
    this.from.set(m.x, 0, m.z);
    if (kind === 'bury') this.moment.start(this.burySpec());
    else { this.landAt.copy(this.local([0, 0, 2.15])); this.moment.start(this.rideSpec()); }
    void d;
  }
  private end() {
    const { m, pv } = this.o;
    // the hero's place: wherever the scene left him drawn is where he stands now
    if (this.staged === 'ride') { m.x += this.off.x; m.z += this.off.z; }
    this.staged = null; this.off.set(0, 0, 0); this.tumble = 0; pv.tumble = 0;
    if (m.state === 'clip' && (m.clip === heroBurst() || m.clip === heroRide())) m.interrupt();
    this.moment.stop(); this.qte.hide(); this.dirt.clear(); this.crack.visible = false;
    if (this.buryPit) { this.buryPit.life = Math.min(this.buryPit.life, this.buryPit.age + 6); this.buryPit = null; }
  }

  // ---------------------------------------------------------------- Buried to the Waist
  private toHim() { const { m, d } = this.o, dx = d.x - m.x, dz = d.z - m.z, l = Math.hypot(dx, dz) || 1; return { ux: dx / l, uz: dz / l, sx: -dz / l, sz: dx / l, l }; }
  private burySpec(): MomentSpec {
    const { m, view, d } = this.o, H = V();
    return {
      letterbox: true, snap: true,
      // first person from the pit to the burst
      get first() { return d.stage >= BURY.pit && d.stage < BURY.free; },
      frame: (t, eye, at) => {
        const { ux, uz, sx, sz } = this.toHim(), hx = m.x, hz = m.z;
        if (t < BURY.sink) {
          // 3/4 behind the hero, knee high, pushing in: the spade coming down at his feet
          const k = E(0, BURY.sink, t);
          eye.set(hx - ux * (2.9 - 0.6 * k) + sx * (1.5 - 0.2 * k), 0.95 - 0.2 * k, hz - uz * (2.9 - 0.6 * k) + sz * (1.5 - 0.2 * k));
          at.set(hx + ux * 0.9, 1.15 - 0.25 * k, hz + uz * 0.9); return 50 - 6 * k;
        }
        if (t < BURY.pit) {
          // side-on, low and wide: the ground opening, the hero dropping in, him heaving on the lever
          eye.set(hx + ux * 1.0 + sx * 5.6, 0.6, hz + uz * 1.0 + sz * 5.6);
          at.set(hx + ux * 1.0, 1.05, hz + uz * 1.0); return 46;
        }
        if (t < BURY.free) {
          // his own eyes, at the lip of the pit: looking up at him over the earth; a jolt on each spadeful, a slow sick drift between
          view.bonePos('head', H);
          const jolt = this.joltAt(t), sw = 0.06 * Math.sin(t * 1.3), k = E(BURY.pit, BURY.pit + 0.35, t);
          eye.set(hx + sx * sw - ux * 0.05, 0.34 + 0.02 * Math.sin(t * 2.1) - 0.05 * jolt, hz + sz * sw - uz * 0.05);
          at.set(H.x * 0.85 + hx * 0.15 + sx * 0.2 * Math.sin(t * 0.8), (H.y - 0.5) * k + 0.6 * (1 - k) - 0.6 * jolt, H.z * 0.85 + hz * 0.15 + sz * 0.2 * Math.sin(t * 0.8));
          // the lens narrows a little on each spadeful: he looms
          let n = 0; for (const [, h] of SPADEFULS) if (t >= h) n++;
          return 76 - 4 * n - 3 * jolt;
        }
        if (t < BURY.free + 0.2) {
          // the insert: on the ground at the lip, side-on, him out of frame: the earth breaking and the arm and the burning blade coming through it
          eye.set(hx - ux * 0.9 + sx * 2.0, 0.28, hz - uz * 0.9 + sz * 2.0);
          at.set(hx + ux * 0.1, 0.35 + 0.5 * E(BURY.free, BURY.free + 0.2, t), hz + uz * 0.1); return 40;
        }
        if (t < BURY.free + 0.55) {
          // the hero rising out of it, the blade up: low, a step back, him at the edge of the frame
          const k = E(BURY.free + 0.2, BURY.free + 0.55, t);
          eye.set(hx - ux * 1.6 + sx * 2.6, 0.5 + 0.2 * k, hz - uz * 1.6 + sz * 2.6);
          at.set(hx + ux * 0.6, 1.0 + 0.3 * k, hz + uz * 0.6); return 48;
        }
        // 3/4 front of the hero, pulling back: he is out, the man staggering away from the fire
        const k = E(BURY.free + 0.55, BURY.len, t);
        eye.set(hx + ux * (1.6 + 0.4 * k) + sx * (2.6 + 0.8 * k) - ux * 0.0, 1.35 + 0.35 * k, hz + uz * (1.6 + 0.4 * k) + sz * (2.6 + 0.8 * k));
        at.set((hx + d.x) * 0.5, 1.25, (hz + d.z) * 0.5); return 54 + 4 * k;
      },
    };
  }
  /** The lens jolting back as earth hits it. */
  private joltAt(t: number) { let j = 0; for (const [, h] of SPADEFULS) if (t >= h) j = Math.max(j, Math.exp(-(t - h) * 9) * (t - h < 0.05 ? (t - h) / 0.05 : 1)); return j; }

  private buryStep(t: number) {
    const { d, m, pv, fx, view } = this.o, s = d.stage;
    const { ux, uz } = this.toHim();

    // the hero sinks waist deep and is thrown out again (heroSink), bobbing as earth hits him
    const sink = d.sink;
    this.off.set(0, -0.98 * sink, 0); this.tumble = 0;
    // facing him
    m.yaw = Math.atan2(ux, uz);
    // the beats
    const tipW = V(m.x - ux * 0.45, this.ground(m.x, m.z), m.z - uz * 0.45);
    this.once('drive', s, BURY_BEATS.drive, () => { sound.play('slam', { gain: 0.9, x: tipW.x, z: tipW.z }); sound.play('thud', { gain: 0.8 }); this.clods.throw(tipW.clone().setY(0.15), UP, 10, 4.5, 0.6, 0.07); fx.puffs.emit(tipW, 10, 2.4, 0.9, t); this.moment.kick(0.55); });
    // the crack runs from the blade to the hero's feet and splits round him
    if (s >= BURY_BEATS.crack && s < BURY.pit + 0.2) {
      const k = E(BURY_BEATS.crack, BURY.sink, s);
      this.crack.visible = true; this.crack.position.copy(tipW).setY(this.ground(tipW.x, tipW.z)); this.crack.rotation.y = Math.atan2(-ux, -uz); this.crack.scale.set(0.12 + 0.25 * k, 1, 0.1 + 1.0 * k);
    } else this.crack.visible = false;
    this.once('sink', s, BURY.sink, () => {
      this.buryPit = this.graves.add(m.x, m.z, 0.95, 60, Math.atan2(BURY_HEAP[0], BURY_HEAP[2]) + d.yaw);
      this.clods.throw(V(m.x, 0.2, m.z), UP, 24, 5, 0.9, 0.09); fx.puffs.emit(V(m.x, 0, m.z), 18, 3, 1.2, t);
      sound.play('break', { gain: 0.8, x: m.x, z: m.z }); sound.play('hurt', { gain: 0.5 }); this.moment.kick(0.8);
    });
    this.once('pit', s, BURY.pit, () => { if (this.o.prompts !== false) this.qte.show('attack', DIGGER_PRESS.mash, BURY.free - BURY.pit, this.dev()); sound.play('thud', { gain: 0.6 }); });
    // a spadeful: off his blade at the throw, at the lens a beat later
    SPADEFULS.forEach(([a, b, k], i) => {
      const n = 't' + i;
      // the lens is at the hero's eye in the pit (0.34 m up): the clump arrives there at the hit, in the stage's own seconds
      this.once(n, s, a, () => { const eye = V(m.x, 0.34, m.z), from = this.local([-0.05, 1.5, 0.95]); this.clods.lob(from, eye, b - a, 5, 0.17 + 0.03 * i); this.clods.throw(from.clone(), V(-uz, 0.8, ux), 5, 2.2, 0.6, 0.045, 0.8); sound.play('whooshH', { gain: 0.55, x: d.x, z: d.z }); });
      this.once(n + 'h', s, b, () => { this.dirt.splat(k); this.moment.kick(0.3 + 0.25 * k); sound.play('thud', { gain: 0.8 + 0.15 * k }); sound.play('land', { gain: 0.7 }); fx.puffs.emit(V(m.x, 0.1, m.z), 8, 1.4, 0.8, t); });
    });
    // the burst: the earth thrown off, the blade's fire, him thrown back
    if (s >= BURY.free && !this.done.has('burst')) {
      this.done.add('burst'); this.dirt.clear(); this.qte.hide();
      m.beginClip(heroBurst());
      const hand = V(m.x + ux * 0.3, 0.9, m.z + uz * 0.3);
      this.clods.throw(V(m.x, 0.3, m.z), UP, 18, 6, 0.8, 0.08); fx.puffs.emit(V(m.x, 0, m.z), 14, 3.0, 1.1, t);
      fx.bursts.add('fire', hand.clone(), 2.4, 0.5, t); fx.bursts.add('flare', hand.clone().setY(1.4), 2.6, 0.3, t); fx.bursts.add('ring', V(m.x, 0.05, m.z), 2.6, 0.5, t);
      fx.sparks.emit(hand, UP, 90, 7, 1.4, 1.0, t);
      sound.play('erupt', { gain: 0.9 }); sound.play('fire', { gain: 0.9 }); this.moment.kick(1);
    }
    // the hero's clip runs on the stage clock from the burst (the referee stops nothing now: he is no longer held)
    if (s >= BURY.free && m.clip === heroBurst()) m.t = s - BURY.free;
    if (s >= BURY.free && s < BURY.free + 0.5 && Math.random() < 0.5) fx.sparks.emit(pv.tip.clone(), UP, 3, 1.6, 0.8, -1.4, t);
  }

  // ---------------------------------------------------------------- Into His Own Grave
  /** The offer: low, side-on to the stuck haft from the side away from the hero (so he is across the shot, never in front of it): the man
   *  heaving at his stuck spade fills the frame, the hero beyond. A slow push in. */
  private offerShot(): MomentSpec {
    const { d, m } = this.o, T = V(), M = V();
    return {
      letterbox: true, rate: () => 0.35,
      frame: (t, eye, at) => {
        const fx = Math.sin(d.yaw), fz = Math.cos(d.yaw), px = -fz, pz = fx;
        this.local(CUT_TIP, T); M.set((d.x + T.x) / 2, 0, (d.z + T.z) / 2);
        const side = (m.x - M.x) * px + (m.z - M.z) * pz > 0 ? -1 : 1, u = Math.min(1, t / 1.2), dist = 4.4 - 0.7 * u;
        eye.set(M.x + px * side * dist - fx * 0.6, 0.55, M.z + pz * side * dist - fz * 0.6);
        at.set(M.x, 1.0, M.z); return 50 - 3 * u;
      },
    };
  }
  private rideSpec(): MomentSpec {
    const { d, m, view } = this.o, S2 = V(), F = V();
    return {
      letterbox: true, snap: true,
      frame: (t, eye, at) => {
        const c = Math.cos(d.yaw), s = Math.sin(d.yaw), fx = Math.sin(d.yaw), fz = Math.cos(d.yaw), sx = c, sz = -s; void sx;
        const side = 1, px = -fz * side, pz = fx * side; // his left, in the world
        const hp = this.P;
        if (t < RIDE_BEATS.spring + 0.07) {
          // side-on medium on the point of the haft he lands on, low: the hero comes in, his feet land on it, he balances, it springs under him
          const k = E(0, RIDE_BEATS.land, t), hf = this.haftAt(F);
          eye.set(hf.x + px * (4.0 - 0.9 * k), 0.75, hf.z + pz * (4.0 - 0.9 * k));
          at.set(hf.x + fx * 0.2, 0.95 + 0.25 * k, hf.z + fz * 0.2); return 46 - 4 * k;
        }
        if (t < RIDE_BEATS.hit) {
          // under him, in front, looking up: the hero falling out of the sky at him, blade down
          const k = E(RIDE_BEATS.spring, RIDE_BEATS.hit, t);
          eye.set(d.x + fx * 3.6 + px * 1.6, 0.4, d.z + fz * 3.6 + pz * 1.6);
          F.set(hp.x * 0.6 + d.x * 0.4, Math.max(1.8, hp.y * 0.7 + 1.0 * 0.3), hp.z * 0.6 + d.z * 0.4); at.copy(F); return 58 - 6 * k;
        }
        if (t < RIDE_BEATS.off) {
          // the insert: close on the shoulder, the blade in it
          view.bonePos('upperArm.L', S2);
          const k = E(RIDE_BEATS.hit, RIDE_BEATS.off, t);
          eye.set(S2.x - fx * 1.5 + px * 1.5, S2.y - 0.75, S2.z - fz * 1.5 + pz * 1.5);
          at.set(S2.x + fx * 0.2, S2.y + 0.35 - 0.1 * k, S2.z + fz * 0.2); return 50;
        }
        // wide and low, side-on: over backwards into the grave; the hero lands in front of it
        const k = E(RIDE_BEATS.off, RIDE.len, t), mid = this.local([0, 0, 0.4]);
        eye.set(mid.x + px * (6.6 + 0.6 * k), 1.0, mid.z + pz * (6.6 + 0.6 * k));
        at.set(mid.x, 0.95 - 0.15 * k, mid.z); return 46;
      },
      cues: [{ t: RIDE.hit, name: 'hit' }],
    };
  }

  /** The point of the haft the hero stands on: a metre down from the blade's end. */
  private haftAt(out: THREE.Vector3) { return out.set(0, 1.0, 0).applyMatrix4(this.o.view.spade.matrixWorld); }
  /** The hero's world place on the ride at stage time t. */
  private ridePath(t: number, out: THREE.Vector3) {
    const { d, view } = this.o, sp = view.spade;
    // the point of the haft he stands on (a metre down from the blade's tip), and the shoulder he lands on
    const haft = V(0, 1.0, 0).applyMatrix4(sp.matrixWorld);
    view.bonePos('upperArm.L', this.shoulder);
    const fx = Math.sin(d.yaw), fz = Math.cos(d.yaw);
    const land = V(this.shoulder.x + fx * 0.42, this.shoulder.y - 0.05, this.shoulder.z + fz * 0.42);
    if (t < RIDE_BEATS.land) { const u = E(0, RIDE_BEATS.land, t); return out.set(this.from.x + (haft.x - this.from.x) * u, haft.y * u + 0.6 * Math.sin(Math.PI * Math.min(1, t / RIDE_BEATS.land)), this.from.z + (haft.z - this.from.z) * u); }
    if (t < RIDE_BEATS.spring) { this.airFrom.copy(haft); return out.copy(haft); }
    if (t < RIDE_BEATS.hit) {
      // thrown up off the haft, over the top, and down on him
      const u = (t - RIDE_BEATS.spring) / (RIDE_BEATS.hit - RIDE_BEATS.spring), h = 4.1;
      const y = (1 - u) * (1 - u) * this.airFrom.y + 2 * u * (1 - u) * h + u * u * land.y;
      return out.set(this.airFrom.x + (land.x - this.airFrom.x) * E(0, 1, u), y, this.airFrom.z + (land.z - this.airFrom.z) * E(0, 1, u));
    }
    if (t < RIDE_BEATS.off) return out.copy(land);
    // kicked off his chest, down to the ground in front of him
    const u = Math.min(1, (t - RIDE_BEATS.off) / (RIDE_BEATS.ground - RIDE_BEATS.off)), y = land.y * (1 - u) + 0.9 * Math.sin(Math.PI * u) * (1 - u * 0.4);
    const br = t > RIDE_BEATS.ground ? -0.28 * Math.sin(Math.PI * Math.min(1, (t - RIDE_BEATS.ground) / 0.45)) : 0;
    return out.set(land.x + (this.landAt.x - land.x) * E(0, 1, u), Math.max(0, y) + br, land.z + (this.landAt.z - land.z) * E(0, 1, u));
  }

  private rideStep(t: number) {
    const { d, m, fx, pv } = this.o, s = d.stage;
    // the hero is the scene's: his clip on the stage clock (the referee interrupts a held hero each step, so it is put back here)
    const c = heroRide();
    if (m.clip !== c || m.state !== 'clip') m.beginClip(c);
    m.t = s;
    const p = this.ridePath(s, this.P);
    this.off.set(p.x - m.x, p.y + this.ground(m.x, m.z) * 0, p.z - m.z);
    const face = s < RIDE_BEATS.off ? Math.atan2(d.x - p.x, d.z - p.z) : Math.atan2(d.x - m.x, d.z - m.z);
    m.yaw = face; m.moveYaw = face;
    this.tumble = s > RIDE_BEATS.spring && s < RIDE_BEATS.hit ? -0.35 * Math.sin(Math.PI * (s - RIDE_BEATS.spring) / (RIDE_BEATS.hit - RIDE_BEATS.spring)) : 0;
    const spadeTip = this.o.view.tip;
    this.once('land', s, RIDE_BEATS.land, () => { sound.play('land', { gain: 0.8 }); this.moment.kick(0.3); });
    this.once('spring', s, RIDE_BEATS.spring, () => { this.clods.throw(spadeTip.clone(), UP, 20, 6, 0.5, 0.08); fx.puffs.emit(spadeTip.clone().setY(0), 12, 2.6, 1.0, t); sound.play('break', { gain: 0.8, x: d.x, z: d.z }); sound.play('whooshH', { gain: 0.7 }); this.moment.kick(0.6); });
    this.once('hit', s, RIDE_BEATS.hit, () => {
      const S2 = this.shoulder;
      fx.sparks.emit(S2.clone(), UP, 70, 6, 1.6, 0.8, t); fx.gore.emit(S2.clone(), V(Math.sin(d.yaw), 0.5, Math.cos(d.yaw)), 40, 4, 1.2, 0.8, t);
      fx.bursts.add('flare', S2.clone().setY(S2.y + 0.3), 1.6, 0.2, t); fx.bursts.add('fire', S2.clone(), 1.1, 0.5, t); fx.bursts.add('ring', S2.clone(), 1.6, 0.3, t);
      sound.play('fleshH', { gain: 1 }); sound.play('boom', { gain: 0.9 }); this.moment.kick(1);
    });
    this.once('grave', s, RIDE_BEATS.off - 0.2, () => { const g = this.local(RIDE_PIT); this.graves.add(g.x, g.z, 1.2, HOLE.life, d.yaw + Math.PI); this.clods.throw(g.clone().setY(0.2), UP, 18, 4.5, 0.8, 0.09); fx.puffs.emit(g, 14, 2.6, 1.1, t); });
    this.once('fall', s, 2.35, () => { const g = this.local(RIDE_PIT); fx.puffs.emit(g, 20, 3.2, 1.3, t); sound.play('slam', { gain: 0.9, x: g.x, z: g.z }); this.moment.kick(0.7); });
    this.once('ground', s, RIDE_BEATS.ground, () => { sound.play('land', { gain: 0.8 }); fx.puffs.emit(V(m.x + this.off.x, 0, m.z + this.off.z), 6, 1.6, 0.8, t); });
    if (s > RIDE_BEATS.hit && s < RIDE_BEATS.off && Math.random() < 0.6) fx.sparks.emit(this.shoulder.clone(), UP, 2, 1.4, 0.8, -1.6, t);
    void pv;
  }
}
