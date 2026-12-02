// node tools/banyanShots.mjs [before] [only=prefix] : the Great Banyan and the banyan arches (tools/ash/ash.ts) in dusk light and inspection light,
// the banyan from 100 m and 40 m at eye height and from among its roots, three arches in a row seen from the road. Writes shots_out/bn_<shot>.jpg
// (with `before`: shots_out/bn_before_<shot>.jpg from public/baked/_before_<name>.bin) and, when both sets exist, the contact sheet shots_out/banyan_cmp.jpg.
// Needs installed Chrome.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import sharp from 'sharp';
import fs from 'node:fs';
fs.mkdirSync('shots_out', { recursive: true });
const args = process.argv.slice(2), before = args.includes('before'), only = args.find(a => a.startsWith('only='))?.slice(5) ?? '';
const sheetOnly = args.includes('sheet');
const SHOTS = [
  ['banyan_dusk', 'name=ashBanyan&light=dusk&dir=0.55,0.16,1&k=1.05'],
  ['banyan_bright', 'name=ashBanyan&light=bright&dir=0.6,0.45,1&k=1.0'],
  ['banyan_100m', 'name=ashBanyan&light=dusk&cam=0,1.6,100&tgt=0,8,0&ground=700'],
  ['banyan_40m', 'name=ashBanyan&light=dusk&cam=0,1.6,40&tgt=0,9,0&fov=55&ground=700'],
  ['banyan_under', 'name=ashBanyan&light=dusk&cam=13,1.6,10&tgt=-2,6.5,-4&fov=70&ground=700'],
  ['banyan_close', 'name=ashBanyan&light=bright&cam=7,2.2,7.5&tgt=0,4.5,0&fov=60&ground=700'],
  ['arch0_dusk', 'name=ashArch0&light=dusk&dir=0.25,0.25,1&k=1.1'],
  ['arch0_bright', 'name=ashArch0&light=bright&dir=0.7,0.35,1'],
  ['arch1_dusk', 'name=ashArch1&light=dusk&dir=0.25,0.25,1&k=1.1'],
  ['arch1_bright', 'name=ashArch1&light=bright&dir=-0.7,0.35,1'],
  ['arch_row', 'name=ashArch0&row=ashArch0,ashArch1,ashArch0&step=3.6&light=dusk&cam=0.4,1.6,7.5&tgt=0,3.4,-6&fov=62'],
  ['arch_row_bright', 'name=ashArch0&row=ashArch0,ashArch1,ashArch0&step=3.6&light=bright&cam=-0.6,1.6,2.5&tgt=0.4,4.2,-6&fov=70'],
];
const W = 960, H = 600;
const out = (n, b) => `shots_out/bn_${b ? 'before_' : ''}${n}.jpg`;
if (!sheetOnly) {
  const srv = await createServer({ server: { port: 5217 }, logLevel: 'error' }); await srv.listen();
  const br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force-high-performance-gpu'] });
  const errs = [];
  for (const [n, qs] of SHOTS) {
    if (!n.startsWith(only)) continue;
    const p = await br.newPage({ viewport: { width: W, height: H } });
    p.on('pageerror', e => errs.push(n + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(n + ': ' + m.text()); });
    await p.goto(`http://localhost:5217/tools/ash/ash.html?${qs}${before ? '&before=1' : ''}&tier=${process.env.TIER ?? 'high'}`);
    await p.waitForFunction(() => window.__ashReady || window.__ashErr, null, { timeout: 240000 });
    const e = await p.evaluate(() => window.__ashErr ?? null); if (e) errs.push(n + ' ' + e);
    await p.waitForTimeout(300);
    await p.screenshot({ path: out(n, before), type: 'jpeg', quality: 90 });
    console.log('shot', out(n, before));
    await p.close();
  }
  console.log(errs.length ? 'ERRORS ' + errs.slice(0, 8).join(' | ') : 'ok');
  await br.close(); await srv.close();
}
// contact sheet: one row per shot, before on the left, after on the right, labelled
const rows = SHOTS.filter(([n]) => fs.existsSync(out(n, true)) && fs.existsSync(out(n, false)));
if (rows.length) {
  const w = 640, h = 400, pad = 26, lab = (t) => Buffer.from(`<svg width="${w}" height="${pad}"><rect width="100%" height="100%" fill="#111"/><text x="8" y="18" font-family="sans-serif" font-size="15" fill="#ddd">${t}</text></svg>`);
  const comp = [];
  for (let i = 0; i < rows.length; i++) for (const b of [true, false]) {
    const x = b ? 0 : w, y = i * (h + pad);
    comp.push({ input: lab(`${rows[i][0]}  ${b ? 'BEFORE (Haiku)' : 'AFTER'}`), left: x, top: y });
    comp.push({ input: await sharp(out(rows[i][0], b)).resize(w, h).toBuffer(), left: x, top: y + pad });
  }
  await sharp({ create: { width: w * 2, height: rows.length * (h + pad), channels: 3, background: '#111' } }).composite(comp).jpeg({ quality: 86 }).toFile('shots_out/banyan_cmp.jpg');
  console.log('sheet shots_out/banyan_cmp.jpg', rows.length, 'rows');
}
process.exit(0);
