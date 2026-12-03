// node tools/ashTris.mjs : where the triangles of one ashfields view come from (by mesh kind; instanced counted by instances).
// Env: TIER, W, H, REGION, REACH, X, Z, YAW (default the road tunnel view).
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
const r = await p.evaluate(() => {
  const sc = window.__scene;
  const out = new Map();
  sc.updateMatrixWorld(true);
  sc.traverse(o => {
    if (!o.isMesh && !o.isPoints) return;
    const g = o.geometry; if (!g) return;
    const per = g.index ? g.index.count / 3 : (g.attributes.position?.count ?? 0) / 3;
    const n = o.isInstancedMesh ? o.count : (g.isInstancedBufferGeometry ? g.instanceCount : 1);
    const key = (o.isInstancedMesh ? 'inst ' : 'mesh ') + (o.name || `${Math.round(per)}tri`) + (o.castShadow ? ' [shadow]' : '') + (o.visible ? '' : ' hidden');
    const e = out.get(key) ?? { tris: 0, objs: 0 }; e.tris += per * n; e.objs++; out.set(key, e);
  });
  return [...out].map(([k, v]) => [k, Math.round(v.tris), v.objs]).sort((a, b) => b[1] - a[1]).slice(0, 40);
});
for (const [k, t, o] of r) console.log(String(t).padStart(9), String(o).padStart(4), k);
const s = await p.evaluate(() => ({ calls: window.__info.calls, tris: window.__info.triangles }));
console.log('frame', JSON.stringify(s));
await b.close(); await srv.close(); process.exit(0);
