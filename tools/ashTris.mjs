// node tools/ashTris.mjs : where the triangles and draws of one ashfields view come from, by ablation: hide each named group of meshes in turn and report what
// the frame loses (triangles, draws), and the main pass alone (shadows off). Env: TIER, W, H, REGION, REACH, X, Z, YAW (default the road tunnel view).
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
const TIER = process.env.TIER ?? 'high', W = +(process.env.W ?? 1280), H = +(process.env.H ?? 720);
const [rg, reach, x, z, yaw] = [process.env.REGION ?? 'ashfields', process.env.REACH ?? 'road', +(process.env.X ?? 24), +(process.env.Z ?? -90), +(process.env.YAW ?? Math.PI)];
const srv = await createServer({ server: { port: +(process.env.PORT ?? 5233) }, logLevel: 'error' }); await srv.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force-high-performance-gpu'] });
const p = await b.newPage({ viewport: { width: W, height: H } });
await p.goto(`http://localhost:${process.env.PORT ?? 5233}/?region=${rg}&quiet&tier=${TIER}&nofoes`);
await p.waitForFunction(() => document.body.classList.contains('ready') && window.__frames > 5, null, { timeout: 240000 });
await p.evaluate(([reach, x, z, yaw, rg]) => window.__go(reach, x, z, yaw, rg), [reach, x, z, yaw, rg]);
await p.waitForTimeout(1500);
const frame = async () => { await p.waitForTimeout(250); return p.evaluate(() => ({ t: window.__info.triangles, c: window.__info.calls })); };
const base = await frame();
console.log('frame', JSON.stringify(base));
const names = await p.evaluate(() => { const s = new Set(); window.__scene.traverse(o => { if ((o.isMesh || o.isPoints) && o.visible) s.add(o.name || (o.isInstancedMesh ? '?inst' : '?mesh' + Math.round((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3))); }); return [...s]; });
const rows = [];
for (const n of names) {
  await p.evaluate(n => window.__scene.traverse(o => { if ((o.isMesh || o.isPoints) && (o.name || (o.isInstancedMesh ? '?inst' : '?mesh' + Math.round((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3))) === n) o.visible = !o.visible; }), n);
  const f = await frame();
  await p.evaluate(n => window.__scene.traverse(o => { if ((o.isMesh || o.isPoints) && (o.name || (o.isInstancedMesh ? '?inst' : '?mesh' + Math.round((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3))) === n) o.visible = !o.visible; }), n);
  rows.push([n, base.t - f.t, base.c - f.c]);
}
rows.sort((a, b) => b[1] - a[1]);
for (const [n, t, c] of rows.slice(0, 28)) console.log(String(t).padStart(9), String(c).padStart(4), n);
await p.evaluate(() => window.__scene.traverse(o => { if (o.isMesh) o.castShadow = false; }));
console.log('shadows off', JSON.stringify(await frame()));
await b.close(); await srv.close(); process.exit(0);
