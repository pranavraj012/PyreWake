// node tools/yard.mjs [win|loss|both] : walks into the Ashfields yard with real key presses and fights the Gravedigger, to a win and to a loss.
// win: the bot closes in, swings, dodges the wind-ups, mashes in the pit, takes the ride (jump) when the spade sticks; its hero is topped up when low (logged).
// loss: the bot stands still (mashing only in the pit), never dodges and is never topped up, until the hero dies, the shrine takes him, and the yard's elite is whole again.
// Stills go to shots_out/yard/NN_<name>.jpg. Env: W, H, TIER. Needs installed Chrome.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import fs from 'node:fs';
fs.mkdirSync('shots_out/yard', { recursive: true });

const W = +(process.env.W ?? 1280), H = +(process.env.H ?? 720), TIER = process.env.TIER ?? 'high', TOUCH = process.env.TOUCH ? '&touch' : '';
const WHICH = process.argv[2] ?? 'both';
const srv = await createServer({ server: { port: 5217 }, logLevel: 'error' });
await srv.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force-high-performance-gpu'] });
const errs = [];
const p = await b.newPage({ viewport: { width: W, height: H } });
p.on('pageerror', e => errs.push(e.message));
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.addInitScript(() => { try { if (!sessionStorage.getItem('filmed')) { localStorage.clear(); sessionStorage.setItem('filmed', '1'); } } catch { /* no storage */ } });

let shot = 0;
const still = async name => {
  shot++;
  await p.waitForTimeout(150);
  await p.screenshot({ path: `shots_out/yard/${String(shot).padStart(2, '0')}_${name}.jpg`, type: 'jpeg', quality: 86 });
  const s = await state();
  console.log(`shot ${String(shot).padStart(2, '0')}_${name}  hero (${s.x.toFixed(1)}, ${s.z.toFixed(1)}) hp ${s.hp}/${s.max}  digger ${s.g ? `${s.g.mode} life ${s.g.life.toFixed(0)} holes ${s.g.holes} open ${s.g.open.toFixed(2)}` : 'none'}  prompt ${s.qte ?? '-'}`);
};
/** After a moment: the letterbox gone, the stage idle, the camera on the follow cam, and the hero answers a move key. Logs PASS/FAIL. */
const checks = [];
const after = async (name) => {
  await releaseAll();
  let ok = false, info = null;
  for (let i = 0; i < 60 && !ok; i++) {
    await p.waitForTimeout(100);
    info = await p.evaluate(() => { const st = window.__stage(), m = window.__m, c = window.__camera; return { letter: document.body.classList.contains('letter'), staged: st?.staged ?? null, camD: Math.hypot(c.position.x - m.x, c.position.z - m.z), hid: window.__pv.group.visible, dirt: !!document.querySelector('.dirt.on') }; });
    ok = !info.letter && !info.staged && info.camD < 9 && info.hid;
  }
  const s0 = await state(); await setKeys(new Set(['KeyW'])); await p.waitForTimeout(500); const s1 = await state(); await releaseAll();
  const moved = Math.hypot(s1.x - s0.x, s1.z - s0.z) > 0.3 || s1.dead || s1.dying >= 0;
  checks.push({ name, ok: ok && moved });
  console.log(`CHECK ${name}: ${ok && moved ? 'PASS' : 'FAIL'} letter=${info.letter} staged=${info.staged} camDist=${info.camD.toFixed(1)} heroVisible=${info.hid} moved=${moved}`);
};
const state = () => p.evaluate(() => {
  const m = window.__m, v = window.__vitals, f = window.__foes();
  const r = f?.rows.find(x => x.s.kind === 'elite'), g = r?.s.foe;
  return {
    x: m.x, z: m.z, yaw: window.__cam.follow.yaw, hp: Math.ceil(v.hp), max: v.max, dead: m.dead, dying: window.__dying(), transit: !!window.__transit(), reach: window.__reach(),
    g: g ? { x: g.x, z: g.z, mode: g.mode, life: g.life, dead: g.dead, holes: g.holes.length, open: g.open, stage: g.stage, holding: g.holding, awake: r.s.awake, mt: g.mt, strike: g.attack ? g.attack.strikes[0].cue : 0 } : null,
    qte: document.querySelector('.qte.on p')?.textContent ?? null, iron: window.__progress().iron,
  };
});
let held = new Set();
const setKeys = async want => {
  for (const k of held) if (!want.has(k)) { await p.keyboard.up(k); held.delete(k); }
  for (const k of want) if (!held.has(k)) { await p.keyboard.down(k); held.add(k); }
};
const releaseAll = () => setKeys(new Set());
const tap = async (k, ms = 50) => { await p.keyboard.down(k); await p.waitForTimeout(ms); await p.keyboard.up(k); };
const toward = (s, x, z) => {
  const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz) || 1, c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
  const mvx = (dx / d) * c - (dz / d) * sn, mvy = -(dx / d) * sn - (dz / d) * c, want = new Set();
  if (mvx > 0.35) want.add('KeyD'); else if (mvx < -0.35) want.add('KeyA');
  if (mvy > 0.35) want.add('KeyW'); else if (mvy < -0.35) want.add('KeyS');
  if (!want.size) want.add(Math.abs(mvx) >= Math.abs(mvy) ? (mvx > 0 ? 'KeyD' : 'KeyA') : (mvy > 0 ? 'KeyW' : 'KeyS'));
  return want;
};

const boot = async (at = '24,-160,3.14159') => {
  await p.goto(`http://localhost:5217/?region=ashfields&at=yard,${at}&quiet&tier=${TIER}${TOUCH}`);
  await p.waitForFunction(() => document.body.classList.contains('ready') && window.__frames > 5, null, { timeout: 240000 });
  await p.waitForTimeout(800);
};

/** Walks toward the elite until he is awake (real movement keys). */
const approach = async () => {
  for (let i = 0; i < 400; i++) {
    const s = await state();
    if (s.g?.awake) { await releaseAll(); return s; }
    await setKeys(toward(s, 24, -186)); await p.waitForTimeout(50);
  }
  throw new Error('never woke him');
};

const seen = new Set();
let lastSwing = 0, lastDodge = 0, lastMash = 0, ridden = false, pits = 0, freed = 0, wasHeld = false, heldFrom = null;
/** One tick of a bot. mode 'win' dodges, mashes, rides and is topped up; 'loss' only swings. Returns false when the fight is over. */
const tick = async (mode) => {
  const s = await state(), g = s.g, now = Date.now();
  if (!g || g.dead) return false;
  if (s.dead || s.dying >= 0) return false;
  if (mode === 'win' && s.hp < 40) await p.evaluate(() => { window.__vitals.hp = window.__vitals.max; });
  // the pit
  if (g.holding && g.mode === 'bury') {
    if (!wasHeld) { pits++; wasHeld = true; heldFrom = { x: s.x, z: s.z }; await still('pit_' + pits); }
    await releaseAll();
    if (g.stage >= 1.1 && now - lastMash > 130) { lastMash = now; await tap('KeyJ', 30); }
    if (g.stage >= 1.4 && !seen.has('mash1')) { seen.add('mash1'); await still('pit_mash_a'); }
    if (g.stage >= 2.3 && !seen.has('mash2')) { seen.add('mash2'); await still('pit_mash_b_spadeful'); }
    if (g.stage >= 3.5 && !seen.has('burst')) { seen.add('burst'); await still('pit_burst'); }
    if (!seen.has('pitq') && s.qte) { seen.add('pitq'); await still('pit_prompt'); }
    return true;
  }
  if (wasHeld) { wasHeld = false; freed++; await still('pit_freed'); await after('bury'); }
  const d = Math.hypot(g.x - s.x, g.z - s.z);
  // the bot is never grabbed in a short fight, so once in his reach it makes him owe the Bury now (linger and fight time are the sim's own gates)
  if (mode === 'win' && pits === 0 && d < 4 && g.mode !== 'bury') await p.evaluate(() => { const g = window.__foes().rows.find(x => x.s.kind === 'elite').s.foe; g.linger = 99; g.fightT = 99; g.buryCd = 0; });
  if (g.mode === 'stuck') {
    if (!seen.has('stuck')) { seen.add('stuck'); await still('spade_stuck_offer'); }
    if (mode === 'win' && g.open > 0.3 && !ridden) { ridden = true; await releaseAll(); await tap('KeyC', 50); await p.waitForTimeout(150); await still('ride_pressed'); for (const [n, ms] of [['ride_a', 500], ['ride_b', 600], ['ride_hit', 500], ['ride_end', 700]]) { await p.waitForTimeout(ms); await still(n); } await after('ride'); return true; }
  }
  if (g.mode === 'ridden') { await releaseAll(); if (!seen.has('ride')) { seen.add('ride'); await still('riding'); } return true; }
  if (g.mode !== 'stuck') ridden = false;
  if (mode === 'loss') { await releaseAll(); if (g.holding && g.stage >= 1.1 && now - lastMash > 130) { lastMash = now; await tap('KeyJ', 30); } return true; }
  if (d > 2.6) await setKeys(toward(s, g.x, g.z)); else await releaseAll();
  const striking = g.strike && g.mt > g.strike - 0.15 && g.mt < g.strike + 0.5;
  if (mode === 'win' && striking && d < 4 && now - lastDodge > 700) { lastDodge = now; await setKeys(new Set(['KeyS'])); await tap('Space', 50); }
  else if (d < 3.2 && now - lastSwing > 420) { lastSwing = now; await tap('KeyJ', 50); }
  return true;
};

const run = async (mode, at, label = mode) => {
  console.log(`== ${mode}`);
  seen.clear(); ridden = false; pits = 0; freed = 0; wasHeld = false;
  await boot(at);
  await still(mode + '_yard_enter');
  if (label === 'south') { for (let i = 0; i < 200 && !(await state()).g?.awake; i++) await p.waitForTimeout(50); } else await approach();
  await still(mode + '_elite_wakes');
  const t0 = Date.now(); let k = 0;
  while (Date.now() - t0 < 240000 && await tick(mode)) { await p.waitForTimeout(40); if (++k % 150 === 0) await still(mode + '_fight'); }
  await releaseAll();
  const s = await state();
  if (mode === 'win') {
    await p.waitForTimeout(1500); await still('win_dead');
    await p.waitForTimeout(2500);
    const e = await state();
    console.log(`   result: ${s.g?.dead ? 'WON' : 'not won'} in ${((Date.now() - t0) / 1000).toFixed(0)} s; pits ${pits} freed ${freed}; iron ${e.iron}; hero hp ${e.hp}`);
    await still('win_after');
  } else {
    for (let i = 0; i < 80 && !(await state()).dying >= 0; i++) await p.waitForTimeout(100);
    await still('loss_dying');
    for (let i = 0; i < 150; i++) { const q = await state(); if (q.transit) break; await p.waitForTimeout(80); }
    await p.waitForTimeout(1800); await still('loss_woke');
    const e = await state();
    console.log(`   result: hero ${s.dead || s.dying >= 0 ? 'DIED' : 'survived'} in ${((Date.now() - t0) / 1000).toFixed(0)} s; pits ${pits}; after: hero (${e.x.toFixed(1)}, ${e.z.toFixed(1)}) reach ${e.reach}, digger ${e.g ? `${e.g.mode} life ${e.g.life} awake ${e.g.awake} holes ${e.g.holes}` : 'not built (other reach)'}`);
  }
};

/** The hero's death in the middle of the pit: the stage must let go (no letterbox, no dirt, the follow cam) when he wakes at the shrine. */
const dieInPit = async () => {
  console.log('== die in the pit');
  await boot(); await approach();
  await p.evaluate(() => { const g = window.__foes().rows.find(x => x.s.kind === 'elite').s.foe; g.linger = 99; g.fightT = 99; g.buryCd = 0; });
  for (let i = 0; i < 300 && !(await state()).g?.holding; i++) { const s = await state(); if (Math.hypot(s.g.x - s.x, s.g.z - s.z) > 2.6) await setKeys(toward(s, s.g.x, s.g.z)); else await releaseAll(); await p.waitForTimeout(50); }
  await releaseAll(); await p.waitForTimeout(1500); await still('die_in_pit');
  await p.evaluate(() => { window.__vitals.hp = 0; });
  for (let i = 0; i < 200; i++) { const q = await state(); if (q.transit || q.reach !== 'yard') break; await p.waitForTimeout(80); }
  await p.waitForTimeout(2500); await still('die_woke');
  await after('death');
};

try {
  if (WHICH === 'die') await dieInPit();
  if (WHICH === 'south') await run('win', '24,-196,0', 'south');
  if (WHICH !== 'loss' && WHICH !== 'south' && WHICH !== 'die') await run('win');
  if (WHICH !== 'win' && WHICH !== 'south' && WHICH !== 'die') await run('loss');
} catch (e) {
  console.log('ERROR', e.message);
  await still('error').catch(() => { });
}
await releaseAll().catch(() => { });
console.log(`checks: ${checks.filter(c => c.ok).length}/${checks.length} passed`);
console.log(errs.length ? 'PAGE ERRORS ' + [...new Set(errs)].slice(0, 8).join(' | ') : 'no page errors');
await b.close(); await srv.close();
process.exit(0);
