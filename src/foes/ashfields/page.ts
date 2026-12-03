// The Ashfields' foes on a test stage (?foes=ashfields): a plain ash ground, the hero standing still, and one of each foe in front of him. No referee, no HUD.
// tools/foes.mjs drives it through window.__foes: pick a kind, force a clip at a time, or let the sims run (?live).
// &duel: the hero against the Gravedigger alone, through the crowd referee, on the real input, with his graves and both staged moments (gravediggerStage.ts);
// tools/gdFilm.mjs films it through window.__foes.duel.
import * as THREE from 'three';
import type { Ctx } from '../../core/boot.ts';
import { startLoop } from '../../core/loop.ts';
import { loadGeo, loadTextures } from '../../render/assets.ts';
import { DEPTH, FOG, SHARED, surface, type SurfOpt } from '../../render/surface.ts';
import { DUST, Puffs, Sparks } from '../../render/fx.ts';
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
import { Gravedigger } from './gravedigger.ts';
import { GravediggerView, DIGGER_CLIPS } from './gravediggerView.ts';
import { DiggerStage } from './gravediggerStage.ts';
import { Encounter } from '../../combat/encounter.ts';
import { D } from '../../combat/difficulty.ts';
import { FollowCam } from '../../game/camera.ts';

/** A surface-shader material for a foe, owning its own dissolve and flash. */
const mkFoe = (surf: (o: SurfOpt) => THREE.Material, ash = 0.25): MatFactory => (dis, flash, at) => surf({ ash, fx: { dis, flash, at } });

export async function bootFoes(c: Ctx): Promise<void> {
  const { Q, tier, renderer, scene, cam, moon, post, status } = c;
  ashDusk(c);
  status('Loading the Ashfields');
  const tex = await loadTextures(tier, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  const surf = (o: SurfOpt) => surface(tex, tier, o);
  // the drawn body: the full bake on high, the phone LOD (about 6k triangles) elsewhere; the shadow always from the stand-in
  const lod = tier.name === 'high' ? '' : '.lo';
  const [gM, gMs, gH, gHs, gG, gGs, gPl, gPlLo, gKh, gD, gDs, gSp, gLa] = await Promise.all([
    loadGeo('mourner', lod), loadGeo('mourner', '.xs'), loadGeo('hound', lod), loadGeo('hound', '.xs'), loadGeo('hanging', lod), loadGeo('hanging', '.xs'),
    loadGeo('player'), loadGeo('player', '.xs'), loadGeo(KHANDA.geo),
    loadGeo('gravedigger', lod), loadGeo('gravedigger', '.xs'), loadGeo('gdSpade', tier.name === 'high' ? '' : '.lo'), loadGeo('gdLantern', tier.name === 'high' ? '' : '.lo'),
  ]);

  // the ground: ash, one plane (the surface shader's triplanar detail does the rest)
  const ground = new THREE.Mesh(tagMat(new THREE.PlaneGeometry(400, 400, 1, 1).rotateX(-Math.PI / 2), 21), surf({ ash: 0.3, world: true }));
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
  const hv = new HoundView(scene, gH, gHs, mkFoe(surf, 0.05), hound);
  const ropeMat = surf({ world: false });
  const hgv = new HangingView(scene, gG, gGs, mkFoe(surf, 0.1), ropeMat, hanging);
  // the Gravedigger, behind the row (the clip sheets show him alone); his spade and lantern in the held material
  const digger = new Gravedigger(0, -1.2);
  digger.passive = true;
  const held = surf({ world: false, ash: 0.05 });
  const gdv = new GravediggerView(scene, { body: gD, lo: gDs, spade: gSp, lantern: gLa }, mkFoe(surf, 0.12), held, digger, { light: tier.name === 'high' });
  const views: FoeView[] = [mv, hv, hgv, gdv];
  const sims = { mourner, hound, hanging, gravedigger: digger };
  const ctx: FoeCtx = { hx: HERO.x, hz: HERO.z, token: () => true };
  const KINDS = ['mourner', 'hound', 'hanging', 'gravedigger'];

  let live = Q.has('live'), t = 0, frames = 0;
  const showOnly = (kind: string | null) => { views.forEach((v, i) => v.show(kind === null || kind === KINDS[i])); };

  // ---- the duel: the hero (on the real input) against the Gravedigger, through the referee, with the staging
  const duel = Q.has('duel');
  const enc = new Encounter(m, duel ? [digger] : []);
  const stage = new DiggerStage({ scene, app: c.app, d: digger, view: gdv, m, pv, fx, earth: held, device: () => c.input.lastDevice });
  const follow = new FollowCam();
  let hold = false; // tools: the hero keeps his life (the film is of the moments, not the death)
  let paused = false; const pending: { a: string; up: boolean }[] = [];
  if (duel) {
    digger.passive = false; m.revive(0, 4.5, Math.PI); digger.x = 0; digger.z = 0; digger.yaw = 0;
    m.arena = 60; follow.snap(m, digger);
    views.forEach((v, i) => v.show(i === 3));
  }
  showOnly(duel ? 'gravedigger' : null);
  Object.assign(window, {
    __foes: {
      kinds: Object.keys(CLIPS),
      duel: { d: digger, v: gdv, stage, enc, m, pv, follow, hold(on: boolean) { hold = on; },
        /** Stops the clock (the film steps it by hand), or starts it again. */
        pause(on: boolean) { paused = on; },
        /** Steps n fixed steps of 1/60 s (real seconds; the moments' own rates apply). */
        advance(n: number) { for (let i = 0; i < n; i++) duelStep(1 / 60); },
        /** Steps until fn() is true or n steps have run; returns the steps taken. */
        until(fn: () => boolean, n = 900) { let i = 0; while (i < n && !fn()) { duelStep(1 / 60); i++; } return i; },
        /** A press (and its release) on the next step, as if from the keys. */
        tap(a: string) { pending.push({ a, up: false }, { a, up: true }); }, reset() { stage.reset(); enc.hp = D.hp; m.revive(0, 4.5, Math.PI); digger.x = 0; digger.z = 0; digger.life = digger.spec.life; digger.dead = false; digger.mode = 'idle'; digger.holes = []; digger.open = 0; digger.attack = null; digger.hasToken = false; digger.cooldown = 1; follow.snap(m, digger); } },
      clips: (k: keyof typeof CLIPS) => Object.keys(CLIPS[k]),
      dur: (k: keyof typeof CLIPS, clip: string) => CLIPS[k][clip].dur,
      only: showOnly,
      /** Plays one clip at one time on one kind, the sim frozen. */
      pose(kind: keyof typeof CLIPS, clip: string, at: number) {
        const v = views[KINDS.indexOf(kind)];
        v.force = { clip, t: at };
      },
      /** Kills one kind's sim (its view then burns it out as in a fight); the stage must be reloaded to bring it back. */
      kill(kind: keyof typeof CLIPS) { const v = views[KINDS.indexOf(kind)]; v.force = null; (sims[kind] as { struck(d: number, p: number): boolean }).struck(999, 0); },
      /** Back to the sim's own clips. */
      free(kind: keyof typeof CLIPS | null) { views.forEach((v, i) => { if (kind === null || kind === KINDS[i]) v.force = null; }); },
      live(on: boolean) { live = on; },
      /** A bone's world position (the portraits frame the head). */
      bone(kind: keyof typeof CLIPS, name: string) { return views[KINDS.indexOf(kind)].bonePos(name).toArray(); },
      shown(kind: keyof typeof CLIPS) { return views[KINDS.indexOf(kind)].shown; },
      miss() { return gdv.miss; },
      sims, scene, ground, pv, post, FOG,
      /** The hero shown or hidden (the per-kind sheets hide him: he stands in front of the hound). */
      hero(on: boolean) { pv.group.visible = on; },
    },
  });

  // the hero stays where he was put; only the foes' sims move, and only when live
  const duelStep = (dt: number) => {
      c.input.poll();
      const sd = dt * stage.rate(), ev = stage.press([...c.input.drain(), ...pending.splice(0)]);
      const s = Math.sin(follow.yaw), cc = Math.cos(follow.yaw), mv2 = c.input.move;
      if (hold) enc.hp = D.hp;
      enc.step(sd, mv2.x * cc - mv2.y * s, -mv2.x * s - mv2.y * cc, ev);

      stage.step(dt, t);
  };
  const stepSims = (dt: number) => {
    if (duel) {
      if (!paused) duelStep(dt);
      return;
    }
    if (!live) return;
    mourner.step(dt, ctx); hound.step(dt, ctx); hanging.step(dt, ctx);
  };
  const off = new THREE.Vector3();

  c.resize();
  document.body.classList.add('ready');
  const draw = (ms: number) => {
    const dt = Math.min(ms / 1000, 0.05);
    t += dt; FOG.uFogP.value.w = SHARED.uTime.value = t; frames++;
    if (duel) { pv.tumble = stage.hero(off); pv.offset.copy(off); }
    pv.update(dt, m, t);
    for (const v of views) v.update(dt, t, fx);
    const SC = (window as unknown as { __shotCam?: [number[], number[], number] }).__shotCam;
    if (SC) { cam.position.set(SC[0][0], SC[0][1], SC[0][2]); cam.lookAt(SC[1][0], SC[1][1], SC[1][2]); cam.fov = SC[2]; }
    else if (duel) {
      if (!stage.camera(cam, dt, t)) { follow.update(cam, dt, m, digger.dead ? null : { x: digger.x, z: digger.z, h: 2.2, solid: true }, c.input.takeLook(), t, c.baseFov()); stage.settle(cam, dt); }
    }
    else { cam.position.set(0.5, 1.75, 5.7); cam.lookAt(0, 1.15, 0.2); cam.fov = 46; }
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    c.sky.position.copy(cam.position);
    renderer.info.reset();
    post.render(scene, cam, moon, t);
    Object.assign(window, { __frames: frames });
  };
  startLoop(stepSims, (_a, ms) => draw(ms));
}

/** The Ashfields' light: a grey ash dusk. A heavy ash cloud overhead, a low pale grey-amber band at the horizon where the sun has gone, the sun itself a dim warm
 * key from low behind the foes (so they stand dark against the lighter band), a cool fill from the camera's side, and grey fog. No fire glows in the fog:
 * every arena must set the six glow slots (a fresh Vector4 has w = 1, which fills the air with orange). */
function ashDusk(c: Ctx) {
  const { scene, moon, moonDir, hemi, kick, post, renderer } = c;
  for (const g of FOG.uGlowP.value) g.set(0, 0, 0, 0);
  moonDir.set(-0.55, 0.2, -0.81).normalize(); moon.position.copy(moonDir).multiplyScalar(55); FOG.uMoonDir.value.copy(moonDir);
  moon.color.setRGB(1, 0.78, 0.6); moon.intensity = 2.0;
  hemi.color.setRGB(0.78, 0.75, 0.72); hemi.groundColor.setRGB(0.2, 0.18, 0.165); hemi.intensity = 0.85;
  kick.color.setRGB(0.62, 0.66, 0.76); kick.intensity = 0.7; kick.position.set(6, 6, 14);
  FOG.uFogCol.value.setRGB(0.15, 0.142, 0.138); FOG.uFogMoon.value.setRGB(0.2, 0.12, 0.06); FOG.uFogP.value.set(0.006, 0.012, 0.5, FOG.uFogP.value.w);
  post.exposure.value = 1.45; post.shaft.value.set(0.7, 0.55, 0.42);
  c.sky.visible = false;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uSun: { value: moonDir }, uT: FOG.uFogP },
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 uSun; uniform vec4 uT;
float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
float n(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+vec3(7.1,3.3,1.7); a*=.5; } return s; }
void main(){ vec3 r = normalize(d); float y = max(r.y, 0.), s = max(dot(r, uSun), 0.);
  // the ash cloud: heavy, low, lit from beneath at the sun's side
  vec2 q = r.xz / (r.y + .22); float cl = fbm(vec3(q * 1.1 + uT.w * .004, uT.w * .006)), cl2 = fbm(vec3(q * 3.1 + cl, 2.));
  vec3 c = mix(vec3(.36,.33,.31), vec3(.085,.08,.085), pow(y, .42));
  c += vec3(.5,.3,.15) * pow(s, 6.) * exp(-y * 5.) + vec3(.1,.07,.045) * pow(s, 2.) * exp(-y * 2.);
  float band = exp(-abs(r.y - .015) * 28.); c += vec3(.2,.17,.13) * band * (.5 + .5 * s);
  float cover = smoothstep(.3, .7, cl * .8 + cl2 * .3) * smoothstep(.0, .12, r.y);
  c = mix(c, vec3(.07,.066,.068) + vec3(.22,.14,.08) * pow(s, 3.) * exp(-y * 3.) * (.5 + cl2), cover * .7);
  if (r.y < 0.) c = mix(c, vec3(.1,.095,.09), smoothstep(0., -.1, r.y));
  gl_FragColor = vec4(c, 1.); }`,
  }));
  dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome);
  dome.onBeforeRender = (_r, _s, cam) => { dome.position.copy(cam.position); };
  const env = new THREE.Scene(), d2 = dome.clone(); d2.material = (dome.material as THREE.ShaderMaterial).clone(); (d2.material as THREE.ShaderMaterial).depthTest = false; env.add(d2);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, 0.02, 0.1, 500).texture; scene.environmentIntensity = 0.7; pm.dispose();
  DUST.value.set(0.2, 0.195, 0.19);
}
