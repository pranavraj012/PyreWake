// node tools/ashRun.mjs : walks the whole Ashfields slice (module F) from the player camera with real key presses, and films it.
// Route: the Last Pyre (Ammaji, the way out), the Cold Pyres (shrine A, mourners, the Kauri bowl, the Name-bead jump), the Banyan Road (the hanging
// ones, the hounds, shrine B), the yard (the elite's ground, Lohar's pit), the shortcut back (the root gate, shrine A again), the hub with Lohar, the court gate.
// Stills go to shots_out/ash_run_NN_<name>.jpg; contact sheets to shots_out/ash_run_sheet_N.jpg. The bot's hero is topped up when low (logged): the film is of the places.
// Env: W, H (size), TIER (high|mid|phone), ONLY=a,b (run only these steps), FAST=1 (no pause between stills).
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import fs from 'node:fs';
fs.mkdirSync('shots_out', { recursive: true });

const W = +(process.env.W ?? 1280), H = +(process.env.H ?? 720), TIER = process.env.TIER ?? 'high';
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const srv = await createServer({ server: { port: 5216 }, logLevel: 'error' });
await srv.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force-high-performance-gpu'] });
const errs = [];
const p = await b.newPage({ viewport: { width: W, height: H } });
p.on('pageerror', e => errs.push(e.message));
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.addInitScript(() => { try { if (!sessionStorage.getItem('filmed')) { localStorage.clear(); sessionStorage.setItem('filmed', '1'); } } catch { /* no storage */ } });
await p.goto(`http://localhost:5216/?region=hub&quiet&tier=${TIER}`);
await p.waitForFunction(() => document.body.classList.contains('ready') && window.__frames > 5, null, { timeout: 240000 });

let shot = 0;
const names = [];
const still = async name => {
  shot++;
  const file = `shots_out/ash_run_${String(shot).padStart(2, '0')}_${name}.jpg`;
  await p.waitForTimeout(process.env.FAST ? 60 : 250);
  await p.screenshot({ path: file, type: 'jpeg', quality: 86 });
  names.push([file, name]);
  const s = await state();
  console.log(`shot ${file}  ${s.region}/${s.reach} (${s.x.toFixed(1)}, ${s.h.toFixed(2)}, ${s.z.toFixed(1)})  hp ${s.hp}/${s.max}  kauri ${s.kauri}`);
};

const state = () => p.evaluate(() => {
  const m = window.__m, pl = window.__place, v = window.__vitals, f = window.__foes();
  const awake = f ? f.rows.filter(r => r.s.awake && !r.s.foe.dead && r.s.foe.lockable).map(r => ({ x: r.s.foe.x, z: r.s.foe.z, kind: r.s.kind, mode: r.s.foe.mode, mt: r.s.foe.mt, hang: r.s.foe.phase, strike: r.s.foe.attack ? r.s.foe.attack.strikes[0].cue : 0 })) : [];
  return { x: m.x, z: m.z, h: pl.h, reach: pl.reach, region: window.__region(), hp: Math.ceil(v.hp), max: v.max, kauri: window.__progress().kauri, transit: !!window.__transit(), yaw: window.__cam.follow.yaw, dead: m.dead, dying: window.__dying(), awake, talk: window.__talk.open, prompt: document.querySelector('.prompt.on span')?.textContent ?? null };
});

let held = new Set();
const setKeys = async want => {
  for (const k of held) if (!want.has(k)) { await p.keyboard.up(k); held.delete(k); }
  for (const k of want) if (!held.has(k)) { await p.keyboard.down(k); held.add(k); }
};
const releaseAll = () => setKeys(new Set());
const tap = async (k, ms = 60) => { await p.keyboard.down(k); await p.waitForTimeout(ms); await p.keyboard.up(k); };
const settle = async () => { for (let i = 0; i < 300; i++) { const s = await state(); if (!s.transit && !s.dead) return s; await p.waitForTimeout(40); } };
const topUp = async s => { if (s.hp < 40) { await p.evaluate(() => { window.__vitals.hp = window.__vitals.max; }); console.log('  (hero topped up)'); } };

/** The keys that walk toward (x, z), relative to the camera the page turns behind the hero. */
const toward = (s, x, z) => {
  const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz) || 1, c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
  const mvx = (dx / d) * c - (dz / d) * sn, mvy = -(dx / d) * sn - (dz / d) * c, want = new Set();
  if (mvx > 0.35) want.add('KeyD'); else if (mvx < -0.35) want.add('KeyA');
  if (mvy > 0.35) want.add('KeyW'); else if (mvy < -0.35) want.add('KeyS');
  if (!want.size) want.add(Math.abs(mvx) >= Math.abs(mvy) ? (mvx > 0 ? 'KeyD' : 'KeyA') : (mvy > 0 ? 'KeyW' : 'KeyS'));
  return want;
};

let lastSwing = 0, lastDodge = 0, fought = 0;
/** One tick of the fight bot: close on the nearest awake foe and swing; dodge a wind-up that is about to land. Returns true while it is fighting. */
const fightTick = async s => {
  const near = s.awake.map(f => ({ ...f, d: Math.hypot(f.x - s.x, f.z - s.z) })).filter(f => f.d < 7).sort((a, b) => a.d - b.d)[0];
  if (!near) return false;
  await topUp(s);
  const now = Date.now();
  if (near.d > 1.7) await setKeys(toward(s, near.x, near.z)); else await releaseAll();
  const striking = near.strike && near.mt > near.strike - 0.15 && near.mt < near.strike + 0.5;
  if (striking && near.d < 3.2 && now - lastDodge > 700) { lastDodge = now; await setKeys(new Set(['KeyS'])); await tap('Space', 50); }
  else if (near.d < 2.6 && now - lastSwing > 420) { lastSwing = now; await tap('KeyJ', 50); fought++; }
  return true;
};

/** Walks to (x, z), fighting whatever wakes on the way. Returns early across a passage. */
const walkTo = async (x, z, { tol = 0.7, limit = 30000, fight = true } = {}) => {
  const t0 = Date.now();
  await settle();
  let lastPos = null, stuckAt = Date.now();
  while (Date.now() - t0 < limit) {
    const s = await state();
    if (s.transit) { await releaseAll(); return s; }
    if (s.dead || s.dying >= 0) { await releaseAll(); await settle(); return await state(); }
    if (fight && await fightTick(s)) { await p.waitForTimeout(40); continue; }
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < tol) { await releaseAll(); return s; }
    if (!lastPos || Math.hypot(lastPos.x - s.x, lastPos.z - s.z) > 0.3) { lastPos = s; stuckAt = Date.now(); }
    else if (Date.now() - stuckAt > 4000) { await releaseAll(); throw new Error(`stuck at (${s.x.toFixed(2)}, ${s.z.toFixed(2)}) on ${s.region}/${s.reach} going to (${x}, ${z})`); }
    await setKeys(toward(s, x, z));
    await p.waitForTimeout(40);
  }
  await releaseAll();
  const s = await state();
  throw new Error(`walk to (${x}, ${z}) timed out at (${s.x.toFixed(2)}, ${s.z.toFixed(2)}) on ${s.region}/${s.reach}`);
};
const path = async (pts, o) => { for (const [x, z] of pts) { const s = await walkTo(x, z, o); if (s.transit) return s; } };
const act = async () => { await releaseAll(); await tap('KeyG', 80); await p.waitForTimeout(250); };
const say = () => p.evaluate(() => document.querySelector('#world-msg')?.textContent ?? '');
const step = async (name, fn) => { if (ONLY && !ONLY.has(name)) return; const t0 = Date.now(); console.log(`== ${name}`); await fn(); console.log(`   ${name} done in ${((Date.now() - t0) / 1000).toFixed(0)} s`); };
const fightFor = async (ms, until, minMs = 0) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const s = await state(); if (Date.now() - t0 > minMs && until?.(s)) break; if (!await fightTick(s)) { await releaseAll(); await p.waitForTimeout(60); } } await releaseAll(); };

try {
  await step('hub', async () => {
    await still('hub_start');
    await walkTo(-9, 8, { fight: false }); await still('hub_shrine');
    await walkTo(8.8, 6.2, { fight: false }); await still('hub_ammaji_near');
    await act(); await p.waitForTimeout(500); await still('hub_ammaji_talk');
    await p.evaluate(() => { window.__talk.close(); });
    await walkTo(0, -6, { fight: false }); await still('hub_pyres');
    await act(); await still('hub_pyres_inscription');
    await walkTo(4, -20, { fight: false }); await walkTo(0, -24, { fight: false });
    await walkTo(0, -27.2, { fight: false }); await settle(); await p.waitForTimeout(500);
  });

  await step('pyres', async () => {
    let s = await state();
    if (s.reach !== 'pyres') await p.evaluate(() => window.__go('pyres', 0, 16, Math.PI, 'ashfields'));
    await p.waitForTimeout(700); await still('pyres_start_banyan');
    await walkTo(-9, 9.5, { fight: false }); await act(); await still('pyres_shrine_a_rest');
    await path([[-4, -4], [-4, -10]]);
    await fightFor(25000, s => s.awake.length === 0); await still('pyres_after_mourners');
    await path([[-7, -26], [-17, -34]]); await walkTo(-23.4, -37.1, { tol: 0.35 });
    await act(); await still('pyres_kauri_bowl'); console.log('   say:', await say());
    await path([[-12, -36], [-6, -35]], { fight: false });
    // the Name-bead: jump from the south edge of the collapsed pyre
    await releaseAll(); await setKeys(toward(await state(), -6, -42)); await tap('KeyC', 60); await p.waitForTimeout(700); await releaseAll();
    await p.waitForTimeout(500); await still('pyres_on_collapsed_pyre'); const sj = await state(); console.log('   on the pyre: h', sj.h.toFixed(2), 'prompt', sj.prompt);
    await act(); console.log('   say:', await say());
    await fightFor(30000, s => s.awake.length === 0, 2000); await still('pyres_fight_g4');
    await path([[0, -34], [12, -40], [14, -50], [24, -54]]);
    await walkTo(24, -60.2, { fight: false }); await settle();
  });

  await step('road', async () => {
    let s = await state();
    if (s.reach !== 'road') await p.evaluate(() => window.__go('road', 24, -66, Math.PI));
    await p.waitForTimeout(600); await still('road_enter');
    await walkTo(24, -70); await still('road_tunnel');
    await walkTo(24, -77); await still('road_hanging_cue');
    await fightFor(6000, s => s.awake.length === 0); await still('road_hanging_down');
    await walkTo(24, -96); await still('road_tunnel_end');
    // the ledge with the Pyre-iron
    await path([[29, -87], [39, -87], [43.5, -88]]); await still('road_ledge'); await act(); console.log('   say:', await say());
    await path([[30, -87], [24, -98]]);
    await walkTo(24, -104); await still('road_clearing_hounds'); await p.waitForTimeout(800);
    await fightFor(60000, s => s.awake.length === 0, 3000); await still('road_hounds_down');
    await walkTo(24, -133.6, { fight: false }); await act(); await still('road_shrine_b');
  });

  await step('yard', async () => {
    let s = await state();
    if (s.reach !== 'yard' && s.reach !== 'road') await p.evaluate(() => window.__go('road', 24, -140, Math.PI));
    await walkTo(24, -146.9, { fight: false }); await settle(); await p.waitForTimeout(600); await still('yard_enter');
    await walkTo(24, -166); await still('yard_wide');
    await walkTo(3.6, -172, { fight: false, tol: 0.3 }); await still('yard_pit_near');
    await act(); await p.waitForTimeout(600); await still('yard_lohar_talk'); console.log('   say:', await say());
    await p.evaluate(() => { window.__talk.close(); }); await p.waitForTimeout(300);
    await walkTo(24, -178); await still('yard_elite_wakes');
    await fightFor(40000, s => s.awake.length === 0, 3000); await still('yard_elite_fight');
    await walkTo(24, -212, { fight: false }); await still('yard_court_gate');
  });

  await step('death', async () => {
    // die to the mourners with Kauri in the purse: the ash keeps them where he fell, the foes rise, he wakes at the last shrine, and takes them back
    await p.evaluate(() => window.__go('pyres', -9, 9.6, Math.PI, 'ashfields')); await p.waitForTimeout(500); await act();
    await p.evaluate(() => { window.__go('pyres', 4, -6, Math.PI); window.__progress().kauri = 50; window.__vitals.hp = 6; });
    await p.waitForTimeout(500);
    for (let i = 0; i < 400; i++) { const s = await state(); if (s.dying >= 0 || s.dead) break; await p.waitForTimeout(100); }
    await still('death_dying');
    for (let i = 0; i < 100; i++) { const s = await state(); if (s.transit) break; await p.waitForTimeout(80); }
    await settle(); await p.waitForTimeout(700); await still('death_woke_at_shrine');
    const d = await p.evaluate(() => window.__progress().dropped); console.log('   dropped:', JSON.stringify(d));
    if (d) { await walkTo(d.x, d.z, { tol: 1.0 }); await fightFor(20000, s => s.awake.length === 0, 1500); await walkTo(d.x, d.z, { tol: 1.2, fight: false }); await p.waitForTimeout(300); await still('death_kauri_back'); }
    console.log('   kauri now', (await state()).kauri);
  });

  await step('shortcut', async () => {
    await p.evaluate(() => window.__go('road', 24, -140, 0));
    await p.waitForTimeout(600);
    await path([[16, -138], [-22, -138], [-26, -130], [-26, -100], [-26, -75], [-26, -66]], { fight: false });
    await walkTo(-26, -63.2, { fight: false }); await settle(); await p.waitForTimeout(600);
    await still('shortcut_far_side_of_gate'); const s0 = await state(); console.log('   prompt', s0.prompt);
    await act(); await p.waitForTimeout(500); await still('shortcut_gate_open'); console.log('   say:', await say());
    await path([[-26, -56], [-26, -40], [-15, -10], [-9, 9.5]], { fight: false });
    await still('shortcut_at_shrine_a');
  });

  await step('hub2', async () => {
    await path([[0, 14], [0, 21.8]], { fight: false });
    await settle(); await p.waitForTimeout(700); await still('hub_again');
    await walkTo(-12.4, -0.2, { fight: false, tol: 0.3 }); await still('hub_lohar'); await act(); await p.waitForTimeout(500); await still('hub_lohar_talk');
    await p.evaluate(() => { window.__talk.close(); });
  });

  await step('gate', async () => {
    await p.evaluate(() => window.__go('yard', 24, -210, 0, 'ashfields'));
    await p.waitForTimeout(800);
    await walkTo(24, -224.8, { fight: false }).catch(() => { });
    await p.waitForTimeout(250); await still('gate_fade');
    await p.waitForFunction(() => location.search.includes('boss=1'), null, { timeout: 20000 });
    await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 120000 });
    await p.waitForTimeout(1500); await still('gate_the_kings_page');
  });
} catch (e) {
  console.log('ERROR', e.message);
  await still('error').catch(() => { });
}
await releaseAll().catch(() => { });
console.log(errs.length ? 'PAGE ERRORS ' + [...new Set(errs)].slice(0, 8).join(' | ') : 'no page errors', ' swings', fought);

// contact sheets: 12 stills each, 3 across
const sheet = await b.newPage({ viewport: { width: 1920, height: 1080 } });
for (let i = 0, n = 1; i < names.length; i += 12, n++) {
  const part = names.slice(i, i + 12);
  const html = `<body style="margin:0;background:#111;display:grid;grid-template-columns:repeat(3,640px);gap:0">${part.map(([f, name]) => `<figure style="margin:0;position:relative"><img width="640" height="360" src="data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}"><figcaption style="position:absolute;left:6px;bottom:4px;color:#fff;font:12px sans-serif;text-shadow:0 0 4px #000">${name}</figcaption></figure>`).join('')}</body>`;
  await sheet.setContent(html);
  await sheet.waitForTimeout(300);
  await sheet.screenshot({ path: `shots_out/ash_run_sheet_${n}.jpg`, type: 'jpeg', quality: 86 });
  console.log(`sheet shots_out/ash_run_sheet_${n}.jpg`);
}
await b.close(); await srv.close();
process.exit(0);
