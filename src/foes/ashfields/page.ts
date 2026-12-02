// The Ashfields' foes on a test stage (?foes=ashfields): a plain ash ground, the hero standing still, and one of each foe in front of him. No referee, no HUD.
// tools/foes.mjs drives it through window.__foes: pick a kind, force a clip at a time, or let the sims run (?live).
import * as THREE from 'three';
import type { Ctx } from '../../core/boot.ts';
import { startLoop } from '../../core/loop.ts';
import { loadGeo, loadTextures } from '../../render/assets.ts';
import { DEPTH, FOG, SHARED, surface, type SurfOpt } from '../../render/surface.ts';
import { Puffs, Sparks } from '../../render/fx.ts';
import { Bursts, type Fx } from '../../render/impact.ts';
import { skinnedShadow } from '../../render/shadowProxy.ts';
import { Motor } from '../../player/motor.ts';
import { PlayerView } from '../../player/view.ts';
import { KHANDA } from '../../weapons/khanda.ts';
import { Mourner } from './mourner.ts';
import { spawnPack } from './hound.ts';
import { HangingOne } from './hanging.ts';
import { CLIPS, HangingView, HoundView, MournerView, tagMat, type FoeView, type MatFactory } from './views.ts';
import type { FoeCtx } from '../foe.ts';

/** A surface-shader material for a foe, owning its own dissolve and flash. */
const mkFoe = (surf: (o: SurfOpt) => THREE.Material): MatFactory => (dis, flash, at) => surf({ ash: 0.25, fx: { dis, flash, at } });

export async function bootFoes(c: Ctx): Promise<void> {
  const { Q, tier, renderer, scene, cam, moon, moonDir, post, status } = c;
  // the moon stands behind and beside the camera, out of the frame (in the frame, its shaft glares over everything)
  moonDir.set(-0.6, 0.55, 0.58).normalize(); moon.position.copy(moonDir).multiplyScalar(55); FOG.uMoonDir.value.copy(moonDir);
  // a dark night over the ash, the ferry's fog colour; exposure as the boss pages have it
  FOG.uFogCol.value.setRGB(0.008, 0.016, 0.026); FOG.uFogMoon.value.setRGB(0.05, 0.075, 0.1); post.exposure.value = 1.0;
  status('Loading the Ashfields');
  const tex = await loadTextures(tier, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  const surf = (o: SurfOpt) => surface(tex, tier, o);
  const lod = tier.name === 'high' ? '.lo' : '.xs';
  const [gM, gMs, gH, gHs, gG, gGs, gPl, gPlLo, gKh] = await Promise.all([
    loadGeo('mourner', lod), loadGeo('mourner', '.xs'), loadGeo('hound', lod), loadGeo('hound', '.xs'), loadGeo('hanging', lod), loadGeo('hanging', '.xs'),
    loadGeo('player'), loadGeo('player', '.xs'), loadGeo(KHANDA.geo),
  ]);

  // the ground: ash, one plane (the surface shader's triplanar detail does the rest)
  const ground = new THREE.Mesh(tagMat(new THREE.PlaneGeometry(90, 90, 1, 1).rotateX(-Math.PI / 2), 16), surf({ ash: 0.3, world: true }));
  ground.receiveShadow = true; scene.add(ground);

  // the effects the foes' deaths and landings use
  const fx: Fx = { sparks: new Sparks(Math.round(900 * tier.particles), tier.particles), gore: new Sparks(Math.round(260 * tier.particles), tier.particles, true), puffs: new Puffs(), bursts: new Bursts() };
  scene.add(fx.sparks.mesh, fx.puffs.mesh, fx.gore.mesh, fx.bursts.mesh);

  // the hero, standing: the real model, the real held weapon, not moving
  const dis = { value: 0 }, pFlash = { value: new THREE.Vector4(1, 0.3, 0.1, 0) }, pAt = { value: new THREE.Vector4(0, 0, 0, 1) };
  const pMat = surf({ fx: { dis, flash: pFlash, at: pAt } }), pHeld = surf({ world: false });
  const pv = new PlayerView(scene, gPl, gPlLo, gKh, pMat, pHeld, DEPTH, fx, tier.name === 'phone' ? 2 : 4, KHANDA);
  pv.dis = dis; pv.flash = pFlash; pv.flashAt = pAt;
  skinnedShadow(pv.mesh, gPlLo, DEPTH.skin);
  const m = new Motor(KHANDA);
  const HERO = { x: 0, z: 3.4, yaw: Math.PI };
  m.revive(HERO.x, HERO.z, HERO.yaw);

  // one of each foe, in a row in front of the hero (the sims are stepped only when ?live)
  const mourner = new Mourner(-2.2, 0), hound = spawnPack(1, 0, 0).hounds[0], hanging = new HangingOne(2.2, 0);
  hound.x = 0; hound.z = 0; // a lone hound sits on its ring; the stage puts it at the origin
  const mv = new MournerView(scene, gM, gMs, mkFoe(surf), mourner);
  const hv = new HoundView(scene, gH, gHs, mkFoe(surf), hound);
  const ropeMat = surf({ world: false });
  const hgv = new HangingView(scene, gG, gGs, mkFoe(surf), ropeMat, hanging);
  const views: FoeView[] = [mv, hv, hgv];
  const sims = { mourner, hound, hanging };
  const ctx: FoeCtx = { hx: HERO.x, hz: HERO.z, token: () => true };

  let live = Q.has('live'), t = 0, frames = 0;
  const showOnly = (kind: string | null) => { views.forEach((v, i) => v.show(kind === null || kind === ['mourner', 'hound', 'hanging'][i])); };
  showOnly(null);
  Object.assign(window, {
    __foes: {
      kinds: Object.keys(CLIPS),
      clips: (k: keyof typeof CLIPS) => Object.keys(CLIPS[k]),
      dur: (k: keyof typeof CLIPS, clip: string) => CLIPS[k][clip].dur,
      only: showOnly,
      /** Plays one clip at one time on one kind, the sim frozen. */
      pose(kind: keyof typeof CLIPS, clip: string, at: number) {
        const v = views[['mourner', 'hound', 'hanging'].indexOf(kind)];
        v.force = { clip, t: at };
      },
      /** Back to the sim's own clips. */
      free(kind: keyof typeof CLIPS | null) { views.forEach((v, i) => { if (kind === null || kind === ['mourner', 'hound', 'hanging'][i]) v.force = null; }); },
      live(on: boolean) { live = on; },
      shown(kind: keyof typeof CLIPS) { return views[['mourner', 'hound', 'hanging'].indexOf(kind)].shown; },
      sims, scene, ground, pv, post, FOG,
      /** The hero shown or hidden (the per-kind sheets hide him: he stands in front of the hound). */
      hero(on: boolean) { pv.group.visible = on; },
    },
  });

  // the hero stays where he was put; only the foes' sims move, and only when live
  const stepSims = (dt: number) => {
    if (!live) return;
    mourner.step(dt, ctx); hound.step(dt, ctx); hanging.step(dt, ctx);
  };

  c.resize();
  document.body.classList.add('ready');
  const draw = (ms: number) => {
    const dt = Math.min(ms / 1000, 0.05);
    t += dt; FOG.uFogP.value.w = SHARED.uTime.value = t; frames++;
    pv.update(dt, m, t);
    for (const v of views) v.update(dt, t, fx);
    const SC = (window as unknown as { __shotCam?: [number[], number[], number] }).__shotCam;
    if (SC) { cam.position.set(SC[0][0], SC[0][1], SC[0][2]); cam.lookAt(SC[1][0], SC[1][1], SC[1][2]); cam.fov = SC[2]; }
    else { cam.position.set(0.5, 1.75, 5.7); cam.lookAt(0, 1.15, 0.2); cam.fov = 46; }
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    c.sky.position.copy(cam.position);
    renderer.info.reset();
    post.render(scene, cam, moon, t);
    Object.assign(window, { __frames: frames });
  };
  startLoop(stepSims, (_a, ms) => draw(ms));
}
