import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { Fight } from '../src/combat/fight.ts';
import { Motor } from '../src/player/motor.ts';
import { EmberBrain } from '../src/bosses/ember/brain.ts';
import { Ember } from '../src/bosses/ember/ember.ts';
import { forgeEmber, tag } from '../src/bosses/ember/geometry.ts';
import { ECHO_CYCLE, EMBER_MOVES } from '../src/bosses/ember/moves.ts';
import { EmberEnding, EmberIntro, EmberTurn, ENDING_LENGTH, INTRO_LENGTH, TURN_LENGTH, type EmberSceneKit } from '../src/bosses/ember/scenes.ts';
import { EmberView } from '../src/bosses/ember/view.ts';
import { MATS } from '../src/render/mats.ts';

function make() {
  const boss = new Ember(), fight = new Fight(new Motor(), boss, new EmberBrain());
  const flags = { warmth: 0, dawn: 0, coal: 0 };
  const writes: string[] = [];
  const hero = { offset: new THREE.Vector3(), tumble: 0, reset() {}, update() {} };
  const look = () => ({ visible: false, dissolve: { value: 0 }, fire: { value: 0 }, show(on: boolean) { this.visible = on; }, settle() {}, frozen() {} });
  const views = [look(), look()];
  const kit = {
    boss, fight, hero, views,
    hud: { verse() {}, say() {}, won() { writes.push('hud'); } },
    fx: { sparks: { emit() {} }, bursts: { add() {} } },
    arena: { warmth(warmth: number, dawn = 0) { flags.warmth = warmth; flags.dawn = dawn; }, setCoal(coal: number) { flags.coal = coal; } },
    finishVictory: () => writes.push('save'),
  } as unknown as EmberSceneKit;
  return { boss, fight, hero, kit, views, flags, writes };
}

function play(scene: { step(dt: number, time: number): void }, secs: number) {
  for (let frame = 0; frame < Math.ceil(secs * 60); frame++) scene.step(1 / 60, frame / 60);
}

describe('the First Ember scenes', () => {
  const classes = new Set<string>();
  beforeEach(() => {
    classes.clear();
    vi.stubGlobal('document', { body: { classList: { toggle(key: string, on: boolean) { if (on) classes.add(key); else classes.delete(key); } } } });
  });
  afterEach(() => vi.unstubAllGlobals());

  it.each([false, true])('leaves the shell in the combat state after the intro (skip %s)', skip => {
    const s = make(), intro = new EmberIntro(s.kit);
    let begins = 0;
    intro.onEnd = () => begins++;
    intro.start();
    play(intro, 1.2);
    if (skip) intro.skip(); else play(intro, INTRO_LENGTH);
    expect(intro.active).toBe(false);
    expect(begins).toBe(1);
    expect([s.boss.x, s.boss.z, s.boss.form, s.boss.mode]).toEqual([0, -4, 1, 'idle']);
    expect(s.views.map(v => v.visible)).toEqual([true, false]);
    expect(classes.has('cine')).toBe(false);
  });

  it.each([false, true])('hands the turn back with the exposed heart and the round-two checkpoint (skip %s)', skip => {
    const s = make(), turn = new EmberTurn(s.kit);
    let calls = 0;
    turn.onEnd = () => calls++;
    s.fight.phase = 'scene';
    turn.start();
    play(turn, 1.2);
    if (skip) turn.skip(); else play(turn, TURN_LENGTH);
    expect(turn.active).toBe(false);
    expect(turn.mono).toBe(0);
    expect(calls).toBe(1);
    expect(s.fight.phase).toBe('r2');
    expect([s.boss.x, s.boss.y, s.boss.z, s.boss.form]).toEqual([0, 0, -4, 2]);
    expect(s.views.map(v => v.visible)).toEqual([false, true]);
    expect(s.hero.offset.length()).toBe(0);
    expect(classes.has('cine')).toBe(false);
    s.fight.reset();
    expect(s.fight.phase).toBe('r2');
  });

  it('settles at the same dawn when played or skipped and signals victory once', () => {
    const summary = (skip: boolean) => {
      const s = make(), ending = new EmberEnding(s.kit);
      s.fight.phase = 'won';
      s.fight.time = 256;
      ending.start();
      play(ending, 1.3);
      expect(s.writes).toEqual([]);
      if (skip) ending.skip(4);
      else {
        play(ending, ENDING_LENGTH - 1.5);
        expect(s.flags.dawn).toBeGreaterThan(.7);
        expect(s.writes).toEqual([]);
        play(ending, 1);
      }
      ending.skip(5);
      play(ending, 5);
      expect(ending.over).toBe(true);
      expect(s.writes).toEqual(['save', 'hud']);
      expect(s.fight.time).toBe(256);
      expect(s.fight.m.clip).toBeNull();
      expect(s.views.map(v => [v.visible, v.dissolve.value])).toEqual([[false, 1], [false, 1]]);
      expect(s.flags).toEqual({ warmth: 0, dawn: 1, coal: 1 });
      expect(s.hero.offset.length()).toBe(0);
      expect(classes.has('cine')).toBe(false);
      const camera = new THREE.PerspectiveCamera();
      ending.camera(camera, 10);
      const frame = [camera.position.toArray(), s.fight.m.x, s.fight.m.z, s.fight.m.yaw];
      ending.stop();
      expect(ending.active).toBe(false);
      expect(s.flags.coal).toBe(0);
      return frame;
    };
    expect(summary(true)).toEqual(summary(false));
  });

  it.each([16 / 9, 844 / 390])('frames both faces and the full dawn arch at aspect %f', aspect => {
    const s = make(), ending = new EmberEnding(s.kit), cam = new THREE.PerspectiveCamera(50, aspect);
    const blade = tag(new THREE.BoxGeometry(.1, 2.8, .08), 42);
    const mira = new EmberView(s.boss, 2, new THREE.Scene(), forgeEmber(true, blade), () => new THREE.MeshStandardMaterial(), true);
    s.kit.views[1] = mira;
    const frame = () => { ending.camera(cam, ending.t); cam.updateMatrixWorld(true); };
    ending.start(); play(ending, 4.55);
    for (let i = 0; i < 3; i++) {
      ending.compose(ending.t);
      frame();
      const keeper = new THREE.Vector3(s.fight.m.x, 1.55, s.fight.m.z).project(cam);
      const speaker = mira.mark('head', new THREE.Vector3()).project(cam);
      expect(Math.abs(keeper.y)).toBeLessThan(.55);
      expect(Math.abs(speaker.y)).toBeLessThan(.68);
      expect(Math.abs(keeper.x)).toBeLessThan(.7);
      expect(Math.abs(speaker.x)).toBeLessThan(.7);
      expect(speaker.x - keeper.x).toBeGreaterThan(.29);
      play(ending, 1.4);
    }
    play(ending, ENDING_LENGTH - ending.t); frame();
    const crown = new THREE.Vector3(0, 17.7, -23.44).project(cam);
    const coal = new THREE.Vector3(0, .15, -4).project(cam);
    expect(crown.y).toBeLessThan(.75);
    expect(coal.y).toBeGreaterThan(-.65);
  });
});

describe('the forged First Ember', () => {
  it('assigns valid surface palette indices and points every tell at a visible weapon or hand', () => {
    const scene = new THREE.Scene(), boss = new Ember();
    const b = forgeEmber(true, tag(new THREE.BoxGeometry(.1, 2.8, .08), 42));
    const view = new EmberView(boss, 1, scene, b, () => new THREE.MeshStandardMaterial(), true);
    for (const [name, g] of Object.entries(b)) {
      expect(g.attributes.position.count, name).toBeGreaterThan(5);
      expect(g.attributes.normal.count, name).toBe(g.attributes.position.count);
      const info = g.attributes.aInfo;
      expect(info.count, name).toBe(g.attributes.position.count);
      for (let i = 0; i < info.count; i++) {
        const id = Math.round(info.getW(i) * 255);
        if (MATS[id]?.id !== id) throw new Error(`${name} has invalid material ${id}`);
      }
    }
    for (const name of ECHO_CYCLE) {
      boss.set(name); boss.mt = EMBER_MOVES[name].strike.cue;
      view.update(1 / 60, 0, 0, 4);
      const root = new THREE.Vector3(boss.x, boss.y, boss.z);
      const mark = view.mark(EMBER_MOVES[name].strike.mark, new THREE.Vector3());
      expect(Number.isFinite(mark.length()), name).toBe(true);
      expect(mark.distanceTo(root), name).toBeGreaterThan(1);
      expect(view.cleaver.children.filter(blade => blade.visible), name).toHaveLength(1);
    }
  });
});
