// node tools/gdFilm.mjs [clips] [bury] [ride] [states] [graves] : films the Gravedigger on the test stage (?foes=ashfields, and &duel for the moments).
//   clips  : every clip as a contact sheet from the gameplay camera at about 6 m (shots_out/gd_clip_<name>.jpg) and the attacks at 10 m (gd_far_<name>.jpg)
//   bury   : "Buried to the Waist" from a real fight, a frame every 0.2 s of the stage clock (shots_out/gd_bury.jpg)
//   ride   : a missed Grave Cut, the offer, the press, "Into His Own Grave", every 0.2 s (shots_out/gd_ride.jpg)
//   states : his first Bury taken from every hero state (attack, dodge, jump, guard, flask, spell, stagger) and cut short (interrupt, death); logs each
//   graves : holes in the floor opening and filling (shots_out/gd_graves.jpg)
// No argument: all of them. TIER=high (default) | phone. Needs installed Chrome.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import sharp from 'sharp';
import fs from 'node:fs';
fs.mkdirSync('shots_out', { recursive: true });
const args = process.argv.slice(2), all = !args.length, want = k => all || args.includes(k), tier = process.env.TIER ?? 'high';
const srv = await createServer({ server: { port: 5219 }, logLevel: 'error' }); await srv.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force-high-performance-gpu'] });
const errs = [], out = [];
const open = async (q, w = 960, h = 540) => {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(`http://localhost:5219/?foes=ashfields&tier=${tier}&quiet${q}`);
  await p.waitForFunction(() => document.body.classList.contains('ready') && window.__frames > 5, null, { timeout: 240000 });
  await p.waitForTimeout(1300);
  return p;
};
const TW = 384, TH = 216;
const tile = async (p, label) => sharp(await p.screenshot({ type: 'jpeg', quality: 88 })).resize(TW, TH).composite([{ input: Buffer.from(`<svg width="${TW}" height="24"><rect width="${TW}" height="24" fill="black" opacity="0.45"/><text x="6" y="17" font-size="14" font-family="sans-serif" fill="white">${label}</text></svg>`), top: 0, left: 0 }]).toBuffer();
const sheet = async (tiles, file, cols = 5) => {
  const rows = Math.ceil(tiles.length / cols);
  await sharp({ create: { width: TW * cols, height: TH * rows, channels: 3, background: '#000' } }).composite(tiles.map((t, i) => ({ input: t, left: (i % cols) * TW, top: Math.floor(i / cols) * TH }))).jpeg({ quality: 85 }).toFile(file);
  out.push(file);
};

if (want('clips')) {
  const p = await open('');
  await p.evaluate(() => { window.__foes.only('gravedigger'); window.__foes.hero(true); });
  const clips = await p.evaluate(() => window.__foes.clips('gravedigger'));
  const ATK = ['sweep', 'cut', 'stuck', 'shovel', 'heave'];
  // the gameplay camera: behind and above the hero (at z 3.4), the man 4.6 m beyond him; about 6 m from him, and the attacks again from about 10 m
  for (const [cam, tag, list] of [[[1.4, 2.7, 4.6], 'clip', clips], [[2.2, 3.6, 8.4], 'far', ATK]]) {
    await p.evaluate(c => { window.__shotCam = [c, [0, 1.35, -1.2], 46]; }, cam);
    for (const clip of list) {
      const dur = await p.evaluate(c => window.__foes.dur('gravedigger', c), clip), step = Math.max(0.1, dur / 14), tiles = []; let worst = 0;
      for (let t = 0; t <= dur + 1e-6 && tiles.length < 15; t += step) {
        await p.evaluate(([c, tt]) => window.__foes.pose('gravedigger', c, tt), [clip, t]);
        await p.waitForTimeout(80);
        worst = Math.max(worst, await p.evaluate(() => window.__foes.miss()));
        tiles.push(await tile(p, `${clip} ${t.toFixed(2)}s`));
      }
      await sheet(tiles, `shots_out/gd_${tag}_${clip}.jpg`);
      if (worst > 0.03) console.log(`  ${clip}: a hand misses the haft by ${worst.toFixed(3)} m`);
    }
  }
  await p.close();
}

/** A fresh duel, paused, the hero held up (the film is of the moments). */
const duel = async () => {
  const p = await open('&duel', 1280, 720);
  await p.evaluate(() => { const D = window.__foes.duel; D.pause(true); D.hold(true); });
  return p;
};
const ready = (p, z = 2.7, x = 0) => p.evaluate(([zz, xx]) => { const D = window.__foes.duel; D.reset(); D.m.x = xx; D.m.z = zz; D.m.yaw = Math.PI; D.d.cooldown = 0; D.follow.snap(D.m, D.d); D.advance(30); }, [z, x]);
/** Films a staged moment every `dt` s of the stage clock, and on after it ends while the camera eases back. */
const film = async (p, kind, label, dt = 0.2, len = 5) => {
  const tiles = [];
  for (let k = 0; k * dt <= len + 1e-6; k++) {
    const s = await p.evaluate(([kk, at]) => { const D = window.__foes.duel; D.until(() => D.d.staging !== kk || D.d.stage >= at - 1e-6, 600); return { st: D.d.staging, s: D.d.stage, mode: D.d.mode }; }, [kind, k * dt]);
    await p.waitForTimeout(60);
    tiles.push(await tile(p, `${label} ${s.st ? s.s.toFixed(2) : 'after ' + s.mode}`));
    if (!s.st) break;
  }
  for (let i = 0; i < 3; i++) { await p.evaluate(() => window.__foes.duel.advance(12)); await p.waitForTimeout(60); tiles.push(await tile(p, `${label} +${((i + 1) * 0.2).toFixed(1)}s after`)); }
  return tiles;
};

if (want('bury')) {
  const p = await duel(); await ready(p);
  const tiles = [];
  await p.evaluate(() => { const D = window.__foes.duel; D.d.next = 'heave'; D.until(() => D.d.mode === 'heave'); });
  for (const at of [0.3, 0.6, 0.9]) { await p.evaluate(a => { const D = window.__foes.duel; D.until(() => D.d.mt >= a || D.d.staging === 'bury'); }, at); await p.waitForTimeout(60); tiles.push(await tile(p, `heave ${at}`)); }
  await p.evaluate(() => { const D = window.__foes.duel; D.until(() => D.d.staging === 'bury'); });
  // mash through the pit, as a player would
  await p.evaluate(() => { const D = window.__foes.duel, f = D.until; D.until = (fn, n) => f(() => { if (D.d.staging === 'bury' && D.d.stage > 1.2 && D.d.stage < 3.3 && Math.round(D.d.stage * 60) % 9 === 0) D.tap('attack'); return fn(); }, n); });
  tiles.push(...await film(p, 'bury', 'bury'));
  console.log('  bury: mashes', await p.evaluate(() => window.__foes.duel.d.mashes), 'hp', await p.evaluate(() => window.__foes.duel.enc.hp));
  await sheet(tiles, 'shots_out/gd_bury.jpg', 6);
  await p.close();
}

if (want('ride')) {
  const p = await duel(); await ready(p);
  const tiles = [];
  await p.evaluate(() => { const D = window.__foes.duel; D.d.next = 'cut'; D.until(() => D.d.mode === 'cut'); });
  for (const at of [0.4, 0.75]) { await p.evaluate(a => { const D = window.__foes.duel; D.until(() => D.d.mt >= a); }, at); await p.waitForTimeout(60); tiles.push(await tile(p, `cut ${at}`)); }
  // the hero side-steps the slam: it misses, the blade sticks
  await p.evaluate(() => { const D = window.__foes.duel; D.m.x = 2.3; D.m.z = 2.2; D.until(() => D.d.mode === 'stuck'); });
  for (let i = 0; i < 4; i++) { await p.evaluate(() => window.__foes.duel.advance(16)); await p.waitForTimeout(60); tiles.push(await tile(p, `offer ${i}`)); }
  await p.evaluate(() => { const D = window.__foes.duel; D.until(() => D.stage.qte.on || D.d.mode !== 'stuck'); D.tap('attack'); D.advance(1); });
  const ok = await p.evaluate(() => window.__foes.duel.d.staging);
  console.log('  ride: staged', ok);
  if (ok === 'ride') tiles.push(...await film(p, 'ride', 'ride', 0.2, 3.2));
  await sheet(tiles, 'shots_out/gd_ride.jpg', 6);
  await p.close();
}

if (want('graves')) {
  const p = await duel(); await ready(p, 6);
  await p.evaluate(() => { const D = window.__foes.duel; D.d.passive = true; for (const [x, z] of [[-2.5, 1.5], [0, 2.4], [2.6, 1.2]]) D.d.dig(x, z); });
  const tiles = [];
  for (const [age, n] of [[0, 0], [0.3, 18], [5, 280], [12, 420], [18, 360]]) {
    await p.evaluate(nn => window.__foes.duel.advance(nn), n);
    await p.evaluate(() => { window.__shotCam = [[3.5, 3.2, 7.5], [0, 0.2, 1.6], 46]; }); await p.waitForTimeout(120);
    tiles.push(await tile(p, `graves ${age}s`));
  }
  await sheet(tiles, 'shots_out/gd_graves.jpg', 5);
  await p.close();
}

if (want('states')) {
  const p = await duel();
  const press = {
    attack: D => D.tap('attack'), dodge: D => D.tap('dodge'), jump: D => D.tap('jump'), guard: D => D.tap('guard'), flask: D => D.tap('heal'), spell: D => D.tap('skill1'),
    stagger: D => D.m.hurt(0, false), heavy: D => D.tap('heavy'),
  };
  for (const st of [...Object.keys(press), 'interrupt', 'killed']) {
    await ready(p);
    const r = await p.evaluate(([s, src]) => {
      const D = window.__foes.duel; D.d.next = 'heave'; D.d.buries = 0;
      D.until(() => D.d.mode === 'heave' && D.d.mt >= 0.8);
      if (src) (0, eval)(`(${src})`)(D);
      const n0 = D.until(() => D.d.staging === 'bury', 240), took = D.d.staging === 'bury';
      if (s === 'interrupt') D.until(() => D.d.stage >= 2.0, 400), D.d.interrupt();
      if (s === 'killed') { D.hold(false); D.enc.hp = 5; }
      D.until(() => !D.d.staging, 600); D.advance(70);
      const st = D.stage, left = { staged: st.staged, moment: st.moment.active, letter: document.body.classList.contains('letter'), hidden: !D.pv.group.visible, clip: D.m.state === 'clip' ? D.m.clip.name : D.m.state, off: D.pv.offset.length().toFixed(2), qte: st.qte.on, dead: D.m.dead };
      D.hold(true);
      return { took, steps: n0, ...left };
    }, [st, press[st]?.toString() ?? null]);
    const clean = !r.staged && !r.moment && !r.letter && !r.hidden && r.off === '0.00' && !r.qte && !/^gd/.test(r.clip);
    console.log(`  ${st.padEnd(10)} grabbed ${r.took}  ended clean ${clean}  ${JSON.stringify(r)}`);
  }
  await p.close();
}

console.log(errs.length ? 'ERRORS ' + [...new Set(errs)].slice(0, 8).join(' | ') : 'ok');
console.log(out.join('\n'));
await b.close(); await srv.close(); process.exit(0);
