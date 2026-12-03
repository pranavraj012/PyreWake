// node tools/foes.mjs [mourner|hound|hanging ...] [--live] : films the Ashfields' foes on ?foes=ashfields, clip by clip.
// One contact sheet per clip (shots_out/foes_<kind>_<clip>.jpg, a frame every 0.15 s from the gameplay camera) and the lineup (shots_out/foes_lineup.jpg).
// --live lets the sims run (the lineup then shows where they are, not the clip): the clip sheets always force the clip.
// TIER=phone for the phone LOD.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import sharp from 'sharp';
import fs from 'node:fs';
fs.mkdirSync('shots_out', { recursive: true });
const args = process.argv.slice(2), ALL = ['mourner', 'hound', 'hanging'], X = { mourner: -2.2, hound: 0, hanging: 2.2 };
const want = args.filter(a => ALL.includes(a)), kinds = want.length ? want : ALL, live = args.includes('--live'), tier = process.env.TIER ?? 'phone';
const srv = await createServer({ server: { port: 5215 }, logLevel: 'error' }); await srv.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force-high-performance-gpu'] });
const errs = [], out = [];
const p = await b.newPage({ viewport: { width: 800, height: 800 } });
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(`http://localhost:5215/?foes=ashfields&tier=${tier}&still${live ? '&live' : ''}`);
await p.waitForFunction(() => document.body.classList.contains('ready') && window.__frames > 5, null, { timeout: 180000 });
await p.waitForTimeout(1500); // the loading veil fades over 0.8 s
const tile = async (label) => sharp(await p.screenshot({ type: 'jpeg', quality: 90 })).resize(400, 400).composite([{ input: Buffer.from(`<svg width="400" height="30"><text x="8" y="22" font-size="18" fill="white">${label}</text></svg>`), top: 0, left: 0 }]).toBuffer();
const sheet = async (tiles, file) => {
  const cols = Math.min(4, tiles.length), rows = Math.ceil(tiles.length / cols);
  await sharp({ create: { width: 400 * cols, height: 400 * rows, channels: 3, background: '#000' } }).composite(tiles.map((t, i) => ({ input: t, left: (i % cols) * 400, top: Math.floor(i / cols) * 400 }))).jpeg({ quality: 86 }).toFile(file);
  out.push(file);
};
// --pose <kind> <clip> <t>: one pose from four sides (shots_out/foes_pose.jpg), then stop
const pi = args.indexOf('--pose');
if (pi >= 0) {
  const [k, clip, at] = [args[pi + 1], args[pi + 2], +args[pi + 3]], x = X[k], h = { mourner: 1.1, hound: 0.45, hanging: 1.4 }[k], r = { mourner: 3.6, hound: 2.2, hanging: 4 }[k], tiles = [];
  await p.evaluate(kk => { window.__foes.only(kk); window.__foes.hero(false); }, k);
  await p.evaluate(([kk, cc, tt]) => window.__foes.pose(kk, cc, tt), [k, clip, at]);
  for (const a of [0, 1.57, 3.14, -1.57]) {
    await p.evaluate(c => { window.__shotCam = c; }, [[x + Math.sin(a) * r, h + 0.4, Math.cos(a) * r + 0.4], [x, h, 0.4], 46]);
    await p.waitForTimeout(90);
    tiles.push(await tile(`${k} ${clip} ${at}s, ${['front', 'left', 'back', 'right'][[0, 1.57, 3.14, -1.57].indexOf(a)]}`));
  }
  await sheet(tiles, 'shots_out/foes_pose.jpg');
  console.log(errs.length ? 'ERRORS ' + errs.slice(0, 8).join(' | ') : 'ok'); console.log(out.join('\n'));
  await b.close(); await srv.close(); process.exit(0);
}
for (const k of kinds) {
  // three-quarter framings from about 5 m, wide enough for the whole move (the hound's lunge carries it 2 m toward +z, so it is filmed from the side)
  const x = X[k], cam = { mourner: [[x + 2.6, 1.6, 4.4], [x, 1.05, 0.5], 46], hound: [[x + 3.9, 1.2, 1.3], [x, 0.4, 1.15], 46], hanging: [[x + 3.0, 2.3, 6.6], [x, 1.9, 0], 46] }[k];
  await p.evaluate(c => { window.__shotCam = c; }, cam);
  await p.evaluate(kk => { window.__foes.only(kk); window.__foes.hero(false); }, k);
  const clips = await p.evaluate(kk => window.__foes.clips(kk), k);
  for (const clip of clips) {
    const dur = await p.evaluate(([kk, cc]) => window.__foes.dur(kk, cc), [k, clip]);
    // every 0.15 s; a short clip (a stride, a hop) every eighth of it
    const step = dur <= 0.7 ? dur / 8 : 0.15, ts = []; for (let t = 0; t <= dur + 1e-6 && ts.length < 14; t += step) ts.push(+t.toFixed(3));
    const tiles = [];
    for (const t of ts) {
      await p.evaluate(([kk, cc, tt]) => window.__foes.pose(kk, cc, tt), [k, clip, t]);
      await p.waitForTimeout(70);
      tiles.push(await tile(`${k} ${clip} ${t.toFixed(2)}s`));
    }
    await sheet(tiles, `shots_out/foes_${k}_${clip}.jpg`);
    await p.evaluate(kk => window.__foes.free(kk), k);
  }
}
// portraits: the model up close from four sides, in its standing clip
const STAND = { mourner: 'idle', hound: 'idle', hanging: 'idle' }, H = { mourner: 0.95, hound: 0.45, hanging: 1.6 }, R = { mourner: 3.4, hound: 1.8, hanging: 3.6 };
for (const k of kinds) {
  const x = X[k], h = H[k], r = R[k], tiles = [];
  await p.evaluate(kk => { window.__foes.only(kk); window.__foes.hero(false); }, k);
  await p.evaluate(([kk, cc]) => window.__foes.pose(kk, cc, 0.4), [k, STAND[k]]);
  for (const [a, lbl] of [[0.6, 'front 3/4'], [1.57, 'side'], [2.6, 'back 3/4'], [0.25, 'head']]) {
    const near = lbl === 'head', rr = near ? r * 0.36 : r;
    const c = near ? await p.evaluate(kk => window.__foes.bone(kk, 'head'), k) : [x, h, 0];
    await p.evaluate(c => { window.__shotCam = c; }, [[c[0] + Math.sin(a) * rr, c[1] + 0.12, c[2] + Math.cos(a) * rr], [c[0], c[1] - (near ? 0.02 : 0.08), c[2]], near ? 40 : 46]);
    await p.waitForTimeout(90);
    tiles.push(await tile(`${k} ${lbl}`));
  }
  await sheet(tiles, `shots_out/foes_${k}_portrait.jpg`);
  await p.evaluate(kk => window.__foes.free(kk), k);
}
// the read test: each kind's attack from the gameplay camera's distance (about 10 m, behind and above the hero), every 0.15 s
const FAR = { mourner: ['swipe', 'grab'], hound: ['lunge', 'feint'], hanging: ['land', 'rake'] };
await p.evaluate(() => { window.__foes.hero(true); });
for (const k of kinds) {
  const x = X[k];
  // a hound comes in from the flank (the pack circles), so its camera sits over the shoulder, 35 degrees off its line
  await p.evaluate(c => { window.__shotCam = c; }, k === 'hound' ? [[x + 6.6, 3.0, 8.6], [x, 0.5, 0.8], 46] : [[x + 3.4, 3.0, 10.4], [x, 0.8, 0.8], 46]);
  await p.evaluate(kk => { window.__foes.only(kk); }, k);
  for (const clip of FAR[k]) {
    const dur = await p.evaluate(([kk, cc]) => window.__foes.dur(kk, cc), [k, clip]);
    const tiles = [];
    for (let t = 0; t <= dur + 1e-6 && tiles.length < 12; t += 0.15) {
      await p.evaluate(([kk, cc, tt]) => window.__foes.pose(kk, cc, tt), [k, clip, t]);
      await p.waitForTimeout(70);
      tiles.push(await tile(`${k} ${clip} ${t.toFixed(2)}s (10 m)`));
    }
    await sheet(tiles, `shots_out/foes_far_${k}_${clip}.jpg`);
    await p.evaluate(kk => window.__foes.free(kk), k);
  }
}
// deaths, filmed live (the sim is killed and the view burns it out in real time; the stage is reloaded afterwards): a frame every 0.15 s
for (const k of kinds) {
  const x = X[k], c = { mourner: [[x + 2.4, 1.5, 4.4], [x, 0.9, 0.3], 46], hound: [[x + 2.4, 1.1, 2.4], [x, 0.4, 0.2], 46], hanging: [[x + 2.4, 1.5, 4.6], [x, 0.9, 0.3], 46] }[k];
  await p.evaluate(cc => { window.__shotCam = cc; }, c);
  await p.evaluate(kk => { window.__foes.only(kk); window.__foes.hero(false); window.__foes.pose(kk, kk === 'hanging' ? 'idle' : kk === 'hound' ? 'idle' : 'idle', 0.3); }, k);
  if (k === 'hanging') await p.evaluate(() => { const s = window.__foes.sims.hanging; s.phase = 'fight'; s.mode = 'idle'; });
  await p.waitForTimeout(300);
  await p.evaluate(kk => window.__foes.kill(kk), k);
  const tiles = [], t0 = Date.now();
  for (let i = 0; i < 14; i++) { const due = t0 + i * 150; const w = due - Date.now(); if (w > 0) await p.waitForTimeout(w); tiles.push(await tile(`${k} death ${((Date.now() - t0) / 1000).toFixed(2)}s (live)`)); }
  await sheet(tiles, `shots_out/foes_${k}_death.jpg`);
}
await p.reload();
await p.waitForFunction(() => document.body.classList.contains('ready') && window.__frames > 5, null, { timeout: 180000 });
await p.waitForTimeout(1500);
// the lineup: the three side by side, each in its idle-ish clip at one time
await p.evaluate(() => { delete window.__shotCam; window.__foes.only(null); window.__foes.free(null); window.__foes.hero(true); });
for (const [k, clip] of [['mourner', 'idle'], ['hound', 'trot'], ['hanging', 'hang']]) await p.evaluate(([kk, cc]) => window.__foes.pose(kk, cc, 1.0), [k, clip]);
await p.waitForTimeout(150);
await p.screenshot({ path: 'shots_out/foes_lineup.jpg', type: 'jpeg', quality: 90 }); out.push('shots_out/foes_lineup.jpg');
console.log(errs.length ? 'ERRORS ' + errs.slice(0, 8).join(' | ') : 'ok'); console.log(out.join('\n'));
await b.close(); await srv.close(); process.exit(0);
