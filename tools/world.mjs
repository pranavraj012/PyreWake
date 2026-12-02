// node tools/world.mjs : walks the test region (?region=test) with real key presses and films it.
// Route: the stairs and the plateau, the ramp and the ledge, a fall into the hole (back to the shrine), a rest, the door,
// reach b, its shrine, and the way back to reach a. Stills go to shots_out/world_NN_<name>.jpg; the log says where the hero is.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import fs from 'node:fs';
fs.mkdirSync('shots_out', { recursive: true });

const W = +(process.env.W ?? 1280), H = +(process.env.H ?? 720);
const srv = await createServer({ server: { port: 5215 }, logLevel: 'error' });
await srv.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force-high-performance-gpu'] });
const errs = [];
const p = await b.newPage({ viewport: { width: W, height: H } });
p.on('pageerror', e => errs.push(e.message));
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
// a clean save each run, so the film starts at the yard
await p.addInitScript(() => { try { if (!sessionStorage.getItem('filmed')) { localStorage.clear(); sessionStorage.setItem('filmed', '1'); } } catch { /* no storage */ } });
await p.goto('http://localhost:5215/?region=test');
await p.waitForFunction(() => document.body.classList.contains('ready') && window.__frames > 5, null, { timeout: 180000 });

let shot = 0;
const still = async name => {
  shot++;
  const file = `shots_out/world_${String(shot).padStart(2, '0')}_${name}.jpg`;
  await p.waitForTimeout(250);
  await p.screenshot({ path: file, type: 'jpeg', quality: 88 });
  const s = await state();
  console.log(`shot ${file}  at ${s.reach} (${s.x.toFixed(1)}, ${s.h.toFixed(2)}, ${s.z.toFixed(1)})  hp ${s.hp}/${s.max}  flasks ${s.flasks}  cam ${s.cam}`);
};

const state = () => p.evaluate(() => {
  const m = window.__m, pl = window.__place, v = window.__vitals;
  return { x: m.x, z: m.z, h: pl.h, reach: pl.reach, hp: Math.ceil(v.hp), max: v.max, flasks: window.__progress().flasks.count, transit: !!window.__transit(), yaw: window.__cam.follow.yaw, cam: window.__camera.position.toArray().map(v => +v.toFixed(2)) };
});

// keys held now, to release at the end of each walk
let held = new Set();
const setKeys = async want => {
  for (const k of held) if (!want.has(k)) { await p.keyboard.up(k); held.delete(k); }
  for (const k of want) if (!held.has(k)) { await p.keyboard.down(k); held.add(k); }
};
const releaseAll = () => setKeys(new Set());

/** Walks to (x, z) in the world by steering with WASD relative to the camera (the page turns the camera behind the hero). */
// Returns early when a passage or a fall starts (the caller settles it).
const walkTo = async (x, z, { tol = 0.45, limit = 14000 } = {}) => {
  const t0 = Date.now();
  await settle();
  while (Date.now() - t0 < limit) {
    const s = await state();
    if (s.transit) { await releaseAll(); return s; }
    const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz);
    if (d < tol) { await releaseAll(); return s; }
    // the world direction, turned into the camera's frame the page uses: mx = mv.x cos - mv.y sin, mz = -mv.x sin - mv.y cos
    const c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
    const mvx = (dx / d) * c - (dz / d) * sn, mvy = -(dx / d) * sn - (dz / d) * c;
    const want = new Set();
    if (mvx > 0.35) want.add('KeyD'); else if (mvx < -0.35) want.add('KeyA');
    if (mvy > 0.35) want.add('KeyW'); else if (mvy < -0.35) want.add('KeyS');
    if (!want.size) want.add(Math.abs(mvx) >= Math.abs(mvy) ? (mvx > 0 ? 'KeyD' : 'KeyA') : (mvy > 0 ? 'KeyW' : 'KeyS'));
    await setKeys(want);
    await p.waitForTimeout(40);
  }
  await releaseAll();
  const s = await state();
  throw new Error(`walk to (${x}, ${z}) stuck at (${s.x.toFixed(2)}, ${s.z.toFixed(2)}) on ${s.reach}`);
};

/** Waits until a passage or a fall is over. */
const settle = async () => {
  for (let i = 0; i < 200; i++) { const s = await state(); if (!s.transit) return s; await p.waitForTimeout(40); }
};

const log = (msg, s) => console.log(msg, s ? `(${s.x.toFixed(1)}, ${s.h.toFixed(2)}, ${s.z.toFixed(1)}) on ${s.reach}` : '');

// 1. the yard, from the start
await still('yard_start');

// 2. the stairs to the plateau
let s = await walkTo(-10, 2.6);
log('at the stairs', s);
s = await walkTo(-10, -4.2);
log('on the plateau', s);
await still('plateau');

// 3. down, east along the south of the yard, north to the ramp, and up the ramp to the ledge
await walkTo(-10, 3.2);
await walkTo(16.6, 3.2);
await walkTo(17.2, -5);
s = await walkTo(11, -5);
log('on the ramp', s);
s = await walkTo(7.4, -5);
log('on the ledge', s);
await still('ledge');

// 4. off the ledge's west edge into the hole: a fall, and the hero wakes at the yard shrine
s = await walkTo(4.6, -5, { tol: 0.3 });
await still('edge');
s = await walkTo(1.0, -5, { tol: 0.3 });
log('falling', s);
s = await settle();
await p.waitForTimeout(500);
s = await state();
log('after the fall', s);
await still('woke_after_fall');

// 5. rest at the shrine
s = await walkTo(-5, 6.7, { tol: 0.3 });
log('at the shrine', s);
await p.keyboard.press('KeyG');
await p.waitForTimeout(400);
await still('rested');

// 6. to the door (closed), then open it
await walkTo(-5, -10);
s = await walkTo(0, -10.6, { tol: 0.25 });
await still('at_door');
await p.keyboard.press('KeyG');
await p.waitForTimeout(900);
log('door flag', s);
if (!(await p.evaluate(() => window.__progress().flags['door:a1']))) throw new Error('the door did not open');
await still('door_open');

// 7. through the door into reach b
await walkTo(0, -12.2, { tol: 0.4 });
s = await settle();
await p.waitForTimeout(600);
s = await state();
log('in the hall', s);
await still('hall');

// 8. the hall's shrine, and a rest there
s = await walkTo(-4, -1.8, { tol: 0.35 });
await p.keyboard.press('KeyG');
await p.waitForTimeout(400);
await still('hall_rested');

// 9. back out through the south doorway into the yard
await walkTo(0, 6.5);
await walkTo(0, 9);
s = await settle();
await p.waitForTimeout(600);
s = await state();
log('back in the yard', s);
await still('yard_again');

await releaseAll();
console.log(errs.length ? 'ERRORS ' + errs.slice(0, 6).join(' | ') : 'no errors');
await b.close();
await srv.close();
process.exit(0);
