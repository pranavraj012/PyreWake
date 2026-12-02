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
for (const k of kinds) {
  // close framings, each kind about the frame's height: the mourner and the hanging one from 4.5 m, the hound from 2.3 m
  const x = X[k], cam = { mourner: [[x + 0.6, 1.3, 4.2], [x, 0.95, 0], 46], hound: [[x + 0.5, 0.9, 2.2], [x, 0.45, 0], 46], hanging: [[x + 0.6, 1.4, 4.6], [x, 1.3, 0], 46] }[k];
  await p.evaluate(c => { window.__shotCam = c; }, cam);
  await p.evaluate(kk => { window.__foes.only(kk); window.__foes.hero(false); }, k);
  const clips = await p.evaluate(kk => window.__foes.clips(kk), k);
  for (const clip of clips) {
    const dur = await p.evaluate(([kk, cc]) => window.__foes.dur(kk, cc), [k, clip]);
    const ts = []; for (let t = 0; t <= dur + 1e-6 && ts.length < 14; t += 0.15) ts.push(+t.toFixed(2));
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
// the lineup: the three side by side, each in its idle-ish clip at one time
await p.evaluate(() => { delete window.__shotCam; window.__foes.only(null); window.__foes.free(null); window.__foes.hero(true); });
for (const [k, clip] of [['mourner', 'idle'], ['hound', 'trot'], ['hanging', 'hang']]) await p.evaluate(([kk, cc]) => window.__foes.pose(kk, cc, 1.0), [k, clip]);
await p.waitForTimeout(150);
await p.screenshot({ path: 'shots_out/foes_lineup.jpg', type: 'jpeg', quality: 90 }); out.push('shots_out/foes_lineup.jpg');
console.log(errs.length ? 'ERRORS ' + errs.slice(0, 8).join(' | ') : 'ok'); console.log(out.join('\n'));
await b.close(); await srv.close(); process.exit(0);
