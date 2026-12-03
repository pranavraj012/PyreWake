// node tools/ashDbg.mjs : the big non-instanced meshes of the road tunnel view (name, tris, parent, skinned, shadow).
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
const srv = await createServer({ server: { port: 5234 }, logLevel: 'error' }); await srv.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto('http://localhost:5234/?region=ashfields&quiet&tier=high&nofoes');
await p.waitForFunction(() => document.body.classList.contains('ready') && window.__frames > 5, null, { timeout: 240000 });
await p.evaluate(() => window.__go('road', 24, -90, Math.PI, 'ashfields'));
await p.waitForTimeout(1500);
console.log(JSON.stringify(await p.evaluate(() => { const o = []; window.__scene.traverse(m => { if (!m.isMesh) return; const g = m.geometry; const t = Math.round((g.index ? g.index.count : g.attributes.position.count) / 3); if (t > 3000 && !m.isInstancedMesh) o.push([t, m.name, m.type, m.parent?.type, m.isSkinnedMesh ? 'skinned' : '', m.visible, m.castShadow, m.getWorldPosition(m.position.clone()).toArray().map(v => Math.round(v)), m.material.type]); }); return o; })));
await b.close(); await srv.close(); process.exit(0);
