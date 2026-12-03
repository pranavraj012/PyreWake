import type { Ctx } from '../../core/boot.ts';
import { fightPage, type BuildKit, type FightPageSpec, type Parts, type WireKit, type Wired } from '../../game/fightPage.ts';
import { Offer, offerSpec } from '../../game/moment.ts';
import { loadGeo } from '../../render/assets.ts';
import { EmberBrain } from './brain.ts';
import { buildEmberCourt, type EmberCourt } from './court.ts';
import { directEmber } from './director.ts';
import { ARENA_RADIUS, DRAW, Ember } from './ember.ts';
import { forgeEmber } from './geometry.ts';
import { DRAW_POSE, emberMoments, QUENCH_POSE } from './moments.ts';
import { EmberEnding, EmberIntro, EmberTurn } from './scenes.ts';
import { EMBER_NAMES, EMBER_WORDS } from './script.ts';
import { emberTheatre } from './theatre.ts';
import { EmberView } from './view.ts';

interface EmberParts extends Parts {
  sim: Ember; arena: EmberCourt; views: [EmberView, EmberView];
}

async function build(k: BuildKit): Promise<EmberParts> {
  const { c, surf } = k, phone = c.tier.name === 'phone';
  const [arena, scythe] = await Promise.all([buildEmberCourt(k), loadGeo('scythe', phone ? '.lo' : '')]);
  c.scene.add(arena.group);
  const sim = new Ember(), brain = new EmberBrain(), geometry = forgeEmber(phone, scythe);
  const views: [EmberView, EmberView] = [new EmberView(sim, 1, c.scene, geometry, surf, phone), new EmberView(sim, 2, c.scene, geometry, surf, phone)];
  views[1].show(false);
  return { sim, brain, arena, views };
}

function wire(k: WireKit<EmberParts>): Wired {
  const { c, dir, m, fight, hud, pv, moment, qte, follow, parts, menuOpen, finishVictory } = k;
  const { sim, views, arena } = parts;
  m.arena = ARENA_RADIUS;
  const sceneKit = { fight, boss: sim, hero: pv, views, arena, fx: k.fx, hud, finishVictory };
  const intro = new EmberIntro(sceneKit), turn = new EmberTurn(sceneKit), ending = new EmberEnding(sceneKit);
  const cues = directEmber(k, sim), shots = emberMoments(sim, m);
  const offer = new Offer(moment, offerSpec(m, () => ({ x: sim.x, y: 2.0, z: sim.z, back: 2.5 })),
    (_reward, seconds) => qte.show('attack', 'Seal the heart', seconds, c.input.lastDevice));
  let staged: Ember['staging'] = null;
  let touched = false;
  const clear = () => {
    offer.reset(); qte.hide(); moment.reset(); cues.reset(); staged = null; touched = false;
    pv.offset.set(0, 0, 0); pv.tumble = 0; pv.group.visible = true;
    for (const v of views) { v.show(v.form === sim.form); v.settle(); }
    arena.setCoal(0);
    arena.warmth(sim.form === 1 ? 0 : .74);
    dir.mono = 0;
  };

  return {
    intro, turn, ending,
    before(dt, time, presses, walk) {
      const skip = touched || presses.some(p => !p.up);
      touched = false;
      if (menuOpen()) {
        pv.update(dt, m, time);
        return { ev: [], mx: 0, mz: 0, hold: true };
      }
      if (intro.active) {
        if (skip && intro.t > .8) intro.skip();
        else intro.step(dt, time);
        return { ev: [], mx: 0, mz: 0, hold: true };
      }
      if (turn.active) {
        if (skip) turn.skip();
        return { ev: [], mx: 0, mz: 0 };
      }
      if (ending.active) {
        if (skip) ending.skip(time);
        return { ev: [], mx: 0, mz: 0, hold: true };
      }
      offer.step(dt, sim.reward, sim.rewardLeft, !!sim.staging);
      qte.step(dt);
      if (qte.on && presses.some(p => p.a === 'attack' && !p.up) && sim.acceptReward(fight)) qte.accept();
      return moment.active || sim.staging ? { ev: presses.filter(p => p.up), mx: 0, mz: 0 } : { ev: presses, mx: walk.x, mz: walk.z };
    },
    after() {
      if (sim.staging && sim.staging !== staged) { staged = sim.staging; moment.start(shots[staged]); }
      else if (!sim.staging && staged) { staged = null; moment.stop(); follow.snap(m, sim); }
      if (staged && !m.dead && m.clip?.name !== 'rekindle' && (staged === 'quench' || sim.stage < DRAW.impact)) {
        const pose = staged === 'draw' ? DRAW_POSE : QUENCH_POSE;
        if (m.clip !== pose) m.beginClip(pose);
        m.t = sim.stage;
      }
      pv.tumble = moment.hero(sim.stage, pv.offset);
      if (c.Q.has('still')) {
        const freeze = (window as unknown as { __freezeAt?: number }).__freezeAt;
        if (freeze !== undefined && sim.mt >= freeze) sim.mt = sim.prev = freeze;
      }
    },
    tick(_sd, dt, time) {
      turn.step(dt, time);
      ending.step(dt, time);
      dir.mono = turn.mono;
      cues.step(time);
      if (intro.active || turn.active) views[sim.form - 1].frozen(time);
      const view = views[sim.form - 1];
      arena.setEmberPosition(sim.x, sim.z, 2.35, 8.2 + view.ember.value * 8.0);
    },
    end(_sd, _dt, time) { ending.compose(time); },
    blocker: () => ({ x: sim.x, z: sim.z, r: sim.r }),
    clock: () => sim.staging ? sim.stage : sim.mt,
    reset: clear,
    begin() { clear(); cues.teach(); },
    toMenu() { clear(); intro.rest(); },
    turnEnd() { clear(); cues.teach(); },
    round2: clear,
    theatreReset: clear,
    decay: () => menuOpen() || intro.active || turn.active || ending.active,
    tap() { if (intro.active || turn.active || (ending.active && !ending.over)) touched = true; },
    camera(cam, ms, time) {
      if (ending.active) { ending.camera(cam, time); return true; }
      if (turn.active) { turn.camera(cam, time); return true; }
      if (intro.active) { intro.camera(cam, time); return true; }
      return moment.camera(cam, Math.min(.05, ms / 1000), sim.staging ? sim.stage : sim.mt, time);
    },
    followTarget: () => ({ x: sim.x, z: sim.z, h: sim.form === 1 ? 2.65 : 3.0, solid: true }),
    frame(cam, ms) {
      moment.settle(cam, Math.min(.05, ms / 1000));
      document.body.classList.toggle('letter', moment.letterbox);
    },
    debug: () => ({ __emberViews: views, __emberCourt: arena }),
  };
}

export const emberSpec: FightPageSpec<EmberParts> = {
  bossId: 'ember', status: 'Entering the First Pyre', heroAsh: { skin: .075, held: .08 }, names: EMBER_NAMES, words: EMBER_WORDS,
  moment: emberTheatre, score: { r1: 'pall', r2: 'procession' }, beaten: 16, settledVictory: true,
  shots: {
    main: [[4.9, 2.9, 8.7], [0, 2.75, -5.7], 49], wide: [[13.2, 6.7, 14.1], [0, 3.04, -7.1], 54],
    boss: [[2.0, 2.52, 2.8], [.25, 3.07, -4.1], 55], face: [[-1.44, 3.70, -.51], [0, 3.82, -4.0], 37],
    side: [[9.1, 2.4, -1.7], [0, 2.81, -4.8], 55], dawn: [[-3.76, 4.29, 6.25], [.16, 1.86, -11.7], 50],
  },
  build, wire,
};

export async function bootEmber(c: Ctx) { await fightPage(c, emberSpec); }
