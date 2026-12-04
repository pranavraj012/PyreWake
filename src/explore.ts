// The world page: ?region=<name> (src/main.ts boots it). A region is walked with the hero and the same motor a fight uses. Reaches stream in and
// out (at most two in memory); shrines rest and save; the one button interacts (rest, open, take, speak); lesser foes wake as the hero comes near
// and fight him through the crowd referee (src/combat/encounter.ts); a boss gate hands over to that boss's page and the page brings him back.
import * as THREE from 'three';
import type { Ctx } from './core/boot.ts';
import { campaignComplete } from './game/campaign.ts';
import { INTO_PYRE, EMBER_SHORTCUT } from './world/regions/intoPyre.ts';
import { dressIntoPyre } from './world/intoPyreLook.ts';
import { dressWorldArt } from './world/worldArt.ts';
import { emberPassageLock } from './world/emberPassage.ts';
import { FINAL_INSCRIPTIONS, FINAL_NOTES } from './world/finalScript.ts';
import { openCampaignCredits } from './ui/campaignCredits.ts';
import { attachSaves, type Saves } from './game/save.ts';
import { progress, die, recoverKauri, type Progress } from './game/progress.ts';
import { loadGeo, loadTextures, type TexSet } from './render/assets.ts';
import { FOG, SHARED, surface, type SurfOpt } from './render/surface.ts';
import { makeAsh } from './render/ambient.ts';
import { startLoop } from './core/loop.ts';
import { sound } from './audio/sound.ts';
import { BOSSES } from './bosses/index.ts';
import { makeHero, type Hero } from './world/hero.ts';
import { buildReach, type Folk, type ReachView } from './world/reachView.ts';
import { groundAt, solids } from './world/ground.ts';
import { stepHero, type Place } from './world/walk.ts';
import { targetAt, press, isDoorOpen, here as thereIs, takenFlag } from './world/interact.ts';
import { Streamer } from './world/travel.ts';
import { freshVitals, restAt, drink, respawn, fall, type Vitals } from './world/shrine.ts';
import { ExploreCam } from './world/exploreCam.ts';
import { Panel } from './world/panel.ts';
import { journeyDirection } from './world/journeyDirection.ts';
import { Moods } from './world/mood.ts';
import { Spawns, type Spawn } from './world/spawns.ts';
import { freeLohar, loharFreed, sendLoharToHub } from './world/lohar.ts';
import { TEST_REGION } from './world/regions/test.ts';
import { CAMPAIGN_REGIONS, reachArrival } from './world/regions/index.ts';
import { devHref, isDevMode } from './dev/routes.ts';
import { ASHFIELDS } from './world/regions/ashfields.ts';
import { GHATS, TOLL_TAKERS } from './world/regions/ghats.ts';
import { HILL_ROAD } from './world/regions/hillRoad.ts';
import { BURNING_STREET, STREET_HERALD } from './world/regions/burningStreet.ts';
import { STREET_INSCRIPTIONS, STREET_NOTES } from './world/regions/burningStreetScript.ts';
import { dressBurningStreet } from './world/burningStreetLook.ts';
import { Herald, Shrouded, isStreetFoe } from './foes/street/streetFoes.ts';
import { StreetFoeView } from './foes/street/streetViews.ts';
import { StreetFx } from './foes/street/streetFx.ts';
import { streetPassageLock } from './world/streetPassage.ts';
import { dressTollQuay } from './world/tollQuay.ts';
import { dressHillRoad } from './world/hillRoadLook.ts';
import { TollTaker } from './foes/ghats/tollTaker.ts';
import { TollTakerView } from './foes/ghats/tollTakerView.ts';
import { ASH_WAKE, Sleeper } from './foes/hill/sleeper.ts';
import { SleeperView } from './foes/hill/sleeperView.ts';
import { Boatwright, BOATWRIGHT, LampWisp, WISP_CAST } from './foes/ghats/riverFoes.ts';
import { BoatwrightView, WispFire, WispView } from './foes/ghats/riverFoeViews.ts';
import { dressLampReach } from './world/lampReach.ts';
import { dressLanding } from './world/ferryLanding.ts';
import { gateDestination } from './world/ferryPassage.ts';
import { Drowned } from './foes/ghats/drowned.ts';
import { DrownedView } from './foes/ghats/drownedView.ts';
import { HUB } from './world/regions/hub.ts';
import { INSCRIPTIONS, NOTES } from './world/regions/ashfieldsScript.ts';
import { HILL_INSCRIPTIONS, HOURS_RETURN } from './world/regions/hillRoadScript.ts';
import type { Region, Reach } from './world/reach.ts';
import { Mourner, Hound, HangingOne, Gravedigger } from './foes/ashfields/index.ts';
import { GravediggerView } from './foes/ashfields/views.ts';
import { DiggerStage, lowPrompt } from './foes/ashfields/gravediggerStage.ts';
import { HangingView, HoundView, MournerView, type FoeView, type MatFactory } from './foes/ashfields/views.ts';
import { Talk } from './ui/talk.ts';
import { Inventory } from './ui/meta/inventory.ts';
import { Shop } from './ui/meta/shop.ts';
import { Smith } from './ui/meta/upgrade.ts';
import { Kauri } from './ui/meta/kauri.ts';
import { padNav } from './ui/padnav.ts';
import { AMMAJI } from './story/people/ammaji.ts';
import { LOHAR } from './story/people/lohar.ts';
import type { Person } from './story/dialogue.ts';

const REGIONS: Record<string, Region> = Object.fromEntries([TEST_REGION, ...CAMPAIGN_REGIONS].map(region => [region.id, region]));
/** The baked set-dressing models the regions of module F use (public/baked/ash*.bin). */
const PIECES = ['ashPyre0', 'ashPyre1', 'ashPyre2', 'ashBanyan', 'ashArch0', 'ashArch1', 'ashGrave0', 'ashGrave1', 'ashEarth', 'ashBowl', 'ashPole', 'ashStrip', 'ashShrine', 'ashGateClosed', 'ashGateOpen',
  // the edge (module F art pass): src/world/rim.ts places them
  'ashGhat0', 'ashGhat1', 'ashGhat2', 'ashRubble', 'ashTree0', 'ashTree1', 'ashBones',
  // far copies: the model's own lo (names ending Far load <name>.lo.bin)
  'ashTree0Far', 'ashTree1Far', 'ashFarShrineFar',
  // the things to take
  'ashKauri', 'ashIron', 'ashBead', 'boat'];
/** Models drawn only in full (no lo copy for distance: single landmarks and the cloth). */
const NO_LO = new Set(['ashGateClosed', 'ashGateOpen', 'ashShrine']);
const PEOPLE: Record<string, Person> = { ammaji: AMMAJI, lohar: LOHAR };
/** Seconds of the fade each way across a passage (or a fall). */
const FADE = 0.3;
/** Seconds the hero lies dead before the world wakes him at a shrine. */
const DEATH = 2.4;
/** Foes this far (m) are not drawn or posed. */
const FAR = 80;

interface Where { region?: string; reach: string; x: number; z: number; yaw: number }
interface Transit { to: Where; t: number; line: string | null; switched: boolean; boss?: string }
interface Row { s: Spawn; v: FoeView | WispView }

const tmpV = new THREE.Vector3();
/** The world page. `regionId` names a region in REGIONS. */
export async function bootExplore(c: Ctx, regionId: string): Promise<void> {
  const { Q, tier, renderer, scene, cam, moon, moonDir, post, resize, input, app, focus, status, baseFov } = c;
  const dev = isDevMode(Q), freePass = dev || Q.has('nofoes');
  let region = REGIONS[regionId];
  if (!region) throw new Error(`no region called "${regionId}"`);
  status('Walking in');
  const wantsPieces = Object.values(REGIONS).some(r => r.mood);

  // the save: the slot in play is loaded into progress, and every change is written
  const saves: Saves = attachSaves();
  if (dev && region === HUB && Q.get('arrive') === 'ember') {
    progress.change(p => { p.burned = BOSSES.map(boss => boss.id); p.flags['campaign:complete'] = true; });
  }
  if (progress.get().flags['campaign:complete'] && !campaignComplete(progress.get())) progress.change(p => { delete p.flags['campaign:complete']; });
  const checkpoint = progress.get().at;
  if (Q.has('resume') && REGIONS[checkpoint.region]) region = REGIONS[checkpoint.region];
  const tex: TexSet = await loadTextures(tier, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  const lod = tier.name === 'high' ? '.lo' : '.xs';
  const hero: Hero = await makeHero(scene, tex, tier, lod);
  const { m, pv, fx } = hero;
  m.arena = 400;

  // the models: the set dressing, and the foes' bodies
  const pieces = new Map<string, THREE.BufferGeometry>();
  if (wantsPieces) await Promise.all(PIECES.map(async n => { pieces.set(n, n.endsWith('Far') ? await loadGeo(n.slice(0, -3), '.lo') : await loadGeo(n)); if (!NO_LO.has(n) && !n.endsWith('Far') && tier.name !== 'phone') pieces.set(n + '.lo', await loadGeo(n, '.lo')); }));
  const [gM, gMs, gH, gHs, gG, gGs] = await Promise.all([loadGeo('mourner', lod), loadGeo('mourner', '.xs'), loadGeo('hound', lod), loadGeo('hound', '.xs'), loadGeo('hanging', lod), loadGeo('hanging', '.xs')]);
  const hiP = tier.name === 'high' ? '' : '.lo';
  const [gD, gDs, gSp, gLa] = await Promise.all([loadGeo('gravedigger', lod), loadGeo('gravedigger', '.xs'), loadGeo('gdSpade', hiP), loadGeo('gdLantern', hiP)]);
  const held = surface(tex, tier, { world: false, ash: 0.05 } as SurfOpt);
  let stage: DiggerStage | null = null;
  const mkAsh = (ash: number): MatFactory => (dis, flash, at) => surface(tex, tier, { ash, fx: { dis, flash, at } } as SurfOpt);
  // the same ash dusting as the foes' own stage: the hound's charred hide stays dark, the hanging ones a little dusted
  const mkFoe = mkAsh(0.25), mkHound = mkAsh(0.05), mkHanging = mkAsh(0.1);
  const ropeMat = surface(tex, tier, { world: false });

  // the people's bodies (module F art): Ammaji and Lohar, [drawn, shadow]
  const folk: Folk = { geo: new Map(), scene, mat: mkAsh(0.08) };
  if (wantsPieces) await Promise.all(['ammaji', 'lohar'].map(async n => { folk.geo.set(n, [await loadGeo(n, lod), await loadGeo(n, '.xs')]); }));
  const moods = new Moods(c);
  const worldMood = () => campaignComplete(progress.get()) && region !== INTO_PYRE ? 'dawn' : region.mood ?? 'night';
  const regionScore = () => campaignComplete(progress.get()) && region !== INTO_PYRE ? 'won' : region === INTO_PYRE ? 'pall' : region === BURNING_STREET ? 'burning' : region === GHATS ? 'row' : region === HILL_ROAD ? 'hours' : region.mood === 'hub' ? 'hub' : region.mood ? 'region' : 'still';
  scene.add(makeAsh(tier));

  // the reaches in memory: at most two, the one the hero stands in and the one before it
  const views = new Map<string, ReachView>();
  const makeStreamer = () => new Streamer(2, id => {
    const v = buildReach(region.reaches[id], tex, tier, pieces, folk);
    if (region === INTO_PYRE) dressIntoPyre(v, tex, tier, pieces, region.reaches[id]);
    else if (region === BURNING_STREET) dressBurningStreet(v, tex, tier, pieces, region.reaches[id]);
    else if (region === HILL_ROAD) dressHillRoad(v, tex, tier, pieces, region.reaches[id]);
    else if (region === GHATS && id === 'toll-quay') dressTollQuay(v, tex, tier, pieces);
    else if (region === GHATS && id === 'lamp-banks') dressLampReach(v, tex, tier, pieces);
    else if (region === GHATS) dressLanding(v, tex, tier, pieces, () => {
      const enemy = foes?.sp.list[0]?.foe;
      return enemy instanceof Drowned ? enemy : null;
    });
    dressWorldArt(v, tex, tier, region.reaches[id], region.id);
    views.set(id, v);
    scene.add(v.group);
  }, id => {
    const v = views.get(id);
    if (!v) return;
    scene.remove(v.group);
    v.dispose();
    views.delete(id);
  });
  let streamer = makeStreamer();

  const panel = new Panel(app);
  const pause = document.createElement('section');
  pause.className = 'pause';
  pause.setAttribute('aria-label', 'Paused');
  pause.innerHTML = `<h2>Paused</h2><p class="journey-direction" hidden></p><div class="btns">
    <button data-b="go" type="button">Resume</button>
    <button data-b="inventory" type="button" aria-haspopup="dialog">Inventory</button>
    <button data-b="title" type="button">Return to Title</button>
  </div>`;
  app.append(pause);
  const resumeButton = pause.querySelector<HTMLButtonElement>('[data-b=go]')!;
  const inventoryButton = pause.querySelector<HTMLButtonElement>('[data-b=inventory]')!;
  const direction = pause.querySelector<HTMLParagraphElement>('.journey-direction')!;
  const setPaused = (on: boolean, focusButton = resumeButton) => {
    document.body.classList.toggle('paused', on);
    if (on) {
      const hint = journeyDirection(region.id, place.reach, progress.get());
      direction.textContent = hint;
      direction.hidden = !hint;
      input.takeNav();
      focusButton.focus({ preventScroll: true });
    }
  };
  const inventory = new Inventory(app);
  inventory.onClose = () => setPaused(true, inventoryButton);
  inventoryButton.onclick = () => {
    setPaused(false);
    inventory.open();
  };
  resumeButton.onclick = () => setPaused(false);
  const titleButton = pause.querySelector<HTMLButtonElement>('[data-b=title]')!;
  if (dev) titleButton.textContent = 'Dev menu';
  titleButton.onclick = () => { saves.write(); location.search = dev ? devHref(Q) : ''; };
  const exp = new ExploreCam();
  const place: Place = { reach: '', h: 0 };
  const v: Vitals = freshVitals(progress.get());
  let transit: Transit | null = null;
  let dying = -1;
  let lastReach = '';
  let gateDenied: string | null = null;

  // the talk, the shops, the purse
  const qte = lowPrompt(app); // low in frame, never over his face (the cutscene standard)
  const talk = new Talk(app);
  const smith = new Smith(app), ash = new Shop(app, 'ash');
  new Kauri(app);
  let talkWith = '';
  talk.onShop = id => (id === 'lohar' ? smith : ash).open();
  talk.onClose = () => {
    if (talkWith === 'lohar') sendLoharToHub();
    talkWith = '';
  };
  let credits: HTMLDialogElement | null = null;
  const showCredits = () => {
    creditsPending = false;
    input.drain(); input.takeNav();
    credits = openCampaignCredits(() => { input.drain(); input.takeNav(); });
  };
  const busy = () => talk.open || !!credits?.open || document.body.classList.contains('meta');

  /** The reach the hero is in (read from the place, so a passage moves it). */
  const here = (): Reach => region.reaches[place.reach];

  // ---- the foes of the reach the hero stands in
  const killed = new Set<string>();
  let foes: { sp: Spawns; rows: Row[] } | null = null;
  const wispFire = new WispFire(scene);
  const streetFx = new StreetFx(scene);
  streetFx.ground = (x, z) => groundAt(here(), x, z) ?? 0;
  const viewOf = (s: Spawn): Row['v'] => {
    if (isStreetFoe(s.foe)) return new StreetFoeView(scene, gM, gMs, mkAsh(0.12), s.foe);
    if (s.foe instanceof TollTaker) return new TollTakerView(scene, gM, gMs, mkAsh(0.09), s.foe);
    if (s.foe instanceof Sleeper) return new SleeperView(scene, gM, gMs, mkAsh(0.30), s.foe);
    if (s.foe instanceof LampWisp) return new WispView(scene, s.foe);
    if (s.foe instanceof Boatwright) return new BoatwrightView(scene, gM, gMs, mkAsh(0.09), s.foe);
    if (s.foe instanceof Drowned) return new DrownedView(scene, gM, gMs,
      (dis, flash, at) => surface(tex, tier, { wet: 0.92, ash: 0, fx: { dis, flash, at } }), s.foe);
    if (s.foe instanceof HangingOne) return new HangingView(scene, gG, gGs, mkHanging, ropeMat, s.foe);
    if (s.foe instanceof Hound) return new HoundView(scene, gH, gHs, mkHound, s.foe);
    if (s.foe instanceof Gravedigger) {
      const v = new GravediggerView(scene, { body: gD, lo: gDs, spade: gSp, lantern: gLa }, mkFoe, held, s.foe, { light: tier.name === 'high' });
      stage?.dispose();
      stage = new DiggerStage({ scene, app, d: s.foe, view: v, m, pv, fx, earth: held, ground: (x, z) => groundAt(here(), x, z) ?? 0, device: () => input.lastDevice, prompts: false });
      return v;
    }
    return new MournerView(scene, gM, gMs, mkFoe, s.foe as Mourner);
  };
  const clearFoes = () => {
    qte.hide();
    wispFire.clear();
    streetFx.clear();
    stage?.dispose(); stage = null;
    if (!foes) return;
    for (const r of foes.rows) {
      if (r.v instanceof DrownedView || r.v instanceof WispView || r.v instanceof BoatwrightView || r.v instanceof TollTakerView || r.v instanceof StreetFoeView) r.v.dispose();
      r.v.group.removeFromParent();
      if (r.v instanceof HangingView) { r.v.rope.removeFromParent(); r.v.shade.removeFromParent(); }
      (r.v.mesh.material as THREE.Material).dispose();
    }
    foes = null;
  };
  const buildFoes = () => {
    clearFoes();
    if (Q.has('nofoes')) return;
    const r = here();
    if (!r.entities.some(e => e.kind === 'foe')) return;
    const p = progress.get();
    if (p.flags[STREET_HERALD] || p.burned.includes('unburned')) killed.add(STREET_HERALD);
    if (p.flags[BOATWRIGHT] || p.burned.includes('river')) killed.add(BOATWRIGHT);
    for (const id of TOLL_TAKERS) {
      if (p.flags[id]) killed.add(id);
    }
    const sp = new Spawns(m, r, killed, () => solids(r, isDoorOpen));
    // HOOKS for the Gravedigger's staged moments (the pit, the ride): the sim already pins the hero and times both; a moment only stages them.
    sp.onGrab = _g => { /* HOOK onGrab(sim): start the Bury moment here */ };
    sp.onRideOffer = _g => { /* HOOK onRideOffer(sim): start the offer moment here (the spade is stuck for g.open seconds) */ };
    sp.onRide = _g => { /* HOOK: the ride began (g.stage runs 0 to RIDE.len) */ };
    foes = { sp, rows: sp.list.map(s => ({ s, v: viewOf(s) })) };
  };
  // the Kauri that fly to the hero from a fallen foe, and the lock-on mark
  const emberGeo = new THREE.SphereGeometry(0.09, 8, 6), emberMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.1, 0.3) });
  const embers = Array.from({ length: 24 }, () => { const o = new THREE.Mesh(emberGeo, emberMat); o.visible = false; scene.add(o); return o; });
  const lockMark = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.26, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.9, 0.3), depthTest: false }));
  lockMark.renderOrder = 10; lockMark.visible = false; scene.add(lockMark);
  const pile = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.0, 0.25) }));
  pile.visible = false; scene.add(pile);

  /** The fog's glow slots take the lights nearest the hero in the reach he stands in (six at most). */
  const glowFor = (id: string) => {
    const gl = (views.get(id)?.glows ?? []).map(g => ({ g, d: Math.hypot(g.x - m.x, g.z - m.z) })).sort((a, b) => a.d - b.d);
    FOG.uGlowP.value.forEach((slot, i) => {
      const e = gl[i]; if (e && e.d < 90) slot.set(e.g.x, e.g.y, e.g.z, e.g.w); else slot.set(0, 0, 0, 0);
    });
  };

  const setRegion = (rg: Region) => {
    for (const id of [...views.keys()]) { const vw = views.get(id)!; scene.remove(vw.group); vw.dispose(); }
    views.clear(); clearFoes();
    streamer = makeStreamer();
    region = rg;
    moods.apply(worldMood());
    sound.score?.set(regionScore());
  };

  /** Puts the hero down in a reach (a passage, a fall, the first start): the reach streams in, the hero stands at the spot, facing `yaw`. */
  const placeIn = (to: Where) => {
    if (to.region && REGIONS[to.region] && REGIONS[to.region] !== region) setRegion(REGIONS[to.region]);
    streamer.ensure(to.reach, to.reach);
    // reaches in memory share the one floor of coordinates: only the one the hero stands in is drawn
    for (const [id, vw] of views) vw.group.visible = id === to.reach;
    place.reach = to.reach;
    place.h = groundAt(here(), to.x, to.z) ?? 0;
    pv.groundY = place.h;
    pv.offset.set(0, place.h, 0);
    m.revive(to.x, to.z, to.yaw);
    m.moveYaw = to.yaw;
    m.speed = 0;
    pv.reset();
    exp.follow.snap(m, { x: m.x + Math.sin(to.yaw), z: m.z + Math.cos(to.yaw) }, place.h);
    exp.follow.yaw = to.yaw + Math.PI;
    if (region === GHATS) exp.follow.pitch = to.reach === 'ferry-steps' ? 0.24 : 0.12;
    if (region === HILL_ROAD) exp.follow.pitch = 0.07;
    if (region === BURNING_STREET || region === INTO_PYRE) exp.follow.pitch = 0.10;
    dying = -1;
    gateDenied = null;
    buildFoes();
    glowFor(to.reach);
    const key = region.id + '/' + to.reach;
    if (key !== lastReach) { lastReach = key; panel.say(here().name, 2.8); }
  };

  /** Where the hero wakes: the last shrine, in whichever region it is, else the start. */
  const wake = (): Where => {
    const at = progress.get().at, rg = REGIONS[at.region] ?? region;
    return { ...respawn(rg, v), region: rg.id };
  };

  const arrive = Q.get('arrive'), at = Q.get('at'), reach = dev ? Q.get('reach') : null;
  if (at) { const [r, x, z, yaw] = at.split(','); placeIn({ reach: r, x: +x, z: +z, yaw: yaw !== undefined ? +yaw : Math.PI }); }
  else if (reach) placeIn(reachArrival(region, reach));
  else if (arrive === 'steps' && region === GHATS) placeIn(GHATS.start);
  else if (arrive === 'court') {
    // back from a boss: stand at the gate the fight was entered through
    const ex = Object.values(region.reaches).flatMap(r => r.exits).find(e => e.boss);
    placeIn(ex ? ex.to : wake());
    if (region === GHATS && progress.get().burned.includes('river') && !progress.get().burned.includes('hours')) {
      panel.say('Board the ferry for the Hill Road.', 5);
    }
  } else placeIn({ ...respawn(region, v), region: region.id });
  moods.apply(worldMood());
  sound.score?.set(regionScore());

  let creditsPending = region === HUB && arrive === 'ember' && campaignComplete(progress.get());
  if (!dev && region === ASHFIELDS && !Q.has('resume') && !at && !arrive && !checkpoint.shrine && !progress.get().burned.length) {
    panel.say('Rest at the shrine to your left, then follow the pyres to the court of the Hanged King.', 7);
  }
  if (creditsPending) panel.say(FINAL_NOTES.dawn, 6);
  if (region === HUB && arrive === 'unburned' && progress.get().burned.includes('unburned')) panel.say(STREET_NOTES.home, 6);
  if (region === HUB && arrive === 'hours' && progress.get().burned.includes('hours')) panel.say(HOURS_RETURN.home, 5);

  /** A passage between reaches, or a fall: a fade out, the switch at the dark, the fade in. */
  const go = (to: Where, line: string | null, boss?: string) => { transit = { to, t: 0, line, switched: false, boss }; };

  const text = (id: string): string => {
    if (id === 'ins:pyresHub' && campaignComplete(progress.get())) return FINAL_NOTES.dawnPyres;
    if (id === 'ins:pyresHub' && progress.get().burned.includes('unburned')) return STREET_NOTES.pyres;
    if (id === 'ins:pyresHub' && ['king', 'river', 'hours'].every(boss => progress.get().burned.includes(boss))) return HOURS_RETURN.pyres;
    if (id === 'ins:pyresHub' && progress.get().burned.length === 0) return INSCRIPTIONS['ins:pyresHubDark'];
    return FINAL_INSCRIPTIONS[id] ?? STREET_INSCRIPTIONS[id] ?? HILL_INSCRIPTIONS[id] ?? INSCRIPTIONS[id] ?? '';
  };
  /** The foes rise again: a rest or a death. */
  const rise = () => { killed.clear(); buildFoes(); };

  const riverRoad = (id: string | undefined) => id === 'ins:court' && progress.get().burned.includes('king');

  const act = () => {
    const reach = here();
    const t = targetAt(reach, m.x, m.z, isDoorOpen, undefined, place.h);
    if (!t) return;
    if (riverRoad(t.e.id)) { go({ ...GHATS.start, region: GHATS.id }, null); return; }
    press(t,
      sid => {
        restAt(region, sid, v, () => saves.write());
        rise();
        panel.say(NOTES.rest + ' ' + NOTES.rested, 3);
        sound.play('heal', { gain: 0.9 });
      },
      id => {
        if (id === 'ins:campaign-credits' && campaignComplete(progress.get())) { showCredits(); return; }
        if (id.startsWith('ins:')) { panel.say(text(id), 5.5); return; }
        const person = PEOPLE[id];
        if (!person) return;
        if (!talk.start(person, input)) { panel.say('Not while foes are near.', 1.8); return; }
        talkWith = id;
        if (id === 'lohar' && !loharFreed() && freeLohar()) panel.say(NOTES.freed, 3);
      });
    if (t.e.kind === 'door') panel.say(t.e.id === EMBER_SHORTCUT ? FINAL_NOTES.shortcutOpened : INSCRIPTIONS['ins:gateCut'], 3.5);
    else if (t.e.kind === 'pickup') {
      const g = t.e.give;
      panel.say(g.kauri ? NOTES.took.kauri(g.kauri) : g.beads ? NOTES.took.bead : NOTES.took.iron, 3.5);
      sound.play('uiPick', { gain: 0.7, wet: 0.4 });
    }
  };

  const doorsNow = () => views.get(place.reach)?.doors ?? new Map<string, THREE.Object3D>();
  let t = 0, frames = 0, cpu = 0;

  // a lock-on switch: T or Tab (a boss's page has no lock key; the crowd referee reads a 'lock' press)
  const extra: { a: string; up: boolean }[] = [];
  addEventListener('keydown', e => {
    if (e.repeat || busy() || document.body.classList.contains('paused')) return;
    if (e.code === 'KeyT' || e.code === 'Tab') { e.preventDefault(); extra.push({ a: 'lock', up: false }); }
  });
  if (!Q.has('quiet')) {
    sound.load();
    if (dev) { sound.startScore(); sound.score?.set(regionScore()); }
  }
  for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, () => { sound.unlock(); sound.startScore(); sound.score?.set(regionScore()); });

  /** The hero's blows and wounds as feel: sparks, a shove of the camera, a sound. */
  let showedShroudGuard = false;
  const feel = () => {
    if (!foes) return;
    const enc = foes.sp.enc, up = new THREE.Vector3(0, 1, 0);
    for (const e of enc.ev) {
      if (e.k === 'foeHit') {
        const p = new THREE.Vector3(e.foe.x, (groundAt(here(), e.foe.x, e.foe.z) ?? 0) + 1.1, e.foe.z);
        const guarded = e.foe instanceof TollTaker && e.foe.lastBlocked;
        const broken = guarded && (e.foe as TollTaker).shield === 0;
        fx.sparks.emit(p, up, broken || e.dead ? 30 : 12, 3.4, 1.2, 1.4, t);
        exp.follow.hit(e.power, new THREE.Vector3(Math.sin(m.yaw), 0, Math.cos(m.yaw)));
        sound.play(guarded ? (broken ? 'parry' : 'block') : e.power > 1.7 ? 'fleshH' : 'flesh', { x: e.foe.x, z: e.foe.z, gain: 0.7 });
      } else if (e.k === 'foeGuard') {
        const { x, z, r } = e.foe;
        const angle = Math.atan2(m.x - x, m.z - z);
        const contact = new THREE.Vector3(x + Math.sin(angle) * r, (groundAt(here(), x, z) ?? 0) + 1.1, z + Math.cos(angle) * r);
        fx.sparks.emit(contact, up, 8, 2.1, 0.65, 1.4, t);
        sound.play('block', { x, z, gain: 0.65 });
        if (!showedShroudGuard && e.foe instanceof Shrouded) {
          showedShroudGuard = true;
          panel.say('The shroud stops your blade. Dodge past the thrust and strike from behind.', 4);
        }
      } else if (e.k === 'trip') {
        exp.follow.trauma = Math.max(exp.follow.trauma, 0.4); sound.play('hurt', { gain: 0.5 });
      } else if (e.k === 'foeDead') {
        if (e.foe instanceof Herald) {
          progress.change(p => { p.flags[STREET_HERALD] = true; });
          panel.say(STREET_NOTES.heraldCleared, 4);
        } else if (e.foe instanceof Boatwright) {
          progress.change(p => { p.flags[BOATWRIGHT] = true; });
          panel.say('The road to the Toll Quay is open.', 3);
        } else if (e.foe instanceof TollTaker) {
          const guard = foes.sp.list.find(spawn => spawn.foe === e.foe);
          if (guard) progress.change(p => { p.flags[guard.id] = true; });
          const p = progress.get();
          if (TOLL_TAKERS.every(id => p.flags[id])) panel.say('The ferry is free.', 3);
        }
        sound.play('doom', { gain: 0.25 });
      } else if (e.k === 'zone' && e.foe instanceof LampWisp) {
        const floor = (x: number, z: number) => groundAt(here(), x, z) ?? 0;
        wispFire.add(e.z, new THREE.Vector3(e.foe.x, floor(e.foe.x, e.foe.z) + 1, e.foe.z), floor(e.z.x, e.z.z));
      } else if (e.k === 'zoneHit' && e.z.mode === WISP_CAST) {
        const y = groundAt(here(), e.z.x, e.z.z) ?? 0;
        const p = new THREE.Vector3(e.z.x, y + 0.19, e.z.z);
        fx.bursts.add('fire', p, 1.38, 0.35, t);
        fx.sparks.emit(p, new THREE.Vector3(0, 1, 0), 25, 3, 1, 0.65, t);
        sound.play('waterDive', { x: p.x, z: p.z, gain: 0.28 });
      } else if ((e.k === 'zone' || e.k === 'zoneHit') && e.z.mode === ASH_WAKE) {
        const y = groundAt(here(), e.z.x, e.z.z) ?? 0;
        const p = new THREE.Vector3(e.z.x, y + 0.10, e.z.z);
        if (e.k === 'zone') fx.bursts.add('ring', p, e.z.r, e.z.delay, t, 0, 0.88, 0.58, 0.31);
        else {
          fx.puffs.emit(p, 19, 2.4, 1.1, t);
          fx.bursts.add('ground', p, 2.4, 0.42, t, 0, 1.0, 0.66, 0.36);
          sound.play('doom', { x: p.x, z: p.z, gain: 0.45 });
        }
      } else if (e.k === 'hurt') {
        pv.flash.value.set(1, 0.1, 0.04, 0.7);
        exp.follow.trauma = Math.max(exp.follow.trauma, e.down ? 0.9 : 0.6);
        sound.play('hurt', { gain: 0.85 });
      } else if (e.k === 'parry') { sound.play('parry', { gain: 1, wet: 0.6 }); exp.follow.trauma = 0.6; }
      else if (e.k === 'block') sound.play('block', { gain: 0.9 });
      else if (e.k === 'evade' && e.perfect) sound.play('perfect', { gain: 0.8 });
      else if (e.k === 'cue') sound.play(e.strike.kind === 'white' ? 'cueWhite' : e.strike.kind === 'red' ? 'cueRed' : 'cueGround', { gain: 0.8, wet: 0.25 });
      else if (e.k === 'dead' && dying < 0) { dying = 0; sound.play('die', { gain: 1 }); }
    }
    for (const ev of m.events) {
      if (ev === 'swing') sound.play('whoosh', { x: m.x, z: m.z, gain: 0.7 });
      else if (ev.startsWith('clip:dodge')) sound.play('dodge', { x: m.x, z: m.z, gain: 0.85 });
    }
  };

  const step = (dt: number) => {
    input.poll();
    const ev = input.drain();
    if (credits?.open) { if (input.takeNav().some(n => n === 'ok' || n === 'back')) credits.close(); return; }
    if (creditsPending && region !== HUB) creditsPending = false;
    if (creditsPending && t > 6 && !transit && !busy() && !document.body.classList.contains('paused')) {
      creditsPending = false; showCredits(); return;
    }
    if (transit) {
      transit.t += dt;
      if (!transit.switched && transit.t >= FADE) {
        transit.switched = true;
        if (transit.boss) {
          const destination = gateDestination(transit.boss, progress.get().burned);
          if (destination === 'ghats' || destination === 'hill-road' || destination === 'hub') {
            const next = REGIONS[destination];
            if (next === HILL_ROAD && progress.get().at.region === GHATS.id) {
              progress.change(p => { p.at = { region: HILL_ROAD.id, shrine: '' }; });
            }
            placeIn({ ...next.start, region: next.id });
            if (destination === 'hub') panel.say(campaignComplete(progress.get()) ? FINAL_NOTES.dawn : progress.get().burned.includes('unburned') ? STREET_NOTES.home : HOURS_RETURN.home, 5);
          } else {
            const boss = BOSSES.find(b => b.id === destination)!;
            saves.write();
            location.search = dev ? devHref(Q, { boss: boss.n }) : `?boss=${boss.n}&from=${region.id}`;
            return;
          }
        } else placeIn(transit.to);
        if (transit.line) panel.say(transit.line);
      }
      if (transit.t >= FADE * 2) transit = null;
      panel.fade(transit ? (transit.switched ? 1 - (transit.t - FADE) / FADE : transit.t / FADE) : 0);
      FOG.uFogP.value.w = SHARED.uTime.value = t;
      return;
    }
    if (!busy() && ev.some(e => e.a === 'pause' && !e.up)) {
      setPaused(!document.body.classList.contains('paused'));
      extra.length = 0;
      return;
    }
    if (document.body.classList.contains('paused')) { padNav(input); return; }
    t += dt;
    FOG.uFogP.value.w = SHARED.uTime.value = t;
    // a talk or a shop holds the world; its own keys go to it
    if (busy()) {
      if (talk.open) talk.update(ev, input);
      else padNav(input);
      pv.update(dt, m, t);
      return;
    }
    for (const e of ev) {
      if (e.up) continue;
      if (e.a === 'interact') act();
      else if (e.a === 'heal') { if (drink(v)) { panel.say('You drink from the flask.', 1.4); sound.play('heal', { gain: 0.9 }); } }
    }
    const presses = [...ev, ...extra.splice(0)];
    const s = Math.sin(exp.follow.yaw), cc = Math.cos(exp.follow.yaw), mv = input.move;
    const mx = mv.x * cc - mv.y * s, mz = -mv.x * s - mv.y * cc;
    const r = here();
    // Encounter and world wounds use the same health units, including life bought with Name-beads.
    const sp = foes?.sp ?? null;
    const drive = sp ? (d: number, x: number, z: number, p: { a: string; up: boolean }[]) => {
      if (dying >= 0) { m.step(d, 0, 0, []); return; }
      sp.enc.hp = v.hp;
      sp.step(d * (stage?.rate() ?? 1), x, z, stage ? stage.press(p) : p);
      v.hp = Math.min(v.hp, Math.max(0, sp.enc.hp));
    } : undefined;
    const st = stepHero(r, place, m, dt, mx, mz, presses, isDoorOpen, drive);
    pv.groundY = place.h;
    if (stage) { stage.step(dt, t); pv.tumble = stage.hero(tmpV); pv.offset.set(tmpV.x, place.h + tmpV.y, tmpV.z); } else { pv.offset.set(0, place.h, 0); pv.tumble = 0; }
    pv.update(dt, m, t);
    if (sp) {
      feel();
      if (sp.enc.iron > 0) { const n = sp.enc.iron; sp.enc.iron = 0; progress.change(p => { p.iron += n; }); panel.say(`Pyre-iron, ${n}.`, 3); }
      const q = sp.prompt();
      if (q && !qte.on) qte.show(q.action, q.text, q.secs, input.lastDevice); else if (!q && qte.on) qte.hide();
      qte.step(dt);
      if (sp.enc.kauri > 0) { const n = sp.enc.kauri; sp.enc.kauri = 0; progress.change(p => { p.kauri += n; }); }
    } else if (m.dead && dying < 0) dying = 0;
    // the dead stay down a while, then the world wakes them at the last shrine, and the foes rise again
    if (dying >= 0) {
      dying += dt;
      if (dying > DEATH) { progress.change(p => die(p, region.id, m.x, m.z)); rise(); go(wake(), NOTES.dead); dying = -1; }
    }
    if (st.fell) {
      rise();
      const w = wake(); progress.change(p => die(p, region.id, m.x, m.z)); go(w, NOTES.fall);
    } else if (st.exit && dying < 0) {
      const p = progress.get();
      const riverCleared = p.burned.includes('river') || freePass;
      const streetLock = freePass ? null : streetPassageLock(st.exit, p);
      let denied: string | null = !freePass && emberPassageLock(st.exit, p) ? FINAL_NOTES.roadLocked : streetLock === 'hours' ? STREET_NOTES.roadLocked : streetLock === 'herald' ? STREET_NOTES.heraldGate : null;
      if (st.exit.id === 'to-toll-quay' && !riverCleared && !p.flags[BOATWRIGHT]) {
        denied = 'Defeat the Boatwright to reach the Toll Quay.';
      } else if (st.exit.boss === 'river' && !riverCleared && !TOLL_TAKERS.every(id => p.flags[id])) {
        denied = 'Defeat both Toll-takers to free the ferry.';
      } else if (st.exit.boss && gateDestination(st.exit.boss, p.burned) === null) {
        denied = 'The pyres are lit. Replay cleared bosses from the title screen.';
      }
      if (denied) {
        if (gateDenied !== st.exit.id) panel.say(denied);
        gateDenied = st.exit.id;
      } else go(st.exit.to, null, st.exit.boss);
    } else gateDenied = null;
    // the Kauri that lay where the hero fell
    const d = progress.get().dropped;
    if (!transit && dying < 0 && d && d.region === region.id && Math.hypot(d.x - m.x, d.z - m.z) < 2) { let n = 0; progress.change(p => { n = recoverKauri(p, region.id, m.x, m.z); }); if (n) panel.say(NOTES.kauriBack(n), 3); }
    // doors slide up (or swap to their open picture) as their flags turn on
    const vw = views.get(place.reach);
    for (const [id, leaf] of doorsNow()) {
      const open = isDoorOpen(id), pic = vw?.doorsOpen.get(id);
      if (pic) { leaf.visible = !open; pic.visible = open; } else leaf.position.y += ((open ? -2.45 : 0) - leaf.position.y) * (1 - Math.exp(-dt * 6));
    }
  };

  const draw = (_: number, ms: number) => {
    const dt = Math.min(ms / 1000, 0.05);
    const tgt = transit || busy() || document.body.classList.contains('paused') ? null : targetAt(here(), m.x, m.z, isDoorOpen, undefined, place.h);
    let prompt: string | null = tgt?.verb ?? null;
    if (tgt?.e.id === 'ins:campaign-credits') prompt = 'View credits';
    else if (riverRoad(tgt?.e.id)) prompt = 'Take the river road';
    else if (tgt?.e.kind === 'shrine') prompt = 'Rest at shrine';
    else if (tgt?.e.kind === 'speak') prompt = tgt.e.id.startsWith('ins:') ? 'Read' : `Speak to ${tgt.e.name}`;
    panel.setPrompt(prompt, input.lastDevice);
    panel.setStatus(here().name, v.hp, v.max, progress.get().flasks.count);
    panel.tick(dt);
    // the people and the things in the reach follow their flags
    const vw = views.get(place.reach);
    if (vw) {
      for (const e of here().entities) {
        if (e.kind === 'speak') { const o = vw.people.get(e.id); if (o) o.visible = thereIs(e.when); }
        else if (e.kind === 'pickup') { const o = vw.pickups.get(e.id); if (o) o.visible = !progress.get().flags[takenFlag(e.id)]; }
      }
    }
    // the foes: pose and place their bodies on the ground
    if (foes) {
      wispFire.update(foes.sp.enc.hazards);
      streetFx.step(dt, t, foes.sp.enc.hazards, foes.sp.enc.alive);
      const lock = foes.sp.enc.target;
      for (const r of foes.rows) {
        const near = Math.hypot(r.s.foe.x - m.x, r.s.foe.z - m.z) < FAR;
        r.v.show(near && !(r.v.deadT > 2.4));
        if (!near) continue;
        r.v.update(dt, t, fx);
        r.v.group.position.y += groundAt(here(), r.s.foe.x, r.s.foe.z) ?? 0;
      }
      const em = foes.sp.enc.embers;
      embers.forEach((o, i) => { const e = em[i]; o.visible = !!e; if (e) o.position.set(e.x, 0.25 + Math.min(1.2, e.age * 1.5) * 0.5, e.z); });
      lockMark.visible = !!lock && !stage?.staged && !qte.on; // no marker over a staged moment or its offer
      if (lock) lockMark.position.set(lock.x, (groundAt(here(), lock.x, lock.z) ?? 0) + (lock instanceof LampWisp ? 1.50 : 2.15) + Math.sin(t * 5) * 0.05, lock.z);
      sound.score?.setDanger(Math.min(1, foes.sp.fighting.reduce((k, f) => Math.max(k, 1 - Math.hypot(f.x - m.x, f.z - m.z) / 14), 0)));
    } else { embers.forEach(o => { o.visible = false; }); lockMark.visible = false; sound.score?.setDanger(0); }
    const dr = progress.get().dropped;
    pile.visible = !!dr && dr.region === region.id && Math.hypot(dr.x - m.x, dr.z - m.z) < 120;
    if (pile.visible && dr) pile.position.set(dr.x, 0.5 + Math.sin(t * 3) * 0.06, dr.z);
    if (frames % 6 === 0) glowFor(place.reach);
    for (const w of views.values()) w.update(dt, t, { cam, sun: moon.shadow.camera, x: m.x, z: m.z });
    // the solids the lens may not pass through
    exp.boxes = solids(here(), isDoorOpen).filter((b): b is Extract<typeof b, { kind: 'box' }> => b.kind === 'box' && (b.h ?? 2.6) > 0.5);
    const lk = foes?.sp.enc.target ?? null;
    if (!stage?.camera(cam, dt, t)) {
      exp.update(cam, dt, m, place.h, input.takeLook(), t, baseFov(), lk ? { x: lk.x, z: lk.z, h: (groundAt(here(), lk.x, lk.z) ?? 0) + 1 } : null);
      stage?.settle(cam, dt);
    }
    // a fixed lens for stills (tools/ashLook.mjs): [[x, y, z], [look x, y, z], fov?]
    const shot = (window as unknown as { __shotCam?: [number[], number[], number?] }).__shotCam;
    if (shot) { cam.position.set(shot[0][0], shot[0][1], shot[0][2]); cam.lookAt(shot[1][0], shot[1][1], shot[1][2]); if (shot[2]) { cam.fov = shot[2]; cam.updateProjectionMatrix(); } }
    sound.listen(cam.position.x * 0.3 + m.x * 0.7, cam.position.z * 0.3 + m.z * 0.7, exp.follow.yaw);
    // the sun and its shadow follow the hero, as the fight pages do
    focus.set(m.x, place.h, m.z);
    moon.target.position.copy(focus);
    moon.position.copy(focus).addScaledVector(moonDir, 55);
    c.sky.position.copy(cam.position);
    moods.update(cam.position);
    cam.updateMatrixWorld();
    renderer.info.reset();
    const t0 = performance.now();
    post.render(scene, cam, moon, t);
    cpu = performance.now() - t0;
    frames++;
    Object.assign(window, {
      __frames: frames, __pos: [m.x, place.h, m.z], __m: m, __pv: pv, __cam: exp, __place: place, __reach: () => place.reach,
      __views: () => streamer.loaded.slice(), __vitals: v, __progress: () => progress.get() as Progress, __transit: () => transit,
      __panel: panel, __saves: saves, __camera: cam, __region: () => region.id, __foes: () => foes, __stage: () => stage, __killed: killed, __talk: talk, __dying: () => dying,
      __go: (reach: string, x: number, z: number, yaw = Math.PI, rg?: string) => placeIn({ region: rg, reach, x, z, yaw }),
      __info: renderer.info.render, __fx: fx, __cpu: cpu, __scene: scene,
    });
  };

  // the first frame, then the page is shown
  resize();
  renderer.compile(scene, cam);
  document.body.classList.toggle('fps', Q.has('fps'));
  document.body.classList.add('ready');
  startLoop(step, draw);
}
