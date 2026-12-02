// The Ferryman's two reward shots, split out of rewardShots.ts: the lantern and the chain. The generic helpers (E, V, RewardRun, RewardKit) stay there.
import * as THREE from 'three';
import { sound } from '../../audio/sound.ts';
import type { MomentSpec } from '../../game/moment.ts';
import type { Motor } from '../../player/motor.ts';
import { RewardChain } from '../../game/rewardChain.ts';
import { CHAIN, LANTERN, type River } from './river.ts';
import { E, V, retime, warp, type RewardKit, type RewardRun } from '../../game/rewardShots.ts';
import { KHANDA } from '../../weapons/khanda.ts';
import type { Clip } from '../../anim/pose.ts';
import type { RiverView } from './riverView.ts';

// ---------------------------------------------------------------- camera helpers (the scenes run snap: every move is an eased function of the scene's clock, and a cut is a real cut)
/** The look point (x, z) and distance that frame some ground points (x, z pairs) along an axis so the widest of them fits a lens of `fov` and `aspect`. */
function fit(pts: number[], ax: number, az: number, aspect: number, fov: number) {
  let lo = Infinity, hi = -Infinity, cx = 0, cz = 0; const n = pts.length / 2;
  for (let i = 0; i < n; i++) { const x = pts[i * 2], z = pts[i * 2 + 1], p = x * ax + z * az; lo = Math.min(lo, p); hi = Math.max(hi, p); cx += x / n; cz += z / n; }
  const half = Math.tan(fov * Math.PI / 360) * aspect, mid = (lo + hi) / 2, c0 = cx * ax + cz * az;
  return { cx: cx + ax * (mid - c0), cz: cz + az * (mid - c0), dist: Math.min(15, Math.max(6.5, ((hi - lo) / 2 + 2.2) / half)) };
}
/** Puts the camera on the side vector (sx, sz) of the focus, turned `a` radians back along the line (-ax, -az) but never across it. Returns the fov. */
function orbit(eye: THREE.Vector3, at: THREE.Vector3, F: THREE.Vector3, sx: number, sz: number, ax: number, az: number, a: number, dist: number, y: number, fov: number) {
  const c = Math.cos(a), s = Math.sin(a); eye.set(F.x + (sx * c - ax * s) * dist, y, F.z + (sz * c - az * s) * dist); at.copy(F); return fov;
}

// ---------------------------------------------------------------- the Ferryman's lantern
/** The scene's numbers. He kneels and swings his pole out so the lamp hangs ahead of him at a height a leap can reach; the hero leaps, cuts it down, springs back and lands braced. */
const LEAP = { from: 0.8, apex: 1.15, peak: 1.5, gap: 1.25, back: 1.3, off: 1.0, brace: 0.7, lampY: 2.8, bear: 0.62, swing: 0.45 };
const LEAP_END = LEAP.apex + (LEAP.apex - LEAP.from);
/** The hero's height at scene time t: a crouch, the leap (gravity), a braced landing. */
function leapY(t: number) {
  const g = 2 * LEAP.peak / ((LEAP.apex - LEAP.from) ** 2);
  if (t < LEAP.from) return -0.22 * Math.sin(Math.PI * t / LEAP.from);
  if (t < LEAP_END) return LEAP.peak - 0.5 * g * (t - LEAP.apex) ** 2;
  return -0.3 * Math.sin(Math.PI * Math.min(1, (t - LEAP_END) / LEAP.brace));
}
/** The lantern's bearing and the hero's place at each time: the geometry shared by the camera, the hero, the beats. */
export class LanternGeo {
  ux = 0; uz = 0; bx = 0; bz = 0; side = 1; ready = false; /** From the cut on the lamp is gone and the pole swings back: its last place stands for it. */ frozen = false; arena = 21; start = V(); L = V(); A = { x: 1, z: 0 };
  /** Fixed on the scene's first frame: the bearing of the swung pole, from the Ferryman, a little off the hero's line. */
  init(sim: River, m: Motor) {
    const dx = m.x - sim.x, dz = m.z - sim.z, d = Math.hypot(dx, dz) || 1; this.ux = dx / d; this.uz = dz / d;
    const c = Math.cos(LEAP.bear), s = Math.sin(LEAP.bear); this.bx = this.ux * c - this.uz * s; this.bz = this.ux * s + this.uz * c; this.arena = m.arena; this.start.set(m.x, 0, m.z); this.side = (-this.bz * this.ux + this.bx * this.uz) >= 0 ? 1 : -1; this.ready = true;
  }
  /** The lamp's own place (read from the view), and the line from the Ferryman to it. */
  lamp(sim: River, kit: RiverRewardKit, t = 0) {
    if (t >= LANTERN.hit) this.frozen = true; else this.frozen = false;
    if (this.frozen) { /* keep L as it was at the cut */ } else if (kit.river) kit.river.lantern.getWorldPosition(this.L); else this.L.set(sim.x + this.bx * 5.6, LEAP.lampY, sim.z + this.bz * 5.6);
    const dx = this.L.x - sim.x, dz = this.L.z - sim.z, d = Math.hypot(dx, dz) || 1; this.A.x = dx / d; this.A.z = dz / d; return this.L;
  }
  /** The hero's world place at t (the feet): from where he stood, to a sword's reach from the lamp, then back and down. */
  hero(t: number, out: THREE.Vector3) {
    const H = LANTERN.hit, o = LEAP.off * this.side, lim = this.arena - 0.8, keep = (x: number, z: number) => { const q = Math.hypot(x, z); return q > lim ? [x * lim / q, z * lim / q] : [x, z]; };
    const [cx, cz] = keep(this.L.x - this.A.x * LEAP.gap - this.A.z * o, this.L.z - this.A.z * LEAP.gap + this.A.x * o), [lx, lz] = keep(cx - this.A.x * LEAP.back, cz - this.A.z * LEAP.back);
    const k = E(LEAP.from, H, t), r = E(H, LEAP_END, t);
    return out.set(this.start.x + (cx - this.start.x) * k + (lx - cx) * r, leapY(t), this.start.z + (cz - this.start.z) * k + (lz - cz) * r);
  }
}
export function lanternSpec(sim: River, m: Motor, kit: RiverRewardKit, run: RewardRun<RiverRewardProps>): MomentSpec {
  const H = LANTERN.hit, geo = run.props.lantern, P = V(), F = V(), B = V();
  return {
    frame: (t, eye, at) => {
      if (!geo.ready) geo.init(sim, m); const lp = geo.lamp(sim, kit, t), hp = geo.hero(t, P);
      // One side of the line from the Ferryman to the lamp for the whole scene: the line is the pole's bearing, so it never turns with the swing, and the camera never crosses it.
      const ax = geo.bx, az = geo.bz, sx = -az * geo.side, sz = ax * geo.side, Lf = B.set(sim.x + ax * 5.6, LEAP.lampY, sim.z + az * 5.6);
      if (t < H) {
        // 1 establish: the Ferryman, the lamp on his pole and the hero in one wide frame (WHAT and WHERE). 2 push in on the lamp, the target, the hero at the edge of the frame.
        // 3 follow the hero's leap and ease toward the lamp, so the cut to the contact lands where the eye already is.
        const wide = fit([sim.x, sim.z, geo.start.x, geo.start.z, Lf.x, Lf.z], ax, az, 1.6, 46), u = E(0.45, 0.95, t), w = E(0.95, H - 0.05, t);
        F.set(wide.cx, 1.9, wide.cz);
        F.x += ((lp.x * 0.7 + hp.x * 0.3) - F.x) * u; F.z += ((lp.z * 0.7 + hp.z * 0.3) - F.z) * u; F.y += ((lp.y * 0.7 + 0.4) - F.y) * u;
        F.x += ((lp.x + hp.x) / 2 - F.x) * w; F.z += ((lp.z + hp.z) / 2 - F.z) * w; F.y += ((lp.y + hp.y + 1.2) / 2 - F.y) * w;
        return orbit(eye, at, F, sx, sz, ax, az, 0, wide.dist + (6.6 - wide.dist) * u + (5.4 - 6.6) * w, 1.7 + 0.3 * u, 46 - 5 * u - 3 * w);
      }
      // the hard cut at the contact: tight and low on the lamp, turned a little toward the hero's side of it; then an eased pull back to see him land and the Ferryman reel
      const r = E(H + 0.12, H + 0.95, t), a0 = 0.35 * (1 - r);
      F.set(lp.x + (hp.x - lp.x) * 0.4 * (1 - r), lp.y - 0.6, lp.z + (hp.z - lp.z) * 0.4 * (1 - r));
      F.x += ((sim.x + hp.x) / 2 - F.x) * r; F.z += ((sim.z + hp.z) / 2 - F.z) * r; F.y += (1.2 - F.y) * r;
      return orbit(eye, at, F, sx, sz, ax, az, a0, 3.8 + 4.4 * r, 1.6 - 0.1 * r, 36 + 8 * r);
    },
    hero: (t, o) => { if (!geo.ready) geo.init(sim, m); const hp = geo.hero(t, P); o.set(hp.x - m.x, hp.y, hp.z - m.z); run.last.copy(o); },
    rate: t => run.rate(t, H, performance.now()),
    letterbox: true, snap: true,
    cues: [{ t: LEAP.from, name: 'leap' }, { t: H, name: 'shatter' }, { t: LEAP_END, name: 'land' }],
  };
}
/** The lantern's own beats on the scene's clock: the pole swung out, the leap's whoosh, the shatter (glass, burning oil, a flare that dies), the landing. Called each frame while the scene runs. */
export function lanternBeats(sim: River, m: Motor, kit: RiverRewardKit, run: RewardRun<RiverRewardProps>, t: number, time: number) {
  const { fx } = kit, geo = run.props.lantern; if (!geo.ready) geo.init(sim, m);
  if (kit.river) kit.river.poleAim = { x: geo.bx, z: geo.bz, y: LEAP.lampY, k: E(0, LEAP.swing, t) * (1 - E(1.35, 2.1, t)) };
  // he faces the lamp through the leap, then the Ferryman as he lands
  { const lp = geo.lamp(sim, kit, t), px = m.x + run.last.x, pz = m.z + run.last.z, want = t < LANTERN.hit + 0.1 ? Math.atan2(lp.x - px, lp.z - pz) : Math.atan2(sim.x - px, sim.z - pz); let d = want - m.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); m.yaw += d * Math.min(1, 0.25 + (t > LANTERN.hit ? 0.1 : 0)); }
  run.once('leap', t, LEAP.from, () => sound.play('whooshH', { gain: 0.6, wet: 0.5 }));
  run.once('shatter', t, LANTERN.hit, () => {
    const L = geo.L.clone();
    sound.play('break', { gain: 1, wet: 0.4 }); sound.play('boom', { gain: 0.9, wet: 0.4 }); sound.play('fire', { gain: 0.8, wet: 0.5 }); sound.play('slam', { gain: 0.6, wet: 0.3 });
    fx.bursts.add('fire', L.clone(), 2.2, 0.6, time); fx.bursts.add('flare', L.clone(), 3.0, 0.3, time); fx.bursts.add('ring', L.clone(), 1.6, 0.4, time);
    fx.bursts.add('flare', L.clone(), 1.6, 0.25, time, 0.4, 0.9, 1.1, 1.3); // the glass: a pale flash among the orange
    fx.sparks.emit(L.clone(), V(0, 0.7, 0), 90, 6, 2.2, 1.4, time); // burning oil, thrown wide, falling
    fx.sparks.emit(L.clone(), V(0, 0.2, 0), 50, 4, 3.2, 1.0, time); // shards
    fx.sparks.emit(L.clone(), V(0, 1, 0), 14, 2, 0.6, -2.2, time); // embers that hang
    fx.puffs.emit(L.clone(), 10, 1.8, 1.2, time); kit.kick(1.0); if (kit.river) kit.river.lampHidden = true;
  });
  run.once('land', t, LEAP_END, () => { sound.play('thud', { gain: 0.6, wet: 0.3 }); kit.fx.puffs.emit(V(m.x + run.last.x, 0, m.z + run.last.z), 7, 1.6, 0.9, time); });
}

// ---------------------------------------------------------------- the Ferryman's chain
/** The chain's numbers. It runs taut from the anchor to his hand; the hero bounds in low and brings the khanda down on it, a third of the way from his hand; it parts, and both halves whip back. */
const LINK = { launch: 1.1, air: 0.4, cutAt: 0.5, off: 0.5, gap: 1.15, peak: 0.5, brace: 0.7, fade: [2.4, 3.2] as [number, number] };
export class ChainGeo {
  ready = false; start = V(); A = V(); Hd = V(); B = V(); perp = { x: 0, z: 0 }; side = 1; arena = 21;
  /** Fixed on the scene's first frame: the anchor, which side the hero stands, and the place he will cut from. */
  init(sim: River, m: Motor, hand: THREE.Vector3) {
    this.A.set(sim.lastAnchor.x, 0.15, sim.lastAnchor.z); this.Hd.copy(hand); this.arena = m.arena; this.start.set(m.x, 0, m.z);
    const dx = hand.x - this.A.x, dz = hand.z - this.A.z, d = Math.hypot(dx, dz) || 1; this.perp = { x: -dz / d, z: dx / d };
    this.side = ((m.x - this.A.x) * this.perp.x + (m.z - this.A.z) * this.perp.z) >= 0 ? 1 : -1; this.ready = true; this.cut(hand);
  }
  /** The cut point on the chain (it follows his hand). */
  cut(hand: THREE.Vector3) { this.Hd.copy(hand); return this.B.lerpVectors(this.A, this.Hd, LINK.cutAt); }
  /** The hero's world place at t: a crouch, a low bound to the chain (landing on the cut), a braced crouch, up. */
  hero(t: number, out: THREE.Vector3) {
    const lim = this.arena - 0.8, o = LINK.off * this.side; const dx = this.Hd.x - this.A.x, dz = this.Hd.z - this.A.z, dl = Math.hypot(dx, dz) || 1; let cx = this.B.x - dx / dl * LINK.gap + this.perp.x * o, cz = this.B.z - dz / dl * LINK.gap + this.perp.z * o; const q = Math.hypot(cx, cz); if (q > lim) { cx *= lim / q; cz *= lim / q; }
    const end = LINK.launch + LINK.air, dist = Math.hypot(cx - this.start.x, cz - this.start.z), t0 = Math.max(0.2, LINK.launch - Math.max(0, dist - 4) / 8), k = E(t0, end, t);
    let y: number; if (t < LINK.launch) y = -0.22 * Math.sin(Math.PI * Math.min(1, t / LINK.launch)); else if (t < end) { const u = (t - LINK.launch) / LINK.air; y = LINK.peak * 4 * u * (1 - u); } else y = -0.3 * Math.sin(Math.PI * Math.min(1, (t - end) / LINK.brace));
    return out.set(this.start.x + (cx - this.start.x) * k, y, this.start.z + (cz - this.start.z) * k);
  }
}
export function chainSpec(sim: River, m: Motor, kit: RiverRewardKit, run: RewardRun<RiverRewardProps>): MomentSpec {
  const H = CHAIN.hit, geo = run.props.chainGeo, P = V(), F = V(), Hh = V();
  const handAt = () => { if (kit.river) kit.river.mark('handL', Hh); else Hh.set(sim.x, 1.0, sim.z); return Hh; };
  const ready = () => { if (!geo.ready) geo.init(sim, m, handAt()); };
  return {
    frame: (t, eye, at) => {
      ready(); handAt(); const B = geo.cut(Hh), hp = geo.hero(t, P), cs = geo.side;
      // One side of the chain for the whole scene (the camera never crosses it), low and square to it: the anchor on one side of the frame, the Ferryman's hand on the other, the hero's run in profile.
      const dx = Hh.x - geo.A.x, dz = Hh.z - geo.A.z, dl = Math.hypot(dx, dz) || 1, ax = dx / dl, az = dz / dl, sx = geo.perp.x * cs, sz = geo.perp.z * cs;
      if (t < H) {
        // 1 establish: the whole chain, the Ferryman and the hero in one frame. 2 an eased push toward the cut as the hero runs, tracking him: the cut is where the eye is already going.
        const wide = fit([geo.A.x, geo.A.z, Hh.x, Hh.z, geo.start.x, geo.start.z], ax, az, 1.6, 46), u = E(0.4, H - 0.05, t);
        F.set(wide.cx, 1.0, wide.cz);
        F.x += ((B.x + hp.x) / 2 - F.x) * u; F.z += ((B.z + hp.z) / 2 - F.z) * u; F.y += (0.95 - F.y) * u;
        return orbit(eye, at, F, sx, sz, ax, az, 0, wide.dist + (5.2 - wide.dist) * u, 1.5 - 0.3 * u, 46 - 5 * u);
      }
      // the hard cut at the contact: tight and low on the cut link, a little toward the hero's side along the chain; then an eased pull back to the halves whipping away and the Ferryman reeling
      const r = E(H + 0.3, H + 1.3, t), a0 = 0.38 * (1 - r);
      F.set(B.x + (hp.x - B.x) * 0.3 * (1 - r), 0.95, B.z + (hp.z - B.z) * 0.3 * (1 - r));
      F.x += ((B.x + hp.x + Hh.x) / 3 - F.x) * r; F.z += ((B.z + hp.z + Hh.z) / 3 - F.z) * r; F.y += (1.1 - F.y) * r;
      return orbit(eye, at, F, sx, sz, ax, az, a0, 3.6 + 4.2 * r, 1.0 + 0.4 * r, 36 + 10 * r);
    },
    hero: (t, o) => { ready(); const hp = geo.hero(t, P); o.set(hp.x - m.x, hp.y, hp.z - m.z); run.last.copy(o); },
    rate: t => run.rate(t, H, performance.now()),
    letterbox: true, snap: true,
    cues: [{ t: LINK.launch, name: 'leap' }, { t: H, name: 'snap' }],
  };
}
export function chainBeats(sim: River, m: Motor, kit: RiverRewardKit, run: RewardRun<RiverRewardProps>, t: number, time: number) {
  const geo = run.props.chainGeo, hand = V(); if (kit.river) kit.river.mark('handL', hand); else hand.set(sim.x, 1.0, sim.z);
  if (!geo.ready) geo.init(sim, m, hand);
  const dt = run.tick(time);
  if (kit.river) {
    if (!run.chain) run.chain = new RewardChain(kit.river.fxv.links, kit.river.fxv.group);
    if (!run.chain.broken) run.chain.taut(geo.A, hand, time); else run.chain.step(dt, hand, E(LINK.fade[0], LINK.fade[1], t));
  }
  { const B = geo.cut(hand), px = m.x + run.last.x, pz = m.z + run.last.z, want = t < CHAIN.hit + 0.1 ? Math.atan2(B.x - px, B.z - pz) : Math.atan2(sim.x - px, sim.z - pz); let d = want - m.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); m.yaw += d * 0.3; }
  run.once('leap', t, LINK.launch, () => sound.play('whooshH', { gain: 0.6, wet: 0.5 }));
  run.once('snap', t, CHAIN.hit, () => {
    const C = geo.B.clone();
    sound.play('snap', { gain: 1, wet: 0.4 }); sound.play('slam', { gain: 0.8, wet: 0.3 }); sound.play('boom', { gain: 0.55, wet: 0.3 }); sound.play('chainSlide', { gain: 0.8, wet: 0.4 });
    kit.fx.sparks.emit(C.clone(), V(0, 0.8, 0), 110, 7, 2.6, 0.9, time); kit.fx.sparks.emit(C.clone(), V(geo.perp.x * -geo.side, 0.3, geo.perp.z * -geo.side), 50, 5, 1.6, 0.6, time);
    kit.fx.bursts.add('flare', C.clone(), 1.8, 0.25, time); kit.fx.bursts.add('ring', C.clone(), 1.5, 0.35, time); kit.fx.puffs.emit(V(C.x, 0, C.z), 8, 1.8, 1, time); kit.kick(0.9);
    run.chain?.cut(geo.A, hand, LINK.cutAt);
  });
  run.once('land', t, LINK.launch + LINK.air, () => { sound.play('thud', { gain: 0.5, wet: 0.3 }); kit.fx.puffs.emit(V(m.x + run.last.x, 0, m.z + run.last.z), 6, 1.5, 0.8, time); });
}

/** The Ferryman's two rewards, built on the river's clock, and the run that times them. */
export function riverRewards(sim: River, m: Motor, kit: RiverRewardKit, run: RewardRun<RiverRewardProps>): { lantern: MomentSpec; chain: MomentSpec } {
  return { lantern: lanternSpec(sim, m, kit, run), chain: chainSpec(sim, m, kit, run) };
}

/** The Ferryman's reward kit: the scene reads his views (the lantern, the hand, the chain's links). */
export interface RiverRewardKit extends RewardKit { river?: RiverView }
/** The Ferryman's props for the run: the lantern's geometry and the chain's. */
export type RiverRewardProps = { lantern: LanternGeo; chainGeo: ChainGeo };

const LANTERN_LEN = LANTERN.len, CHAIN_LEN = CHAIN.len;
const CLIPS: Record<string, Clip> = {};
/** The reward's clip for the Ferryman, built once from the khanda's vertical two-handed cut (light3): the lantern or the chain. */
export function riverClip(kind: string): Clip {
  if (CLIPS[kind]) return CLIPS[kind];
  const c = KHANDA.clips;
  const made = kind === 'lantern'
    ? retime('rewardLantern', c.light3, LANTERN_LEN, warp([[0, 0.55], [0.2, 1.0], [0.255, LANTERN.hit], [0.33, LANTERN.hit + 0.3], [0.74, 2.7], [0.74, LANTERN_LEN]]))
    : retime('rewardChain', c.light3, CHAIN_LEN, warp([[0, 0.4], [0.2, 1.05], [0.285, CHAIN.hit], [0.36, CHAIN.hit + 0.3], [0.74, 2.9], [0.74, CHAIN_LEN]]));
  CLIPS[kind] = made; return made;
}
