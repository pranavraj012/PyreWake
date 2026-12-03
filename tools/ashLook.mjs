// node tools/ashLook.mjs <outdir> [names] : fixed walking-height views of the Ashfields and the Last Pyre (the hero placed, the follow camera behind him),
// four or more per reach including toward the boundary, with draws and triangles per view, and a contact sheet per reach. For before/after art passes.
// Env: TIER (high|mid|phone, default high), W, H, FOES=1 (keep the foes; default ?nofoes), WAIT (ms after placing), Q (extra query).
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import fs from 'node:fs';
const out = process.argv[2] ?? 'shots_out/ashlook', only = process.argv[3] ? new Set(process.argv[3].split(',')) : null;
fs.mkdirSync(out, { recursive: true });
const TIER = process.env.TIER ?? 'high', W = +(process.env.W ?? 1280), H = +(process.env.H ?? 720);
const PI = Math.PI;
// [name, region, reach, x, z, yaw]: yaw is the way the hero faces (PI: -z, the way on; 0: +z, back; -PI/2: -x, west; PI/2: +x, east)
const VIEWS = [
  ['hub_start', 'hub', 'pyre', 0, 14, PI], ['hub_west', 'hub', 'pyre', 8, 2, -PI / 2], ['hub_east', 'hub', 'pyre', -8, 2, PI / 2],
  ['hub_back', 'hub', 'pyre', 3, -6, 0.3], ['hub_gate', 'hub', 'pyre', 0, -18, PI], ['hub_ammaji', 'hub', 'pyre', 5, 6, PI / 2],
  ['pyres_start', 'ashfields', 'pyres', 0, 16, PI], ['pyres_west', 'ashfields', 'pyres', 0, -20, -PI / 2], ['pyres_east', 'ashfields', 'pyres', 0, -20, PI / 2],
  ['pyres_back', 'ashfields', 'pyres', 0, -40, 0], ['pyres_north', 'ashfields', 'pyres', -10, -44, PI], ['pyres_corner', 'ashfields', 'pyres', 20, 10, PI * 0.75],
  ['road_enter', 'ashfields', 'road', 24, -66, PI], ['road_tunnel', 'ashfields', 'road', 24, -90, PI], ['road_clearing', 'ashfields', 'road', 24, -104, PI],
  ['road_clearw', 'ashfields', 'road', 24, -116, -PI / 2], ['road_cleare', 'ashfields', 'road', 22, -116, PI / 2], ['road_short', 'ashfields', 'road', -26, -120, 0],
  ['road_ledge', 'ashfields', 'road', 43, -84, -PI / 2],
  ['yard_enter', 'ashfields', 'yard', 24, -152, PI], ['yard_wide', 'ashfields', 'yard', 24, -166, PI], ['yard_west', 'ashfields', 'yard', 24, -190, -PI / 2],
  // the things to take, from 15 m and near, with a fixed lens ([[x, y, z], [look at], fov]); the hero stands aside
  ['pick_kauri15', 'ashfields', 'pyres', -8, -30, 0, [[-9.5, 1.7, -37.2], [-23.5, 0.4, -36.6], 50]], ['pick_kauri', 'ashfields', 'pyres', -8, -30, 0, [[-22.3, 1.0, -35.6], [-23.5, 0.05, -36.6], 50]],
  ['pick_bead15', 'ashfields', 'pyres', 8, -30, 0, [[9, 1.7, -41], [-6, 1.0, -40], 50]], ['pick_bead', 'ashfields', 'pyres', 8, -30, 0, [[-4.9, 1.6, -39.3], [-6, 0.95, -40], 50]],
  ['pick_iron15', 'ashfields', 'road', 24, -100, 0, [[30, 2.0, -87], [44, 2.4, -88], 50]], ['pick_iron', 'ashfields', 'road', 24, -100, 0, [[42.7, 3.0, -87.2], [44, 2.25, -88], 50]],
  // the people (people_lohar_hub sets his flag first)
  ['people_ammaji', 'hub', 'pyre', 0, 14, PI, [[7.95, 0.86, 4.3], [9, 0.72, 4.05], 32]], ['people_ammajiw', 'hub', 'pyre', 0, 14, PI, [[6.6, 1.3, 5.2], [9, 0.45, 4], 42]],
  ['people_ammajis', 'hub', 'pyre', 0, 14, PI, [[8.6, 1.1, 5.6], [9, 0.5, 4], 42]],
  ['people_loharpit', 'ashfields', 'yard', 24, -190, 0, [[4.6, 1.5, -173.4], [2, 0.1, -172], 50]], ['people_lohar', 'hub', 'pyre', 0, 14, PI, [[-12.25, 1.74, -0.55], [-13, 1.62, -1], 34]],
  ['people_loharw', 'hub', 'pyre', 0, 14, PI, [[-10.4, 1.3, 0.5], [-13, 0.95, -1], 45]],
  ['yard_east', 'ashfields', 'yard', 24, -190, PI / 2], ['yard_gate', 'ashfields', 'yard', 24, -204, PI], ['yard_pit', 'ashfields', 'yard', 8, -176, -PI * 0.6], ['yard_back', 'ashfields', 'yard', 24, -210, 0],
];
const srv = await createServer({ server: { port: +(process.env.PORT ?? 5231) }, logLevel: 'error' }); await srv.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force-high-performance-gpu'] });
const errs = [];
const p = await b.newPage({ viewport: { width: W, height: H } });
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.addInitScript(() => { try { localStorage.clear(); } catch { /* none */ } });
let region = '';
const files = [], stats = [];
for (const [name, rg, reach, x, z, yaw, shot] of VIEWS) {
  if (only && !only.has(name) && !only.has(name.split('_')[0])) continue;
  if (rg !== region) {
    await p.goto(`http://localhost:${process.env.PORT ?? 5231}/?region=${rg}&quiet&tier=${TIER}${process.env.FOES ? '' : '&nofoes'}${process.env.Q ? '&' + process.env.Q : ''}`);
    await p.waitForFunction(() => document.body.classList.contains('ready') && window.__frames > 5, null, { timeout: 240000 });
    region = rg;
  }
  await p.evaluate(([reach, x, z, yaw, rg, shot]) => { window.__shotCam = shot ?? null; window.__progress().flags['lohar.hub'] = rg === 'hub'; window.__go(reach, x, z, yaw, rg); }, [reach, x, z, yaw, rg, shot]);
  await p.waitForTimeout(+(process.env.WAIT ?? 1400));
  const s = await p.evaluate(() => ({ calls: window.__info.calls, tris: window.__info.triangles }));
  const file = `${out}/${name}.jpg`;
  await p.screenshot({ path: file, type: 'jpeg', quality: 86 });
  files.push([file, `${name}  ${(s.tris / 1000).toFixed(0)}k tris ${s.calls} draws`]); stats.push([name, s.tris, s.calls]);
  console.log(name.padEnd(14), String(s.tris).padStart(8), 'tris', String(s.calls).padStart(4), 'draws');
}
console.log('worst', JSON.stringify(stats.reduce((a, c) => (c[1] > a[1] ? c : a), ['', 0, 0])));
console.log(errs.length ? 'PAGE ERRORS ' + [...new Set(errs)].slice(0, 6).join(' | ') : 'no page errors');
const sheet = await b.newPage({ viewport: { width: 1920, height: 1080 } });
const groups = new Map();
for (const f of files) { const k = f[0].split('/').pop().split('_')[0]; groups.set(k, [...(groups.get(k) ?? []), f]); }
for (const [k, all] of groups) for (let i = 0; i < all.length; i += 9) {
  const part = all.slice(i, i + 9);
  const html = `<body style="margin:0;background:#111;display:grid;grid-template-columns:repeat(3,640px);gap:0">${part.map(([f, name]) => `<figure style="margin:0;position:relative"><img width="640" height="360" src="data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}"><figcaption style="position:absolute;left:6px;bottom:4px;color:#fff;font:13px sans-serif;text-shadow:0 0 4px #000">${name}</figcaption></figure>`).join('')}</body>`;
  await sheet.setContent(html); await sheet.waitForTimeout(200);
  const f = `${out}/sheet_${k}${i ? '_' + (i / 9 + 1) : ''}.jpg`;
  await sheet.screenshot({ path: f, type: 'jpeg', quality: 86 }); console.log('sheet', f);
}
await b.close(); await srv.close(); process.exit(0);
