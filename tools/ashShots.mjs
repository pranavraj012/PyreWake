// node tools/ashShots.mjs [names|lineup|walk] : renders the Ashfields pieces (tools/ash/ash.ts) into shots_out.
// Each piece is shot twice: <name>_game.jpg (the game's sky, moon and environment) and <name>_bright.jpg (a stronger inspection light).
// lineup -> shots_out/ash_lineup.jpg (game) and ash_lineup_bright.jpg. walk -> banyan from 100 m and 40 m at eye height 1.6 m (game light only).
// Needs installed Chrome.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import fs from 'node:fs';
fs.mkdirSync('shots_out', { recursive: true });
const PIECES = ['ashPyre0', 'ashPyre1', 'ashPyre2', 'ashBanyan', 'ashArch0', 'ashArch1', 'ashGrave0', 'ashGrave1', 'ashEarth', 'ashBowl', 'ashPole', 'ashStrip', 'ashShrine', 'ashGateClosed', 'ashGateOpen'];
const args = process.argv.slice(2);
const want = args.length ? args : ['lineup', ...PIECES, 'walk'];
const short = (n) => n.replace(/^ash/, '').replace(/^./, c => c.toLowerCase());
const jobs = [];
for (const n of want) {
  if (n === 'walk') {
    jobs.push({ q: 'name=ashBanyan&light=game&cam=0,1.6,100&tgt=0,9,0&fov=46', w: 1280, h: 720, out: 'ash_banyan_walk100m.jpg' });
    jobs.push({ q: 'name=ashBanyan&light=game&cam=0,1.6,40&tgt=0,11,0&fov=46', w: 1280, h: 720, out: 'ash_banyan_walk40m.jpg' });
  } else if (n.endsWith('_top')) { // an elevated view, to see into a pit
    const p = n.slice(0, -4);
    jobs.push({ q: `name=${p}&light=game&dir=0.35,1.0,0.55&dist=6.5`, w: 1100, h: 760, out: `ash_${short(p)}_top.jpg` });
  } else if (n === 'lineup') {
    jobs.push({ q: 'lineup=1&light=game', w: 1600, h: 900, out: 'ash_lineup.jpg' });
    jobs.push({ q: 'lineup=1&light=bright', w: 1600, h: 900, out: 'ash_lineup_bright.jpg' });
  } else {
    jobs.push({ q: `name=${n}&light=game`, w: 1100, h: 760, out: `ash_${short(n)}_game.jpg` });
    jobs.push({ q: `name=${n}&light=bright`, w: 1100, h: 760, out: `ash_${short(n)}_bright.jpg` });
  }
}
const srv = await createServer({ server: { port: 5216 }, logLevel: 'error' }); await srv.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force-high-performance-gpu'] });
const tier = process.env.TIER ?? 'mid';
const errs = [];
for (const s of jobs) {
  const p = await b.newPage({ viewport: { width: s.w, height: s.h } });
  p.on('pageerror', e => errs.push(s.out + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(s.out + ': ' + m.text()); });
  await p.goto(`http://localhost:5216/tools/ash/ash.html?${s.q}&tier=${tier}`);
  await p.waitForFunction(() => window.__ashReady || window.__ashErr, null, { timeout: 240000 });
  const e = await p.evaluate(() => window.__ashErr ?? null);
  if (e) errs.push(s.out + ' ' + e);
  await p.waitForTimeout(300);
  await p.screenshot({ path: `shots_out/${s.out}`, type: 'jpeg', quality: 90 });
  console.log('shot', `shots_out/${s.out}`);
  await p.close();
}
console.log(errs.length ? 'ERRORS ' + errs.slice(0, 8).join(' | ') : 'ok');
await b.close(); await srv.close(); process.exit(0);
