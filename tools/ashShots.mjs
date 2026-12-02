// node tools/ashShots.mjs [names|lineup] : renders the Ashfields pieces with the game's surface shader (tools/ash/ash.ts) into shots_out/ash_<name>.jpg.
// `lineup` writes shots_out/ash_lineup.jpg. Extra shots: `banyan_far` (100 m silhouette). Needs installed Chrome.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import fs from 'node:fs';
fs.mkdirSync('shots_out', { recursive: true });
const PIECES = ['ashPyre0', 'ashPyre1', 'ashPyre2', 'ashBanyan', 'ashArch0', 'ashArch1', 'ashGrave0', 'ashGrave1', 'ashEarth', 'ashBowl', 'ashPole', 'ashStrip', 'ashShrine', 'ashGateClosed', 'ashGateOpen'];
const args = process.argv.slice(2);
const want = args.length ? args : ['lineup', ...PIECES, 'banyan_far', 'banyan_near'];
const SHOTS = {
  lineup: { q: 'lineup=1', w: 1600, h: 900, out: 'ash_lineup.jpg' },
  banyan_far: { q: 'name=ashBanyan&dist=150&fov=22&dir=0.25,0.12,1', w: 1280, h: 720, out: 'ash_banyan_far.jpg' },
  banyan_near: { q: 'name=ashBanyan&dir=0.8,0.35,1&k=0.7', w: 1280, h: 800, out: 'ash_banyan_near.jpg' },
  banyan_mid: { q: 'name=ashBanyan&dir=0.5,0.25,1&dist=95&fov=38', w: 1280, h: 800, out: 'ash_banyan_mid.jpg' },
  banyan: { q: 'name=ashBanyan', w: 1100, h: 760, out: 'ash_banyan.jpg' },
};
const srv = await createServer({ server: { port: 5216 }, logLevel: 'error' }); await srv.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force-high-performance-gpu'] });
const tier = process.env.TIER ?? 'mid';
const errs = [];
for (const n of want) {
  const s = SHOTS[n] ?? { q: `name=${n}`, w: 1100, h: 760, out: `ash_${n.replace(/^ash/, '').replace(/^./, c => c.toLowerCase())}.jpg` };
  const p = await b.newPage({ viewport: { width: s.w, height: s.h } });
  p.on('pageerror', e => errs.push(n + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(n + ': ' + m.text()); });
  await p.goto(`http://localhost:5216/tools/ash/ash.html?${s.q}&tier=${tier}`);
  await p.waitForFunction(() => window.__ashReady || window.__ashErr, null, { timeout: 240000 });
  const e = await p.evaluate(() => window.__ashErr ?? null);
  if (e) errs.push(n + ' ' + e);
  await p.waitForTimeout(300);
  await p.screenshot({ path: `shots_out/${s.out}`, type: 'jpeg', quality: 90 });
  console.log('shot', `shots_out/${s.out}`);
  await p.close();
}
console.log(errs.length ? 'ERRORS ' + errs.slice(0, 8).join(' | ') : 'ok');
await b.close(); await srv.close(); process.exit(0);
