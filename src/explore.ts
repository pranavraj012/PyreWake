// The world page: ?region=<name> (src/main.ts boots it). A region is walked with the hero and the same motor a fight uses, no referee.
// Reaches stream in and out (at most two in memory); the shrines rest and save; the one button interacts; a hole is a fall.
import * as THREE from 'three';
import type { Ctx } from './core/boot.ts';
import { attachSaves, type Saves } from './game/save.ts';
import { progress, type Progress } from './game/progress.ts';
import { loadTextures, type TexSet } from './render/assets.ts';
import { FOG, SHARED } from './render/surface.ts';
import { startLoop } from './core/loop.ts';
import { makeHero, type Hero } from './world/hero.ts';
import { buildReach, type ReachView } from './world/reachView.ts';
import { groundAt, solids } from './world/ground.ts';
import { stepHero, type Place } from './world/walk.ts';
import { targetAt, press, isDoorOpen } from './world/interact.ts';
import { Streamer, exitAt } from './world/travel.ts';
import { freshVitals, restAt, drink, respawn, fall, type Vitals } from './world/shrine.ts';
import { ExploreCam } from './world/exploreCam.ts';
import { Panel } from './world/panel.ts';
import { TEST_REGION } from './world/regions/test.ts';
import type { Region, Reach } from './world/reach.ts';

const REGIONS: Record<string, Region> = { test: TEST_REGION };
/** Seconds of the fade each way across a passage (or a fall). */
const FADE = 0.3;

interface Transit { to: { reach: string; x: number; z: number; yaw: number }; t: number; line: string | null; switched: boolean }

/** The world page. `regionId` names a region in REGIONS. */
export async function bootExplore(c: Ctx, regionId: string): Promise<void> {
  const { tier, renderer, scene, cam, moon, moonDir, post, resize, input, app, focus, status, baseFov } = c;
  const region = REGIONS[regionId];
  if (!region) throw new Error(`no region called "${regionId}"`);
  status('Walking in');

  // the save: the slot in play is loaded into progress, and every change is written
  const saves: Saves = attachSaves();
  const tex: TexSet = await loadTextures(tier, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  const lod = tier.name === 'high' ? '.lo' : '.xs';
  const hero: Hero = await makeHero(scene, tex, tier, lod);
  const { m, pv } = hero;
  m.arena = 400;

  // the reaches in memory: at most two, the one the hero stands in and the one before it
  const views = new Map<string, ReachView>();
  const streamer = new Streamer(2, id => {
    const v = buildReach(region.reaches[id], tex, tier);
    views.set(id, v);
    scene.add(v.group);
  }, id => {
    const v = views.get(id);
    if (!v) return;
    scene.remove(v.group);
    v.dispose();
    views.delete(id);
  });

  const panel = new Panel(app);
  const exp = new ExploreCam();
  const place: Place = { reach: '', h: 0 };
  const v: Vitals = freshVitals(progress.get());
  let transit: Transit | null = null;

  /** The reach the hero is in (read from the place, so a passage moves it). */
  const here = (): Reach => region.reaches[place.reach];

  /** The fog's glow slots take the shrines of the reach the hero stands in (six at most). */
  const glowFor = (id: string) => {
    const sh = views.get(id)?.shrines ?? [];
    FOG.uGlowP.value.forEach((g, i) => {
      const s = sh[i];
      if (s) g.set(s.x, s.y, s.z, 0.0075); else g.set(0, 0, 0, 0);
    });
  };

  /** Puts the hero down in a reach (a passage, a fall, the first start): the reach streams in, the hero stands at the spot, facing `yaw`. */
  const placeIn = (to: { reach: string; x: number; z: number; yaw: number }) => {
    streamer.ensure(to.reach, to.reach);
    // reaches in memory share the one floor of coordinates: only the one the hero stands in is drawn
    for (const [id, v] of views) v.group.visible = id === to.reach;
    place.reach = to.reach;
    place.h = groundAt(here(), to.x, to.z) ?? 0;
    m.revive(to.x, to.z, to.yaw);
    m.moveYaw = to.yaw;
    m.speed = 0;
    pv.reset();
    exp.follow.yaw = to.yaw + Math.PI;
    glowFor(to.reach);
  };

  placeIn(respawn(region, v));

  /** A passage between reaches, or a fall: a fade out, the switch at the dark, the fade in. */
  const go = (to: Transit['to'], line: string | null) => { transit = { to, t: 0, line, switched: false }; };

  const act = () => {
    const reach = here();
    const t = targetAt(reach, m.x, m.z, isDoorOpen);
    if (!t) return;
    press(t,
      sid => {
        restAt(region, sid, v, () => saves.write());
        panel.say('You rest. The fire is kept.');
      },
      () => { /* speech: a person of module G */ });
  };

  const doorsNow = () => views.get(place.reach)?.doors ?? new Map<string, THREE.Object3D>();
  let t = 0, frames = 0;

  const step = (dt: number) => {
    input.poll();
    const ev = input.drain();
    if (transit) {
      transit.t += dt;
      if (!transit.switched && transit.t >= FADE) { transit.switched = true; placeIn(transit.to); if (transit.line) panel.say(transit.line); }
      if (transit.t >= FADE * 2) transit = null;
      panel.fade(transit ? (transit.switched ? 1 - (transit.t - FADE) / FADE : transit.t / FADE) : 0);
      FOG.uFogP.value.w = SHARED.uTime.value = t;
      return;
    }
    t += dt;
    FOG.uFogP.value.w = SHARED.uTime.value = t;
    for (const e of ev) {
      if (e.up) continue;
      if (e.a === 'interact') act();
      else if (e.a === 'heal') { if (drink(v)) panel.say('You drink from the flask.', 1.4); }
    }
    const s = Math.sin(exp.follow.yaw), cc = Math.cos(exp.follow.yaw), mv = input.move;
    const mx = mv.x * cc - mv.y * s, mz = -mv.x * s - mv.y * cc;
    const r = here();
    const st = stepHero(r, place, m, dt, mx, mz, ev, isDoorOpen);
    pv.offset.y = place.h;
    pv.update(dt, m, t);
    if (st.fell) {
      go(fall(region, m.x, m.z, v), 'You fall into the dark. You wake at the last shrine.');
    } else if (st.exit) {
      go(st.exit.to, null);
    }
    // doors slide up as their flags turn on
    for (const [id, leaf] of doorsNow()) {
      // an open door sinks into the floor
      const target = isDoorOpen(id) ? -2.45 : 0;
      leaf.position.y += (target - leaf.position.y) * (1 - Math.exp(-dt * 6));
    }
  };

  const draw = (_: number, ms: number) => {
    const dt = Math.min(ms / 1000, 0.05);
    // the prompt for the thing in reach
    const tgt = transit ? null : targetAt(here(), m.x, m.z, isDoorOpen);
    panel.setPrompt(tgt?.verb ?? null, input.lastDevice === 'pad' ? 'pad' : 'keys');
    panel.setStatus(here().name, v.hp, v.max, progress.get().flasks.count);
    panel.tick(dt);
    // the solids the lens may not pass through
    exp.boxes = solids(here(), isDoorOpen).filter((b): b is Extract<typeof b, { kind: 'box' }> => b.kind === 'box');
    exp.update(cam, dt, m, place.h, input.takeLook(), t, baseFov());
    // the sun and its shadow follow the hero, as the fight pages do
    focus.set(m.x, 0, m.z);
    moon.target.position.copy(focus);
    moon.position.copy(focus).addScaledVector(moonDir, 55);
    c.sky.position.copy(cam.position);
    cam.updateMatrixWorld();
    post.render(scene, cam, moon, t);
    frames++;
    Object.assign(window, {
      __frames: frames, __pos: [m.x, place.h, m.z], __m: m, __pv: pv, __cam: exp, __place: place, __reach: () => place.reach,
      __views: () => streamer.loaded.slice(), __vitals: v, __progress: () => progress.get() as Progress, __transit: () => transit,
      __panel: panel, __saves: saves, __camera: cam,
    });
  };

  // the first frame, then the page is shown
  resize();
  renderer.compile(scene, cam);
  document.body.classList.toggle('fps', c.Q.has('fps'));
  document.body.classList.add('ready');
  startLoop(step, draw);
}
