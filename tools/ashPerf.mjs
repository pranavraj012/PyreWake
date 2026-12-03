// node tools/ashPerf.mjs : frame times in the Ashfields per tier at fixed spots (the hero stands still, 3 s of frames): frame p50/p95, the draw CPU p95 (ms), tris, draws.
// Phone runs at 4x CPU throttle on a phone viewport (as tools/perf.mjs does). Env: TIERS (default phone,high), SPOTS (default road_tunnel,pyres_start,yard_enter).
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
const SPOTS = { road_tunnel: ['ashfields', 'road', 24, -90, Math.PI], pyres_start: ['ashfields', 'pyres', 0, 16, Math.PI], yard_enter: ['ashfields', 'yard', 24, -152, Math.PI], road_clearing: ['ashfields', 'road', 24, -104, Math.PI] };
const srv = await createServer({ server: { port: +(process.env.PORT ?? 5235) }, logLevel: 'error' }); await srv.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force-high-performance-gpu'] });
for (const tier of (process.env.TIERS ?? 'phone,high').split(',')) {
  const phone = tier === 'phone', ctx = await b.newContext(phone ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: { width: 1600, height: 900 } });
  const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
  await p.goto(`http://localhost:${process.env.PORT ?? 5235}/?region=ashfields&quiet&nofoes&tier=${tier}${phone ? '&touch' : ''}`);
  await p.waitForFunction(() => document.body.classList.contains('ready') && window.__frames > 30, null, { timeout: 240000 });
  if (phone) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  for (const name of (process.env.SPOTS ?? 'road_tunnel,pyres_start,yard_enter').split(',')) {
    const [rg, reach, x, z, yaw] = SPOTS[name];
    await p.evaluate(([reach, x, z, yaw, rg]) => window.__go(reach, x, z, yaw, rg), [reach, x, z, yaw, rg]);
    await p.waitForTimeout(2500);
    const r = await p.evaluate(() => new Promise(res => { const d = [], c = []; let l = performance.now(), s = l; const f = n => { d.push(n - l); c.push(window.__cpu); l = n; if (n - s < 3000) requestAnimationFrame(f); else { d.sort((a, b) => a - b); c.sort((a, b) => a - b); res({ p50: d[d.length >> 1], p95: d[Math.floor(d.length * 0.95)], cpu50: c[c.length >> 1], cpu95: c[Math.floor(c.length * 0.95)], calls: window.__info.calls, tris: window.__info.triangles }); } }; requestAnimationFrame(f); }));
    console.log(tier.padEnd(5), name.padEnd(14), `frame p50 ${r.p50.toFixed(1)} p95 ${r.p95.toFixed(1)} ms  draw cpu p50 ${r.cpu50.toFixed(1)} p95 ${r.cpu95.toFixed(1)} ms  ${(r.tris / 1000) | 0}k tris ${r.calls} draws`);
  }
  await ctx.close();
}
await b.close(); await srv.close(); process.exit(0);
