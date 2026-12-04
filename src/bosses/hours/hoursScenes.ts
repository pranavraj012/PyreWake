// The Sister's scenes: the barred ward, the Pall drawing the smoke into her body, and the keeper's vigil by the dial.
import * as THREE from 'three';
import { sound } from '../../audio/sound.ts';
import type { SisterView } from './sisterView.ts';
import type { PallView } from './pallView.ts';
import type { Sister } from './sister.ts';
import type { HoursDirector } from './hoursDirector.ts';
import type { House } from './house.ts';
import { DIAL_FOOT, WARD_BAR, WARD_OUT } from './house.ts';
import type { Fight } from '../../combat/fight.ts';
import type { PlayerView } from '../../player/view.ts';
import type { Fx } from '../../render/impact.ts';
import type { Hud } from '../../ui/hud.ts';
import { Cues, Lens } from '../../game/sceneKit.ts';
import { HOURS_ENDING, HOURS_INTRO, HOURS_TURN, speak } from './hoursScript.ts';
import { SISTER_SCALE } from './frame.ts';
import { clip } from '../../anim/pose.ts';
import { SUNDIR } from '../../render/sky.ts';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), E = (a: number, b: number, t: number) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
export interface HoursKit { f: Fight; pv: PlayerView; k1: SisterView; k2: PallView; fx: Fx; hud: Hud; house: House; hd: HoursDirector }

// ---------------------------------------------------------------- the way in
export const INTRO_LEN = 16.2;
const B = { ward: 4.2, dial: 7.4, hook: 9.8, her: 11.0, stand: 12.15, title: 14.0 };
const WARD_ALONG = V(WARD_OUT.z, 0, -WARD_OUT.x);
export class HoursIntro {
  t = INTRO_LEN; private c = new Cues(); private lens = new Lens(); private kit: HoursKit; onEnd: () => void = () => { };
  constructor(kit: HoursKit) { this.kit = kit; }
  get active() { return this.t < INTRO_LEN; }
  /** At rest she sits in front of the dial. */
  rest() { const { f, k1 } = this.kit, k = f.boss as Sister; k.form = 1; k.x = 0; k.z = -4; k.y = 0; k.yaw = 0; k.reset(); k.set('sit'); k1.settle(); k1.show(true); k1.eyeK = 0; }
  start() { const { f, pv, hd } = this.kit, m = f.m; this.t = 0; this.c.clear(); this.lens.cut = 0; this.lens.trauma = 0; this.rest(); m.revive(0, 15.5, Math.PI); pv.reset(); hd.reset(); document.body.classList.add('cine'); sound.score?.set('vigil'); }
  stop() { this.t = INTRO_LEN; this.kit.hud.verse(''); this.restore(); document.body.classList.remove('cine'); }
  skip() { if (!this.active || this.t < 0.6) return; this.c.off = true; this.t = INTRO_LEN; this.finish(); }
  private restore() { const { k1, f } = this.kit, k = f.boss as Sister; k1.eyeK = 1; k1.emberHold = null; if (k.form === 1 && (k.mode === 'kneel' || k.mode === 'sit')) { k.x = 0; k.z = -4; k.yaw = 0; k.set('idle'); k1.settle(); } }
  private finish() { this.kit.hud.verse(''); this.restore(); document.body.classList.remove('cine'); this.onEnd(); }
  step(dt: number, _time: number): number {
    if (!this.active) return 0;
    const { f, hud, k1 } = this.kit, k = f.boss as Sister, c = this.c; this.t += dt; const t = this.t; this.lens.trauma *= Math.exp(-dt * 2.6);
    speak(HOURS_INTRO.lines, t, (at, id, g) => c.at(t, at, id, g), v => hud.verse(v));
    c.at(t, 0.05, 'hush', () => { sound.duck(0.4, 3); sound.play('sBreath', { gain: 0.8, wet: 0.7 }); });
    c.at(t, 2.6, 'breath2', () => sound.play('sBreath', { gain: 0.7, wet: 0.7, rate: 0.95 }));
    c.at(t, B.ward + 0.4, 'creak', () => { sound.play('creak', { gain: 0.5, wet: 0.7 }); sound.play('creak', { gain: 0.35, wet: 0.8, delay: 1.3 }); });
    c.at(t, HOURS_INTRO.bed.at, 'bed', () => sound.play('whisper', { gain: 0.7, wet: 0.8 }));
    // Hold her seated pose until she rises with the hook.
    if (t < B.stand) { if (k.mode !== 'sit') k.set('sit'); k.mt = k.prev = 1.0; k.x = 0; k.z = -4; k.yaw = 0; } else if (k.mode === 'sit') { k.set('idle'); }
    k1.eyeK += ((t > B.her + 0.6 ? 1 : 0) - k1.eyeK) * Math.min(1, dt * 3);
    c.at(t, B.stand, 'stand', () => { sound.play('clothB', { gain: 0.9, wet: 0.5 }); sound.play('sBreath', { gain: 0.9, wet: 0.4 }); });
    c.at(t, HOURS_INTRO.law.at, 'line', () => { hud.verse(HOURS_INTRO.law.text); sound.play('sCall', { gain: 0.95, wet: 0.55, bus: 'voice' }); });
    c.at(t, HOURS_INTRO.law.until, 'unline', () => hud.verse(''));
    c.at(t, B.title, 'title', () => { hud.say(HOURS_INTRO.title.name, 2.8, 'title', HOURS_INTRO.title.sub); sound.play('rise', { gain: 0.6, wet: 0.6 }); });
    if (t >= INTRO_LEN) this.finish();
    return t > 0.8 && t < B.ward ? -0.45 : t > B.dial && t < B.her ? -0.3 : 0;
  }
  camera(cam: THREE.PerspectiveCamera, time: number, base: number) {
    const { f, k1 } = this.kit, m = f.m, t = this.t, L = this.lens;
    if (t < B.ward) { const u = E(0, B.ward, t); L.aim(cam, 1, V(m.x - 4.0 + u * 2.4, 2.8 - u * 1.8, m.z + 3.5), V(0, 2.65, m.z - 12), 52, time); }
    else if (t < B.dial) {
      const u = E(B.ward, B.dial, t);
      const eye = WARD_BAR.clone().addScaledVector(WARD_OUT, -1.75 + u * 0.27).addScaledVector(WARD_ALONG, -0.88 + u * 0.72).setY(1.5 + u * 0.1);
      L.aim(cam, 2, eye, WARD_BAR.clone().addScaledVector(WARD_ALONG, u * 0.42), 43, time);
    }
    else if (t < B.hook) { const u = E(B.dial, B.hook, t); L.aim(cam, 3, V(7.4 - u * 1.6, 0.45 + u * 0.8, 0.2 - u * 0.3), V(DIAL_FOOT.x, 3.0 + u * 2.0, DIAL_FOOT.z), 54, time); }
    else if (t < B.her) {
      const grip = k1.mark('handL', V()), tip = k1.haftButt(V()), u = E(B.hook, B.her, t);
      const at = grip.lerp(tip, 0.48);
      L.aim(cam, 4, V(at.x + 1.44 - u * 0.23, at.y + 0.28, at.z + 1.37), at, 38, time);
    }
    else if (t < B.title) {
      const h = k1.mark('head', V()), u = E(B.stand, B.stand + 0.8, t);
      L.aim(cam, 5, V(1.1 + u * 0.28, 1.12 + u * 0.28, -1.6 + u * 0.22), V(h.x, h.y - 0.22, h.z), 43 + 3 * u, time);
    }
    else { const u = E(B.title, INTRO_LEN, t); L.aim(cam, 6, V(m.x + 1.2, 1.6, m.z + 3.4 - u * 0.4), V(0, 2.0, -4), base - 2, time); }
  }
}

// ---------------------------------------------------------------- the turn
export const TURN_LEN = 16.6;
export class HoursTurn {
  t = -1; mono = 0; rate = 1; onEnd: () => void = () => { }; private c = new Cues(); private lens = new Lens(); private kit: HoursKit; private off = false;
  constructor(kit: HoursKit) { this.kit = kit; }
  get active() { return this.t >= 0; }
  start() { const { f, hd } = this.kit, m = f.m, k = f.boss as Sister; this.t = 0; this.off = false; this.c.clear(); this.lens.cut = 0; this.lens.trauma = 0; this.mono = 0; m.interrupt(); f.sceneMove = { x: 0, z: 0 }; if (Math.hypot(m.x - k.x, m.z - k.z) < 3.6) { m.revive(k.x, k.z + 4.2, Math.PI); this.kit.pv.reset(); } document.body.classList.add('cine'); sound.score?.set('scene'); hd.cine = { day: 0 }; }
  stop() { this.t = -1; this.mono = 0; this.kit.f.boss.y = 0; this.kit.hd.cine = null; this.kit.house.inhale(0); this.kit.k1.emberHold = null; this.kit.hud.verse(''); document.body.classList.remove('cine'); }
  skip() { if (!this.active || this.t < 0.8) return; this.become(); this.c.off = true; this.kit.hud.verse(''); this.t = TURN_LEN; }
  private become() { const { f, k1, k2, hd } = this.kit, k = f.boss as Sister, m = f.m; if (k.form === 2) return; k1.show(false); k.form = 2; k.x = 0; k.z = -4; k.y = 0; k.yaw = 0; k.reset(); k.set('rise'); k2.show(true); k2.settle(); if (hd.cine) hd.cine.day = 1; if (Math.hypot(m.x, m.z + 4) < 6.5) { m.revive(0, 4.5, Math.PI); this.kit.pv.reset(); } }
  step(dt: number, time: number) {
    if (!this.active) return; this.t += dt; const t = this.t, { f, fx, hud, house, k1, hd } = this.kit, k = f.boss as Sister, c = this.c, L = this.lens; L.trauma *= Math.exp(-dt * 2.4);
    if (!this.off && k.form === 1 && k.mode === 'fall' && k.mt > 1.2) k.mt = k.prev = 1.2;
    // her knee on the dial floor; the last embers gutter
    if (k.form === 1) k1.emberHold = Math.max(0, Math.round(3 * (1 - E(0.2, 1.6, t))));
    c.at(t, 0.1, 'hush', () => { sound.duck(0.3, 4); sound.play('emberOut', { gain: 0.8, wet: 0.6 }); sound.play('sBreath', { gain: 1, wet: 0.5, rate: 0.9 }); });
    speak(HOURS_TURN.lines, t, (at, id, g) => c.at(t, at, id, g), v => hud.verse(v));
    c.at(t, 1.8, 'v1', () => sound.play('sPain', { gain: 0.5, wet: 0.6, bus: 'voice' }));
    // The ceiling funnels towards her. The low sun comes through as the last smoke falls.
    c.at(t, 8.6, 'inhale', () => { sound.play('inhale', { gain: 1, wet: 0.5 }); sound.duck(0.2, 3.5); });
    if (k.form === 1) {
      const h = k1.mark('head', V()), draw = E(8.6, 11.4, t);
      house.inhale(draw, h);
      if (t > 8.8 && t < 11.4) for (let i = 0; i < 3; i++) {
        const f = Math.random(), r = 0.4 + f * 4, a = time * 2 + f * 5 + i * 2.1;
        const from = h.clone().add(V(Math.sin(a) * r, 0.6 + f * 3.2, Math.cos(a) * r));
        fx.sparks.emit(from, h.clone().sub(from).normalize(), 1, 2.9 + draw, 0.85, 0.3, time);
      }
    }
    if (hd.cine) hd.cine.day = E(10.0, 11.8, t);
    c.at(t, 10.4, 'tear', () => { sound.play('braam', { gain: 0.8 }); sound.play('wind', { gain: 0.7, wet: 0.4 }); this.lens.trauma = 0.5; });
    c.at(t, 11.6, 'swell', () => { this.become(); sound.score?.set('pall'); house.inhale(0); sound.play('pRoar', { gain: 0.9, wet: 0.7, bus: 'voice' }); sound.play('clothB', { gain: 1, wet: 0.6 }); sound.play('boom', { gain: 0.7 }); this.lens.trauma = 0.9; fx.puffs.emit(V(0, 0.4, -4), 40, 6, 2.2, time); });
    if (k.form === 2) k.y = -1.8 * (1 - E(11.6, 14.2, t));
    c.at(t, 14.2, 'title', () => { hud.say(HOURS_TURN.title.name, 2.8, 'title', HOURS_TURN.title.sub); sound.play('rise', { gain: 0.7, wet: 0.6 }); });
    this.mono = t < 1 ? 0 : t < 8.6 ? 0.5 * E(1, 3, t) : 0.5 * (1 - E(9.5, 12, t));
    if (t >= TURN_LEN) { this.stop(); hud.verse(''); f.beginRound2(); k.set('rise'); k.mt = k.prev = 2.6; this.onEnd(); }
  }
  camera(cam: THREE.PerspectiveCamera, time: number) {
    const { f, k1, k2 } = this.kit, m = f.m, t = this.t, L = this.lens, k = f.boss as Sister;
    if (t < 1.8) { const u = E(0, 1.8, t); L.aim(cam, 1, V(m.x + 2.6 - u * 0.6, 0.7, m.z - 0.4), V(k.x, 1.4 - u * 0.3, k.z), 40, time); }
    else if (t < 5) { const h = k1.mark('head', V()), u = E(1.8, 5, t), fs = Math.sin(k.yaw), fc = Math.cos(k.yaw); L.aim(cam, 2, V(h.x + fs * (1.6 - u * 0.2) + fc * 0.35, h.y - 0.15, h.z + fc * (1.6 - u * 0.2) - fs * 0.35), V(h.x, h.y - 0.02, h.z), 36 - u * 3, time); }
    else if (t < 8.6) { const h = k1.mark('head', V()), u = E(5, 8.6, t), dx = m.x - k.x, dz = m.z - k.z, d = Math.hypot(dx, dz) || 1; L.aim(cam, 6, V(k.x + dz / d * (4.8 - u * 0.5) + dx / d * 1.5, 1.2, k.z - dx / d * (4.8 - u * 0.5) + dz / d * 1.5), V(k.x + dx * 0.24, h.y + 0.1, k.z + dz * 0.24), 46, time); }
    else if (t < 11.6) {
      // Widen with the current of smoke, with the Sister still visible at its base.
      const h = k1.mark('head', V()), u = E(8.6, 11.6, t);
      L.aim(cam, 3, V(h.x + 2.25 + u * 1.45, h.y - .32 + u * 1.05, h.z + 3.3 + u * 1.45), V(h.x, h.y + .32 + u * 1.11, h.z), 48 + u * 7, time);
    }
    else if (t < 14.2) { const u = E(11.6, 14.2, t); L.aim(cam, 4, V(5.2 + u * 1.1, 0.65 + u * 1.0, 4.4 + u * 1.6), V(0, 1.5 + u * 0.6, -4), 52, time); }
    else { const h = k2.mark('head', V()), u = E(14.2, TURN_LEN, t); L.aim(cam, 5, V(8.4 - u * 0.8, 0.55 + u * 0.4, 9.2), V(h.x * 0.5, 3.1, -5.3), 55, time); }
  }
}

// ---------------------------------------------------------------- the way out
export const END_LEN = 28.5;
/** Breaths, each a little longer: when each of her seven embers goes out. */
const BREATHS = [8.8, 10.2, 11.7, 13.4, 15.3, 17.6, 21.5];
const DAWN_SUN = V(-0.72, 0.48, -0.45).normalize();
/** A vigil, not an attack: one knee lowered, the blade kept down until her last breath. */
const VIGIL = clip('hoursVigil', { dur: 21, blend: 0.35, keys: [
  { t: 0, hy: -0.06, hp: 5, sp: 7, np: -8, ra: -48, re: -60, rl: 0.75, ba: -15, be: -68, la: 25, le: -60, ll: 0.65, lg: 0, flz: 0.12, frz: -0.12 },
  { t: 1.2, hy: -0.52, hp: 12, sp: 12, np: -18, ra: -26, re: -42, rl: 0.8, ba: 0, be: -42, la: 12, le: -56, ll: 0.78, flz: 0.38, frz: -0.42, frp: 35 },
  { t: 13.2, hy: -0.52, hp: 12, sp: 12, np: -18, ra: -26, re: -42, rl: 0.8, ba: 0, be: -42 },
  { t: 15.1, hy: -0.5, hp: 16, sp: 24, np: -20, ra: 4, re: -24, rl: 1, ba: 4, be: -18 },
  { t: 16.2, hy: -0.5, hp: 16, sp: 24, ra: 4, re: -24, rl: 1, ba: 4, be: -18 },
  { t: 18.8, hy: -0.04, hp: 4, sp: 5, np: -12, ra: -48, re: -62, rl: 0.8, ba: -15, be: -68, flz: 0.12, frz: -0.12, frp: 0 },
] });
export class HoursEnding {
  t = -1; over = false; private c = new Cues(); private lens = new Lens(); private kit: HoursKit;
  private sun = V();
  constructor(kit: HoursKit) { this.kit = kit; }
  get active() { return this.t >= 0; }
  /** Composed after the shared director so the final rite owns its burn timing. */
  compose() { if (this.active && this.t >= 6.6) this.kit.k1.dissolve.value = E(24, 26.5, this.t); }
  start() { this.sun.copy(SUNDIR.value); this.t = 0; this.over = false; this.c.clear(); this.lens.cut = 0; this.lens.trauma = 0; this.kit.f.m.interrupt(); this.kit.f.sceneMove = { x: 0, z: 0 }; document.body.classList.add('cine'); sound.score?.set('scene'); this.kit.hd.cine = { day: 1 }; }
  stop() { const { k1, hd, f } = this.kit; if (this.active) SUNDIR.value.copy(this.sun); this.t = -1; this.over = false; f.sceneMove = { x: 0, z: 0 }; if (f.m.clip?.name === VIGIL.name) f.m.interrupt(); k1.size(SISTER_SCALE); k1.emberHold = null; k1.dissolve.value = 0; k1.cleaver.visible = true; k1.eyeK = 1; hd.cine = null; this.kit.hud.verse(''); document.body.classList.remove('cine'); }
  skip() { if (this.active && this.t > 2.2 && this.t < END_LEN) { this.c.off = true; this.t = END_LEN; } }
  private finish() {
    const { f, k1, k2, hud } = this.kit;
    this.t = END_LEN; this.over = true; f.sceneMove = { x: 0, z: 0 }; SUNDIR.value.copy(DAWN_SUN);
    const sister = f.boss as Sister; sister.form = 1; sister.reset(); sister.x = 0; sister.z = -4.4; sister.yaw = 0; sister.set('sit'); sister.mt = sister.prev = sister.holdDie;
    k1.size(1.05);
    k1.emberHold = 0; k1.eyeK = 0; k1.dissolve.value = 1; k1.show(false); k2.show(false);
    f.m.interrupt(); f.m.revive(-1.15, -3.1, Math.atan2(1.15, -1.3)); this.kit.pv.reset();
    hud.verse(''); sound.score?.set('won'); document.body.classList.remove('cine'); hud.won(f);
  }
  step(dt: number, time: number) {
    if (!this.active || this.over) return;
    if (this.t + dt >= END_LEN) { this.finish(); return; }
    const { f, fx, hud, k1, k2 } = this.kit, m = f.m, k = f.boss as Sister, c = this.c; this.t += dt; const t = this.t; this.lens.trauma *= Math.exp(-dt * 2.4);
    c.at(t, 0.05, 'hush', () => { sound.duck(0.05, 3); sound.play('pDeath', { gain: 1, wet: 0.7, bus: 'voice' }); });
    speak(HOURS_ENDING.lines, t, (at, id, g) => c.at(t, at, id, g), v => hud.verse(v));
    // the hours go up out of the cloth into the sunlight, hundreds, slowly
    if (t < 6 && Math.random() < 0.9) for (let i = 0; i < 3; i++) { const a = Math.random() * 6.283, r = Math.random() * 3.6, y = 0.5 + Math.random() * 3.5 * (1 - E(3, 6, t)); fx.sparks.emit(V(k.x + Math.sin(a) * r, y, k.z + Math.cos(a) * r), V(0, 1, 0), 2, 0.9, 0.3, -1.6, time); }
    c.at(t, 0.4, 'up', () => sound.play('embersUp', { gain: 0.9, wet: 0.7 }));
    // the linen falls in on itself, empty; inside, a woman no bigger than you, against the dial
    c.at(t, 6.6, 'her', () => { k2.show(false); k.form = 1; k.x = 0; k.z = -4.4; k.yaw = 0; k.set('sit'); k1.size(1.05); k1.settle(); k1.show(true); k1.cleaver.visible = false; k1.eyeK = 0.6; k1.emberHold = 7; m.revive(-1.8, -1.6, Math.atan2(1.8, -2.8)); this.kit.pv.reset(); fx.puffs.emit(V(0, 0.3, -4), 24, 4, 1.6, time); sound.play('sheetFall', { gain: 0.7, wet: 0.6 }); });
    if (t > 6.6) { if (k.mode !== 'sit') k.set('sit'); k.mt = k.prev = 1.0; k.x = 0; k.z = -4.4; k.yaw = 0; }
    // The cut into the two-shot stages a walk of two steps, regardless of where combat ended.
    // Then the clip holds the keeper beside her through all seven breaths and lowers his fire.
    if (t > 6.6) {
      const u = E(6.6, 8.5, t); m.x = -1.8 + u * 0.65; m.z = -1.6 - u * 1.5;
      m.yaw = Math.atan2(-m.x, -4.4 - m.z); m.y = 0;
      if (t < 8.5) { m.speed = 0.9; m.vx = 0.34; m.vz = -0.79; }
      else {
        m.speed = m.vx = m.vz = 0;
        if (m.clip?.name !== VIGIL.name) { m.interrupt(); m.beginClip(VIGIL); }
        m.t = t - 8.5;
      }
    }
    f.sceneMove = { x: 0, z: 0 };
    BREATHS.forEach((b, i) => c.at(t, b, 'b' + i, () => { k1.emberHold = 6 - i; sound.play('sBreath', { gain: 0.7 - i * 0.05, wet: 0.6, rate: 1 - i * 0.03, bus: 'voice' }); sound.play('emberOut', { gain: 0.35, wet: 0.6 }); }));
    // you wait two seconds longer than is comfortable, then set your blade's fire to her linen
    c.at(t, 23.6, 'fire', () => { sound.score?.set('won'); const p = V(k.x, 0.6, k.z + 0.3); fx.bursts.add('fire', p, 2.4, 0.9, time); fx.bursts.add('flare', p, 4, 0.4, time); fx.sparks.emit(p, V(0, 1, 0), 60, 3, 2, -0.8, time); sound.play('fire', { gain: 0.9, wet: 0.5 }); this.lens.trauma = 0.25; });
    if (t > 23.6) { k1.dissolve.value = E(24, 26.5, t); if (t < 26.5 && Math.random() < 0.5) fx.bursts.add('fire', V(k.x + (Math.random() - 0.5) * 0.6, 0.3 + Math.random() * 1.2, k.z + (Math.random() - 0.5) * 0.6), 1.2, 0.6, time, Math.random() * 6); }
    if (t > 24.9) SUNDIR.value.copy(this.sun).lerp(DAWN_SUN, E(24.9, 28.0, t)).normalize();
    c.at(t, 25.6, 'title', () => { hud.say(HOURS_ENDING.title.name, 3, 'title', HOURS_ENDING.title.sub); sound.play('rise', { gain: 0.5, wet: 0.7 }); });
  }
  camera(cam: THREE.PerspectiveCamera, time: number) {
    const { f, k1 } = this.kit, t = this.t, L = this.lens, k = f.boss as Sister;
    if (t < 3.2) { const u = E(0, 3.2, t); L.aim(cam, 1, V(k.x + 6 - u, 1 + u, k.z + 9), V(k.x, 2.3 + u * 1.5, k.z), 50, time); }
    else if (t < 6.6) { const u = E(3.2, 6.6, t); L.aim(cam, 6, V(k.x + 8, 3.5 + u * 2.2, k.z + 11), V(k.x, 3.4 + u * 2, k.z), 55, time); }
    else if (t < 9.6) { const u = E(6.6, 9.6, t); L.aim(cam, 2, V(2.8 - u * 0.4, 1.1, 0.4), V(-0.65, 0.85, -3.8), 43, time); }
    else if (t < 13.4) { const h = k1.mark('head', V()), u = E(9.6, 13.4, t); L.aim(cam, 3, V(h.x + 0.8, h.y + 0.15, h.z + 2.1 - u * 0.25), V(h.x, h.y - 0.15, h.z), 38, time); }
    else if (t < 17.6) { const u = E(13.4, 17.6, t); L.aim(cam, 7, V(2.8 - u * 0.3, 1.25, -1.3), V(-0.6, 0.8, -3.8), 42, time); }
    else if (t < 23.6) { const h = k1.mark('head', V()), u = E(17.6, 23.6, t); L.aim(cam, 8, V(h.x + 0.65 - u * 0.15, h.y + 0.1, h.z + 1.8 - u * 0.25), V(h.x, h.y - 0.12, h.z), 36 - u * 3, time); }
    else if (t < 25.4) { L.aim(cam, 4, V(-2.5, 0.82, -2.45), V(-0.45, 0.65, -3.9), 49, time); }
    else { const u = E(25.4, END_LEN, t); L.aim(cam, 5, V(6.2 - u * 0.8, 7.8 + u * 0.65, -8.1 + u * 0.3), DIAL_FOOT.clone().add(V(2.7, 0, 3.5)), 47, time); }
  }
}
