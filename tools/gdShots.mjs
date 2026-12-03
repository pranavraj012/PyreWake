// node tools/gdShots.mjs [names...] : renders the Gravedigger (tools/gd/gd.ts) into shots_out/gd_<name>.jpg and the contact sheet shots_out/gd_sheet.jpg.
// Poses set on the rig (bind, stand, raise, drive); front, 3/4, side and back; close-ups of the head, hands, lantern and spade; a 15 m dusk silhouette beside the hero.
// Needs installed Chrome. TIER=high by default.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import sharp from 'sharp';
import fs from 'node:fs';
fs.mkdirSync('shots_out', { recursive: true });
const SHOTS = [
  ['front', 'pose=bind&dir=0,0.12,1&dist=6.8'],
  ['34', 'pose=bind&dir=0.75,0.15,0.66&dist=6.8'],
  ['side', 'pose=bind&dir=1,0.1,0&dist=6.8'],
  ['back', 'pose=bind&dir=-0.3,0.18,-1&dist=6.8'],
  ['stand', 'pose=stand&dir=0.6,0.12,0.8&dist=7.4'],
  ['raise', 'pose=raise&dir=0.7,0.08,0.7&dist=8.4&tgt=0,1.9,0.1'],
  ['drive', 'pose=drive&dir=0.85,0.12,0.55&dist=7.6&tgt=0,1.2,0.6'],
  ['drive_front', 'pose=drive&dir=-0.2,0.1,1&dist=7.4&tgt=0,1.2,0.6'],
  ['head', 'pose=bind&dir=0.45,0.1,1&dist=1.25&tgt=0,2.48,0.5'],
  ['head_side', 'pose=bind&dir=1,0.05,0.15&dist=1.4&tgt=0,2.42,0.42'],
  ['hands', 'pose=stand&dir=0.3,0.35,1&dist=1.5&tgt=-0.05,1.6,0.6'],
  ['hand_rest', 'pose=bind&dir=0.6,0,1&dist=1.1&tgt=0.66,1.2,0.35'],
  ['lantern', 'pose=bind&dir=0.6,0.1,1&dist=1.3&tgt=0.25,1.35,0.3'],
  ['belt', 'pose=bind&dir=-0.5,0.1,1&dist=1.7&tgt=-0.2,1.45,0.3'],
  ['spade', 'pose=bind&dir=0.7,0.2,1&dist=1.5&tgt=-1.0,0.2,0.35'],
  ['feet', 'pose=bind&dir=0.4,0.3,1&dist=1.5&tgt=0,0.25,0.1'],
  ['sil15', 'pose=stand&hero=-2.2,0.6&cam=-6,1.6,14.2&tgt=-1.1,1.4,0.3&fov=40'],
  ['sil15_raise', 'pose=raise&hero=-2.2,0.6&cam=-6,1.6,14.2&tgt=-1.1,1.6,0.3&fov=40'],
];
// an argument name=query adds a one-off shot (e.g. "t1=pose=bind&eul=chest:20&dir=1,0.1,0")
const args = process.argv.slice(2), extra = args.filter(a => a.includes('=')).map(a => [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)]);
const jobs = args.length ? [...SHOTS.filter(s => args.includes(s[0])), ...extra] : SHOTS;
const srv = await createServer({ server: { port: 5217 }, logLevel: 'error' }); await srv.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force-high-performance-gpu'] });
const tier = process.env.TIER ?? 'high', errs = [], files = [];
for (const [name, qs] of jobs) {
  const p = await b.newPage({ viewport: { width: 900, height: 1000 } });
  p.on('pageerror', e => errs.push(name + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(name + ': ' + m.text()); });
  await p.goto(`http://localhost:5217/tools/gd/gd.html?${qs}&tier=${tier}${process.env.GDQ ?? ''}`);
  await p.waitForFunction(() => window.__gdReady, null, { timeout: 240000 });
  await p.waitForTimeout(250);
  const f = `shots_out/gd_${name}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 90 }); files.push([name, f]); console.log('shot', f);
  await p.close();
}
if (!args.length || args.includes('--sheet')) {
  const W = 360, H = 400, cols = 6, rows = Math.ceil(files.length / cols);
  const tiles = await Promise.all(files.map(async ([n, f]) => sharp(f).resize(W, H).composite([{ input: Buffer.from(`<svg width="${W}" height="28"><rect width="${W}" height="28" fill="black" opacity="0.5"/><text x="8" y="20" font-size="17" fill="white" font-family="sans-serif">${n}</text></svg>`), top: 0, left: 0 }]).toBuffer()));
  await sharp({ create: { width: W * cols, height: H * rows, channels: 3, background: '#000' } }).composite(tiles.map((t, i) => ({ input: t, left: (i % cols) * W, top: Math.floor(i / cols) * H }))).jpeg({ quality: 88 }).toFile('shots_out/gd_sheet.jpg');
  console.log('sheet shots_out/gd_sheet.jpg');
}
console.log(errs.length ? 'ERRORS ' + errs.slice(0, 10).join(' | ') : 'ok');
await b.close(); await srv.close(); process.exit(0);
