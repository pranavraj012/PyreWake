import * as THREE from 'three';
import type { Fight } from '../../combat/fight.ts';
import type { PlayerView } from '../../player/view.ts';
import type { Fx } from '../../render/impact.ts';
import type { Hud } from '../../ui/hud.ts';
import { Cues, Lens } from '../../game/sceneKit.ts';
import { speak, type Line } from '../../game/script.ts';
import { sound } from '../../audio/sound.ts';
import type { Ember } from './ember.ts';
import type { EmberView } from './view.ts';
import type { EmberCourt } from './court.ts';
import { V } from './geometry.ts';
import { ease } from './moves.ts';
import { EMBER_NAMES, ENDING, INTRO, TURN } from './script.ts';
import { OFFER_FLAME } from './moments.ts';

export const INTRO_LENGTH = 16.1;
export const TURN_LENGTH = 14.35;
export const ENDING_LENGTH = 19.4;
const PYRE_Z = -4;
const HERO_SETTLED = { x: -1.48, z: -1.87, yaw: Math.atan2(1.48, -2.13) };

export interface EmberSceneKit {
  fight: Fight; boss: Ember; hero: PlayerView; views: [EmberView, EmberView]; arena: EmberCourt;
  fx: Fx; hud: Hud; finishVictory: () => void;
}

function cinematic(on: boolean) { document.body.classList.toggle('cine', on); }
function clearHero(k: EmberSceneKit) {
  k.hero.offset.set(0, 0, 0);
  k.hero.tumble = 0;
  k.fight.sceneMove = { x: 0, z: 0 };
}

function walkTo(m: Fight['m'], x: number, z: number, dt: number) {
  m.vx = (x - m.x) / dt; m.vz = (z - m.z) / dt;
  m.x = x; m.z = z; m.speed = Math.hypot(m.vx, m.vz);
}

abstract class Film {
  protected cues = new Cues();
  protected lens = new Lens();
  protected k: EmberSceneKit;
  constructor(k: EmberSceneKit) { this.k = k; }
  protected begin() {
    this.cues.clear();
    this.lens.trauma = this.lens.cut = 0;
    cinematic(true);
    sound.score?.set('scene');
  }
  protected say(lines: Line[], t: number) {
    speak(lines, t, (at, id, cue) => this.cues.at(t, at, id, cue), text => this.k.hud.verse(text));
  }
  protected end() { this.k.hud.verse(''); clearHero(this.k); cinematic(false); }
}

export class EmberIntro extends Film {
  t = INTRO_LENGTH;
  onEnd = () => {};
  get active() { return this.t < INTRO_LENGTH; }

  rest() {
    const { boss, views, arena } = this.k;
    boss.form = 1;
    boss.x = 0; boss.z = PYRE_Z; boss.yaw = 0;
    boss.set('idle'); boss.reset();
    views[0].show(true); views[0].settle();
    views[1].show(false);
    arena.warmth(0); arena.setCoal(0);
  }
  start() {
    this.rest();
    this.t = 0;
    this.begin();
    this.k.fight.m.revive(-1.6, 9.8, Math.PI);
    this.k.hero.reset();
  }
  stop() { this.t = INTRO_LENGTH; this.end(); }
  skip() { if (this.active && this.t > .8) this.finish(); }
  private finish() { this.stop(); this.rest(); this.onEnd(); }

  step(dt: number, time: number) {
    if (!this.active) return;
    this.t += dt;
    const t = this.t, { fight, boss, hero, views, arena, fx, hud } = this.k, view = views[0];
    const walk = ease(0, 7.4, t), m = fight.m;
    walkTo(m, -1.6 + 1.31 * walk, 9.8 - 4.58 * walk, dt);
    boss.z = -5.8 + 1.8 * ease(7.6, 13.7, t);
    view.fold = 1 - ease(7.5, 13.5, t);
    view.introLift = -.39 * (1 - ease(7.7, 11.7, t));
    view.fire.value = .21 * ease(7.5, 13.0, t);
    arena.warmth(.34 * ease(7.6, 12.9, t));
    hero.update(dt, m, time);
    this.say(INTRO, t);
    this.cues.at(t, .12, 'place', () => { hud.say('The First Pyre', 3.55, 'place'); sound.duck(.18, 4.55); });
    this.cues.at(t, 7.6, 'rise', () => {
      sound.play('embersUp', { gain: .8, wet: .6 });
      sound.play('groan', { gain: .4, rate: .76, wet: .8 });
      fx.sparks.emit(V(0, .45, boss.z), V(.15, 1, .1), 22, 2.5, 2, -1.5, time);
    });
    this.cues.at(t, 12, 'title', () => hud.say(EMBER_NAMES.r1, 3.85, 'title'));
    if (t >= INTRO_LENGTH) this.finish();
  }

  camera(cam: THREE.PerspectiveCamera, time: number) {
    const t = this.t, z = this.k.boss.z, L = this.lens;
    if (t < 4.35) {
      const u = ease(0, 4.35, t);
      L.aim(cam, 1, V(-7 - 2 * u, 3.35 - .25 * u, 9.5 - 1.1 * u), V(-.6, 3.20, -7.9), 55, time);
    } else if (t < 8.15) {
      const u = ease(4.35, 8.15, t);
      L.aim(cam, 2, V(-2.5 + u * .74, 1.28, z + 3.85 - .76 * u), V(0, 2.29 + .26 * u, z), 43, time);
    } else if (t < 11.85) {
      const u = ease(8.15, 11.85, t);
      L.aim(cam, 3, V(2.65 - 1.16 * u, 2.64 + .71 * u, z + 4.64 - .85 * u), V(0, 3.35 + .61 * u, z), 43, time);
    } else {
      const u = ease(11.85, INTRO_LENGTH, t);
      L.aim(cam, 4, V(4.7 - 1.6 * u, 2.34, 7.1 - 2.6 * u), V(0, 2.67, z), 54, time);
    }
  }
}

export class EmberTurn extends Film {
  t = -1; mono = 0; rate = 1;
  onEnd = () => {};
  get active() { return this.t >= 0; }
  start() {
    this.t = 0;
    this.begin();
    const { fight, boss, hero } = this.k;
    boss.x = 0; boss.z = PYRE_Z; boss.y = boss.yaw = 0;
    boss.set('fall');
    fight.m.revive(.38, 3.7, Math.PI);
    hero.reset(); clearHero(this.k);
  }
  stop() { this.t = -1; this.mono = 0; this.end(); }
  skip() { if (this.active && this.t > .8) this.finish(); }
  private release() {
    const { boss, views } = this.k;
    boss.form = 2; boss.set('rise');
    views[0].show(false);
    views[1].show(true);
  }
  private finish() {
    const { fight, views, arena } = this.k;
    this.release();
    this.stop();
    fight.beginRound2();
    views[1].settle();
    arena.warmth(.74);
    this.onEnd();
  }

  step(dt: number, time: number) {
    if (!this.active) return;
    this.t += dt;
    const { boss, views, arena, fx, hud } = this.k, t = this.t;
    this.say(TURN, t);
    this.cues.at(t, .14, 'still', () => { sound.duck(.12, 3.8); sound.play('creak', { gain: .42, rate: .63, wet: .76 }); });
    this.cues.at(t, 3.95, 'unwind', () => sound.play('embersUp', { gain: .71, wet: .63 }));
    this.cues.at(t, 8.58, 'unseal', () => {
      this.release();
      this.lens.trauma = .55;
      sound.play('crackStone', { gain: .83, wet: .43 });
      sound.play('pRoar', { gain: .53, rate: .76, delay: .28, wet: .72 });
      const p = V(0, 2.44, PYRE_Z + .45);
      fx.sparks.emit(p, V(0, 1, 0), 54, 4.4, 2.1, -.8, time);
      fx.bursts.add('flare', p, 4.06, .66, time, 0, 1.03, .54, .22);
    });
    this.cues.at(t, 12.8, 'title', () => hud.say(EMBER_NAMES.r2, 3.4, 'title', 'Reach the heart when it opens.'));
    this.lens.trauma *= Math.exp(-2.0 * dt);
    this.mono = .21 * (1 - ease(6.1, 8.80, t));
    if (boss.form === 1) {
      const view = views[0];
      boss.mt = boss.prev = .74;
      view.fold = .70 * (1 - ease(3.1, 8.4, t));
      view.memorySpread = ease(2.2, 5.95, t);
      view.shellBreak = ease(4.5, 8.55, t);
      view.opening = ease(5.3, 8.5, t);
    } else {
      const view = views[1];
      view.opening = 1 - ease(9.1, 13.4, t);
      view.fire.value = .78 * view.opening;
      view.introLift = -.43 * (1 - ease(8.58, 11.35, t));
    }
    arena.warmth(.12 + .62 * ease(5.75, 9.65, t));
    if (t >= TURN_LENGTH) this.finish();
  }

  camera(cam: THREE.PerspectiveCamera, time: number) {
    const t = this.t, L = this.lens;
    if (t < 4.9) {
      const u = ease(0, 4.9, t);
      L.aim(cam, 1, V(4.28 + 1.03 * u, 2.11 + .83 * u, 2.81), V(0, 2.17 + 1.28 * u, PYRE_Z), 51, time);
    } else if (t < 8.58) {
      const u = ease(4.9, 8.58, t);
      L.aim(cam, 2, V(1.05 - 1.41 * u, 2.34 + .21 * u, -.82 - .42 * u), V(0, 2.66, PYRE_Z + .4), 39, time);
    } else if (t < 12.65) {
      const u = ease(8.58, 12.65, t);
      L.aim(cam, 3, V(-5.76 + 1.09 * u, 1.14 + .64 * u, 2.42 + .72 * u), V(0, 3.15, PYRE_Z), 58, time);
    } else L.aim(cam, 4, V(2.92, 2.26, 5.86), V(0, 2.97, PYRE_Z), 54, time);
  }
}

export class EmberEnding extends Film {
  t = -1;
  over = false;
  private combatTime = 0;
  get active() { return this.t >= 0; }
  start() {
    this.t = 0;
    this.over = false;
    this.begin();
    const { boss, fight, hero, views } = this.k;
    this.combatTime = fight.time;
    boss.form = 2; boss.x = 0; boss.z = PYRE_Z; boss.y = boss.yaw = 0;
    boss.set('die'); boss.mt = boss.prev = boss.holdDie;
    fight.m.revive(-3.32, .69, Math.atan2(3.32, -4.69));
    hero.reset(); clearHero(this.k);
    views[0].show(false); views[1].show(true);
    views[1].fold = .85;
  }
  stop() {
    this.t = -1;
    this.over = false;
    this.k.arena.setCoal(0);
    this.end();
  }
  skip(time = this.t) { if (this.active && !this.over && this.t >= 1.15) this.finish(time); }

  private finish(time: number) {
    if (this.over) return;
    this.t = ENDING_LENGTH;
    this.over = true;
    const { boss, fight, hero, views, arena, hud, finishVictory } = this.k;
    fight.time = this.combatTime;
    boss.set('die'); boss.mt = boss.prev = boss.holdDie;
    for (const view of views) { view.dissolve.value = 1; view.show(false); }
    fight.hazards.length = 0;
    fight.shots.length = 0;
    fight.m.revive(HERO_SETTLED.x, HERO_SETTLED.z, HERO_SETTLED.yaw);
    hero.reset();
    hero.update(0, fight.m, time);
    arena.warmth(0, 1); arena.setCoal(1);
    this.end();
    sound.score?.set('won');
    finishVictory();
    hud.won(fight);
  }

  step(dt: number, time: number) {
    if (!this.active || this.over) return;
    this.t += dt;
    const { fight, views, fx, arena, hero, hud } = this.k, t = this.t, view = views[1], m = fight.m;
    this.say(ENDING, t);
    this.cues.at(t, .1, 'heat', () => { sound.duck(.13, 5.3); sound.play('creak', { gain: .51, wet: .52, rate: .62 }); });
    this.cues.at(t, 8.05, 'gesture', () => m.beginClip(OFFER_FLAME));
    this.cues.at(t, 9.78, 'gift', () => {
      sound.play('embersUp', { gain: .7, wet: .48, rate: .75 });
      sound.play('flare', { gain: .64, wet: .6, rate: .70 });
      const p = V(.01, 1.35, PYRE_Z + .18);
      const held = V(m.x + Math.sin(m.yaw) * .62, 1.14, m.z + Math.cos(m.yaw) * .62);
      fx.bursts.add('fire', held, .68, .58, time, 0, 1, .73, .44);
      fx.sparks.emit(held, p.clone().sub(held).normalize(), 10, 2.72, .82, -1.6, time);
      fx.bursts.add('flare', p, 1.9, .48, time, 0, 1.0, .57, .28);
      fx.sparks.emit(p, V(0, .9, 0), 24, 2.15, 1.7, -1.65, time);
    });
    this.cues.at(t, 13.30, 'sunrise', () => {
      sound.play('wind', { gain: .45, rate: .8 });
      sound.score?.set('won');
    });
    this.cues.at(t, 17.6, 'dawn', () => hud.say(EMBER_NAMES.won, 2.7, 'title'));

    const walk = ease(4.2, 7.65, t);
    walkTo(m, -3.32 + walk * (HERO_SETTLED.x + 3.32), .69 + walk * (HERO_SETTLED.z - .69), dt);
    m.yaw = Math.atan2(-m.x, PYRE_Z - m.z);
    if (m.clip === OFFER_FLAME) {
      m.t = Math.max(0, t - 8.05);
      if (m.t >= OFFER_FLAME.dur) m.interrupt();
    }
    hero.update(dt, m, time);
    const close = ease(9.75, 13.23, t), dawn = ease(12.9, 18.65, t);
    view.opening = .66 * (1 - close);
    view.fold = .88 + .12 * close;
    view.fire.value = .29 * (1 - close);
    view.introLift = -.47 * close;
    view.contract = close;
    arena.setCoal(ease(11.5, 13, t));
    arena.warmth((.49 + .15 * ease(8.55, 9.8, t)) * (1 - close), dawn);
    if (t >= ENDING_LENGTH) this.finish(time);
  }

  /** The shared director handles ordinary boss deaths. The fire contracts here on the ending's clock. */
  compose(time: number) {
    if (!this.active) return;
    const view = this.k.views[1];
    view.dissolve.value = this.over ? 1 : ease(9.9, 13.10, this.t);
    if (!this.over) view.frozen(time);
  }

  camera(cam: THREE.PerspectiveCamera, time: number) {
    const t = this.t, L = this.lens;
    if (t < 4.24) {
      const u = ease(0, 4.24, t);
      L.aim(cam, 1, V(5.42 - .95 * u, 1.85, 3.16 - .6 * u), V(-.53, 2.14, -3.38), 53, time);
    } else if (t < 8.37) {
      // The keeper crosses into the two-shot while Mira speaks her name.
      const u = ease(4.24, 8.37, t);
      L.aim(cam, 2, V(5.7 - .85 * u, 1.81 - .17 * u, 1.05 - .26 * u), V(-1.27 + .48 * u, 1.72, -2.35 - .59 * u), 42, time);
    } else if (t < 11.45) {
      const u = ease(8.37, 11.45, t);
      L.aim(cam, 3, V(4.1 - .84 * u, 1.43 - .19 * u, .12 - .25 * u), V(-.72 + .32 * u, 1.16 - .55 * u, -3.19 - .3 * u), 39, time);
    } else if (t < 13.30) {
      // Stay with what is left of the fire before lifting to the sky.
      const u = ease(11.45, 13.30, t);
      L.aim(cam, 4, V(1.83 + .22 * u, .61 + .24 * u, -1.58 + .31 * u), V(0, .55 - .33 * u, PYRE_Z), 37, time);
    } else {
      const u = ease(13.30, 18.65, t);
      L.aim(cam, 5, V(1.05 - .57 * u, 2.04 + 1.09 * u, 3.15 + 6.7 * u), V(.17 - .12 * u, 3.93 + .54 * u, -10.7 - 1.9 * u), 56 + 4 * u, time);
    }
  }
}
