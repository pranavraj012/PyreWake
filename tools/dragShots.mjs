// node tools/dragShots.mjs <outSheet.jpg> [moment|fight] : films the Ferryman's drag on the boss's stage clock into a contact sheet.
// moment: seize() on a passive boss (the ?moment=drag set-up). fight: round 1, the boss throws dragDeep itself at a live hero (no seize call).
// A third arg picks a hero state to be in when the throw lands (idle|roll|jump|attack|guard) for the fight mode.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import fs from 'node:fs';
import sharp from 'sharp';
import path from 'node:path';

const [outArg = 'shots_out/drag.jpg', mode = 'moment', heroState = 'idle'] = process.argv.slice(2);
fs.mkdirSync(path.dirname(outArg), { recursive: true });
const PORT = 5243;
const srv = await createServer({ server: { port: PORT }, logLevel: 'error' }); await srv.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force-high-performance-gpu', '--autoplay-policy=no-user-gesture-required'] });
const errs = [];
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 300)));
await p.clock.install();
await p.goto(`http://localhost:${PORT}/?boss=2&tier=high&nointro`);
const run = ms => p.clock.runFor(ms);
for (let i = 0; i < 400 && !(await p.evaluate(() => document.body.classList.contains('ready') && (window.__frames ?? 0) > 5)); i++) await run(50);
await run(3000);
{ const now = await p.evaluate(() => Date.now()); await p.clock.pauseAt(now + 50); }
const state = () => p.evaluate(() => ({ stage: __king.stage, held: __king.held, bmode: __king.mode, hp: __f.hp, m: [+__m.x.toFixed(2), +__m.y.toFixed(2), +__m.z.toFixed(2)], clip: __m.clip?.name ?? null, off: [+__pv.offset.x.toFixed(2), +__pv.offset.y.toFixed(2), +__pv.offset.z.toFixed(2)], letter: document.body.classList.contains('letter'), cam: __camPos().map(v => +v.toFixed(2)) }));
if (mode === 'fight') {
  await p.evaluate(() => { __f.hp = 100; __king.x = 0; __king.z = -4; __king.yaw = 0; __king.set('idle'); __m.revive(0, -4 + 3.4, Math.PI); __f.invuln = 0; __king.set('dragDeep'); });
  // the hero does something while the windup runs
  const key = { roll: 'Space', jump: 'KeyC', attack: 'KeyJ', guard: 'KeyK' }[heroState];
  if (key) { await run(300); await p.keyboard.down(key); await run(60); await p.keyboard.up(key); }
  for (let g = 0; g < 600; g++) { if ((await state()).held) break; await run(16); }
} else {
  await p.evaluate(() => { __f.passive = true; __f.hp = 100; __king.x = 0; __king.z = -4; __king.yaw = 0; __king.set('idle'); __m.revive(0, -2.4, Math.PI); __king.seize('drag', __f); });
  await run(16);
}
const T = []; for (let t = 0; t <= 5.4; t += 0.2) T.push(+t.toFixed(2));
const W = 320, H = 180, cols = 6, comp = [];
let st = await state(); console.log('start', JSON.stringify(st));
for (let i = 0; i < T.length; i++) {
  for (let g = 0; g < 2000; g++) { st = await state(); if (st.stage >= T[i] || !st.held) break; await run(8); }
  const buf = await p.screenshot({ type: 'jpeg', quality: 88 });
  console.log(T[i], JSON.stringify(st));
  if (process.env.FULL?.split(',').includes(String(T[i]))) fs.writeFileSync(outArg.replace(/\.jpg$/, `_full_${T[i]}.jpg`), buf);
  comp.push({ input: await sharp(buf).resize(W, H).toBuffer(), left: (i % cols) * W, top: Math.floor(i / cols) * H });
  comp.push({ input: Buffer.from(`<svg width="${W}" height="22"><text x="4" y="16" font-size="15" fill="#ff0">${i + 1} t=${st.stage.toFixed(2)} ${st.held ?? 'END'}</text></svg>`), left: (i % cols) * W, top: Math.floor(i / cols) * H });
  if (!st.held) break;
}
for (let g = 0; g < 600; g++) { if (!(await state()).held) break; await run(16); }
await run(1500);
st = await state(); console.log('after', JSON.stringify(st));
const n = comp.length / 2;
await sharp({ create: { width: W * cols, height: H * Math.ceil(n / cols), channels: 3, background: '#000' } }).composite(comp).jpeg({ quality: 85 }).toFile(outArg);
console.log('errors', errs.slice(0, 5));
await browser.close(); await srv.close();
