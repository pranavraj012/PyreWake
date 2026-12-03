// node tools/pall.mjs <scenario> [--url=http://host:port] [--phone] : drives the Sister/Pall fight (?boss=3) with REAL keyboard/mouse input and logs state ~every 0.25 s
// (mode, phase, hero hp, boss hp, moment, letterbox, prompt); a screenshot at every change. Scenarios: full, climb, timeout, grabs, die, win, phone.
// Writes shots_out/pall/<scenario>/*.jpg and prints PASS/FAIL lines. Without --url it starts its own vite dev server on :5261.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import fs from 'node:fs';

const args = process.argv.slice(2), scen = args.find(a => !a.startsWith('--')) ?? 'full', phone = args.includes('--phone');
const urlArg = args.find(a => a.startsWith('--url='))?.slice(6);
const out = `shots_out/pall/${scen}${phone ? '_phone' : ''}`; fs.mkdirSync(out, { recursive: true });
let srv = null, base = urlArg;
if (!base) { srv = await createServer({ server: { port: 5261 }, logLevel: 'error' }); await srv.listen(); base = 'http://localhost:5261'; }
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force-high-performance-gpu'] });
const ctx = await b.newContext(phone ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1.5, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } });
const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const results = []; const check = (name, ok, info = '') => { results.push([name, ok]); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${info}`); };
const sleep = ms => p.waitForTimeout(ms);
const S = () => p.evaluate(() => ({ mode: __king.mode, form: __king.form, mt: +__king.mt.toFixed(2), phase: __f.phase, round: __f.round, hp: Math.round(__f.hp), bhp: Math.round(__f.bossHp), mom: !!__moment.spec, letter: document.body.classList.contains('letter'), qte: __qte.on, open: +__king.open.toFixed(2), grabs: __king.grabs, clip: __m.clip?.name, menu: document.body.classList.contains('menu'), intro: __intro.active, turn: __turn.active, end: __ending.active, hx: +__m.x.toFixed(1), hz: +__m.z.toFixed(1), bx: +__king.x.toFixed(1), bz: +__king.z.toFixed(1), tumble: +__pv.tumble.toFixed(2), off: __pv.offset.y.toFixed(2), vis2: !!__v2.group.visible, vis1: !!__v1.group.visible }));
let shotN = 0, lastKey = '', trace = [];
const shot = async tag => { const f = `${out}/${String(shotN++).padStart(3, '0')}_${tag}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 80 }); return f; };
/** Waits up to `secs` (real), logging and shooting on each change; stops when pred(state) is true. Returns the last state, or null on timeout. */
async function watch(secs, pred = () => false, label = '') {
  const t0 = Date.now(); let s;
  while (Date.now() - t0 < secs * 1000) {
    s = await S(); const key = [s.mode, s.phase, s.mom, s.letter, s.qte, s.round, s.menu, s.intro, s.turn, s.end].join('|');
    trace.push(s);
    if (key !== lastKey) { lastKey = key; console.log(`  [${((Date.now() - t0) / 1000).toFixed(1)}s] ${label} ${JSON.stringify(s)}`); await shot(`${s.round}_${s.phase}_${s.mode}${s.mom ? '_M' : ''}${s.letter ? '_L' : ''}${s.qte ? '_Q' : ''}`); }
    if (pred(s)) return s; await sleep(250);
  }
  return null;
}
const tapAttack = async () => { const bb = await (await p.$('.tb-attack')).boundingBox(); await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); };
const mash = async (n = 1, key = 'j') => { for (let i = 0; i < n; i++) { if (phone && key === 'j') await tapAttack(); else await p.keyboard.press(key); await sleep(110); } };
const near = () => p.evaluate(() => { const k = __king, a = Math.atan2(__m.x - k.x, __m.z - k.z); const d = k.form === 2 ? 3.2 : 2.0; __m.x = k.x + Math.sin(a) * d; __m.z = k.z + Math.cos(a) * d; k.yaw = a; });
const heal = () => p.evaluate(() => { __f.hp = 9999; __f.heals = 9; });
const clean = (s, why) => { const ok = !s.mom && !s.letter && s.mode !== 'grip' && Math.abs(+s.off) < 0.01 && Math.abs(s.tumble) < 0.01; check(why, ok, JSON.stringify(s)); return ok; };
async function load(q) {
  await p.goto(`${base}/?boss=3${q}${phone ? '&tier=phone&touch' : '&tier=high'}`); await p.waitForFunction(() => document.body.classList.contains('ready') && window.__f && window.__frames > 5, null, { timeout: 120000 }); await sleep(600);
}
async function play() { await shot('menu'); if (phone) await p.tap('[data-b=play]'); else await p.click('[data-b=play]'); await sleep(500); }
async function toRound2() { // real input: skip the intro, win round 1 (boss hp lowered), skip the turn
  await watch(4, s => s.intro, 'wait intro'); await sleep(1200); await p.keyboard.press('Space'); await sleep(400);
  await watch(8, s => !s.intro && !s.menu, 'intro over'); await heal();
  await p.evaluate(() => { __f.bossHp = 30; }); await near();
  for (let i = 0; i < 40; i++) { const s = await S(); if (s.phase !== 'r1') break; await near(); await mash(2); }
  await watch(30, s => s.turn, 'to turn'); await sleep(1500); await p.keyboard.press('Space');
  const s = await watch(40, s => s.round === 2 && s.phase === 'r2' && !s.turn, 'turn to r2'); check('round 2 reached', !!s, JSON.stringify(s)); await heal();
  await watch(3, () => false, 'settle');
}
/** Force a Gathering that catches the hero; wait for the end and check the hero is free. */
async function gatherOnce(tag, prep) {
  await p.evaluate(() => { __f.invuln = 0; __king.set('idle'); }); await heal(); await near(); await sleep(150); await near();
  await p.evaluate(() => { __king.set('gather'); }); if (prep) await prep();
  const g = await watch(8, s => s.mode === 'grip', tag + ' wait grip'); check(`${tag}: grip started`, !!g, JSON.stringify(g));
  // mash attack during the grab (real input should be ignored by the scripted hero)
  const t0 = Date.now(); while (Date.now() - t0 < 6000) { await mash(1); await p.keyboard.press('Space'); const s = await S(); trace.push(s); if (s.mode !== 'grip' && !s.mom && Date.now() - t0 > 1500) break; }
  await watch(5, s => s.mode !== 'grip' && !s.mom && !s.letter, tag + ' after');
  await sleep(1200); const s = await S(); clean(s, `${tag}: letterbox/moment cleared`);
  // controllable: a walk key moves the hero; camera follow
  const x0 = s.hx, z0 = s.hz; await p.keyboard.down('d'); await sleep(700); await p.keyboard.up('d'); const s2 = await S();
  check(`${tag}: hero controllable`, Math.hypot(s2.hx - x0, s2.hz - z0) > 0.5, `${x0},${z0} -> ${s2.hx},${s2.hz}`);
  await shot(tag + '_after');
}
const tapAttack_or_key = () => phone ? tapAttack() : p.keyboard.press('j');
async function climbFlow(press) {
  await heal(); await p.evaluate(() => { __king.set('idle'); __f.invuln = 0; }); await near();
  // cut two laid arms: lay arms in front of the hero and swing
  await p.evaluate(() => { __king.set('wardStands'); });
  await sleep(1700); // arms laid at 1.3
  let cuts = 0;
  for (let i = 0; i < 24; i++) { const s = await S(); if (s.mode === 'sag') break; await p.evaluate(() => { const k = __king; const l = k.laid[0]; if (l) { __m.x = l.x + Math.sin(l.yaw) * 3; __m.z = l.z + Math.cos(l.yaw) * 3; } else if (k.mode === 'idle' || k.mode === 'stalk') k.set('wardStands'); __f.invuln = 5; }); await mash(2); cuts++; }
  const sag = await watch(4, s => s.mode === 'sag' || s.mode === 'pierced', 'wait sag'); check('sag reached (two arms cut)', !!sag && sag.mode === 'sag', JSON.stringify(sag));
  if (!sag) return;
  const offer = await watch(3, s => s.qte, 'wait offer'); check('climb offer shown (low cam + prompt)', !!offer && offer.mom, JSON.stringify(offer));
  await sleep(300); await shot('offer');
  if (press) {
    await tapAttack_or_key();
    if (phone) { const st = await p.evaluate(() => { const g = sel => { const e = document.querySelector(sel), c = getComputedStyle(e); return c.visibility !== 'hidden' && c.pointerEvents !== 'none'; }; return { qteOn: document.querySelector('.qte').className + document.querySelector('.qte').dataset.a, cs: getComputedStyle(document.querySelector('.tb-attack')).visibility + getComputedStyle(document.querySelector('.tb-attack')).pointerEvents, attack: g('.tb-attack'), dodge: g('.tb-dodge'), jump: g('.tb-jump'), heal: g('.tb-heal'), stick: g('.pad-l') }; }); check('phone: only the prompted button is live during the offer', st.attack && !st.dodge && !st.jump && !st.heal && !st.stick, JSON.stringify(st)); }
  const lbl = await p.evaluate(() => document.querySelector('.qte kbd')?.textContent); console.log('prompt label', lbl); const pc = await watch(4, s => s.mode === 'pierced', 'wait pierced'); check('climb moment started', !!pc && pc.mom && pc.letter, JSON.stringify(pc));
    await watch(8, s => s.mode !== 'pierced' && !s.mom, 'climb end'); await sleep(1200); clean(await S(), 'climb ended cleanly');
  } else {
    const e = await watch(5, s => !s.qte && s.mode !== 'sag', 'offer timeout'); await sleep(1500); const s = await S(); check('offer timed out cleanly', !s.mom && !s.letter && !s.qte, JSON.stringify(s));
  }
}
try {
  if (scen === 'full') { await load(''); await play(); await toRound2(); for (let i = 1; i <= 4; i++) await gatherOnce('grab' + i); }
  else if (scen === 'climb') { await load('&nointro&round2'); await play().catch(() => { }); await sleep(2500); await climbFlow(true); }
  else if (scen === 'timeout') { await load('&nointro&round2'); await play().catch(() => { }); await sleep(2500); await climbFlow(false); }
  else if (scen === 'grabs') {
    await load('&nointro&round2'); await play().catch(() => { }); await sleep(2500);
    await p.evaluate(() => { __king.grabs = 1; }); // natural grabs: make them real hits
    const preps = { attacking: async () => { await p.keyboard.down('j'); await sleep(60); await p.keyboard.up('j'); }, dodging: async () => { await p.keyboard.down('a'); await p.keyboard.press('Space'); }, jumping: async () => { await p.keyboard.press('c'); }, guarding: async () => { await p.keyboard.down('k'); }, flask: async () => { await p.evaluate(() => { __f.hp = 40; }); await p.keyboard.press('f'); }, spell: async () => { await p.evaluate(() => { __f.fire = 100; }); await p.keyboard.press('e'); } };
    for (const [n, f] of Object.entries(preps)) { await gatherOnce('grab_' + n, f); await p.keyboard.up('k').catch(() => { }); await p.keyboard.up('a').catch(() => { }); await p.evaluate(() => { __king.grabs = 1; }); }
  }
  else if (scen === 'flask') {
    await load('&nointro&round2'); await play().catch(() => { }); await sleep(2500); await p.evaluate(() => { __king.grabs = 1; });
    await p.evaluate(() => { __f.invuln = 0; __king.set('idle'); __f.hp = 40; __f.heals = 5; }); await near(); await sleep(150); await near();
    await p.evaluate(() => { __king.set('gather'); }); await p.keyboard.press('f');
    for (let i = 0; i < 40; i++) { const s = await p.evaluate(() => ({ mode: __king.mode, mt: +__king.mt.toFixed(2), hp: Math.round(__f.hp), clip: __m.clip?.name, safe: +(__m.safe ?? 0).toFixed(2), inv: +__f.invuln.toFixed(2), over: __m.over, hx: +__m.x.toFixed(1), bx: +__king.x.toFixed(1), hz: +__m.z.toFixed(1), bz: +__king.z.toFixed(1), yaw: +__king.yaw.toFixed(2) })); console.log(JSON.stringify(s)); await sleep(100); }
  }
  else if (scen === 'die') {
    await load('&nointro&round2'); await play().catch(() => { }); await sleep(2500);
    await sleep(1500); await p.evaluate(() => { __king.set('idle'); __f.flame = false; __f.hp = 10; __f.invuln = 0; __king.grabs = 0; }); await near(); await p.evaluate(() => { __king.set('gather'); }); await watch(6, s => s.mode === 'grip', 'grip');
    await p.evaluate(() => { __f.hp = 10; __f.flame = false; }); // the slam kills
    const d = await watch(15, s => s.phase === 'dead' || s.hp <= 0 || s.mode === 'idle' && s.mom === false && s.hp > 100, 'die'); await sleep(4000); await shot('dead');
    for (let i = 0; i < 6; i++) { await p.keyboard.press('Space'); await sleep(500); await p.keyboard.press('j'); await sleep(500); }
    const r = await watch(10, s => s.hp > 0 && s.phase === 'r2', 'retry'); await sleep(2500); const s = await S();
    check('retry: round 2, Pall visible, full hp', s.round === 2 && s.phase === 'r2' && s.vis2 && !s.vis1 && s.hp >= 60 && s.bhp > 3000, JSON.stringify(s)); clean(s, 'retry: no stuck moment');
    await shot('retry'); await gatherOnce('after_retry');
  }
  else if (scen === 'win') {
    await load('&nointro&round2'); await play().catch(() => { }); await sleep(2500); await heal();
    await p.evaluate(() => { __f.bossHp = 30; __f.invuln = 99; }); await near();
    for (let i = 0; i < 60; i++) { const s = await S(); if (s.phase !== 'r2') break; await near(); await mash(2); }
    await watch(40, s => s.phase === 'finish' || s.phase === 'won', 'finish'); // the finishing blow needs a real press
    for (let i = 0; i < 20; i++) { const s = await S(); if (s.phase === 'won') break; await near(); await mash(2); await sleep(200); }
    const w = await watch(40, s => s.end, 'ending'); check('ending reached', !!w, JSON.stringify(w)); await sleep(8000); await shot('ending_late');
    const btn = await p.evaluate(() => [...document.querySelectorAll('button')].filter(e => e.offsetParent).map(e => e.textContent));
    console.log('visible buttons', JSON.stringify(btn));
    for (let i = 0; i < 12; i++) { await p.keyboard.press('Space'); await sleep(700); const s = await S(); if (s.round === 1 && s.phase === 'r1') break; }
    const fa = await p.evaluate(() => [...document.querySelectorAll('button')].find(e => e.offsetParent && /again/i.test(e.textContent))?.click());
    await sleep(1500); await watch(10, s => s.phase === 'r1' && s.round === 1, 'fight again'); await sleep(3000); const s = await S();
    check('fight again: round 1 clean', s.round === 1 && s.phase === 'r1' && s.vis1 && !s.vis2 && s.hp >= 60 && s.bhp > 4000 && !s.mom && !s.letter && !s.end, JSON.stringify(s)); await shot('again');
  }
  else if (scen === 'soak') { // natural fight, real keys, no forced moves: invariants on the stuck-moment family
    const secs = +(args.find(a => a.startsWith('--secs='))?.slice(7) ?? 120); await load('&nointro&round2'); await play().catch(() => { }); await sleep(2000);
    const t0 = Date.now(); let bad = 0, grips = 0, climbs = 0, wasGrip = false, since = {}; const keys = ['a', 'd', 'w', 's'];
    while (Date.now() - t0 < secs * 1000) {
      await heal(); await p.evaluate(() => { __f.bossHp = Math.max(__f.bossHp, 2500); __f.invuln = 0; });
      const r = Math.random(); if (r < 0.5) await near(); const k = keys[Math.floor(Math.random() * 4)];
      await p.keyboard.down(k); await mash(3); if (Math.random() < 0.4) await p.keyboard.press('Space'); if (Math.random() < 0.15) await p.keyboard.press('c'); if (Math.random() < 0.1) { await p.keyboard.down('k'); await sleep(300); await p.keyboard.up('k'); } await p.keyboard.up(k);
      const s = await S(); trace.push(s); const key = [s.mode, s.mom, s.letter, s.qte].join('|'); if (key !== lastKey) { lastKey = key; if (s.mom || s.letter) await shot(`${s.mode}${s.mom ? '_M' : ''}${s.letter ? '_L' : ''}${s.qte ? '_Q' : ''}`); }
      if (s.mode === 'grip' && !wasGrip) grips++; if (s.mode === 'pierced') climbs++; wasGrip = s.mode === 'grip';
      const stuck = (c, name) => { since[name] = c ? (since[name] ?? Date.now()) : undefined; if (c && Date.now() - since[name] > 2500) { bad++; check('INVARIANT ' + name, false, JSON.stringify(s)); since[name] = Date.now(); shot('stuck_' + name); } };
      stuck(s.mom && !['grip', 'sag', 'pierced'].includes(s.mode), 'moment without grab/sag/pierce');
      stuck(s.letter && !s.mom, 'letterbox without moment'); stuck(s.mode === 'grip' && Date.now() - t0 < 0, 'x'); stuck(!s.mom && Math.abs(+s.off) > 0.05, 'hero offset without moment'); stuck(s.menu || s.intro, 'menu/intro mid fight');
    }
    check(`soak ${secs}s: ${grips} grips, ${climbs} climbs, no stuck state`, bad === 0);
  }
  else if (scen === 'phone') {
    await load('&nointro&round2'); await play().catch(() => { }); await sleep(2500); await heal();
    await p.evaluate(() => { __king.grabs = 0; __king.set('gather'); }); await near(); await watch(6, s => s.mode === 'grip', 'grip'); await shot('phone_grab');
    await watch(8, s => s.mode !== 'grip' && !s.mom, 'free'); await sleep(1000); clean(await S(), 'phone: grab ends'); await climbFlow(true);
  }
} catch (e) { console.log('SCRIPT ERROR', e.message); results.push(['script', false]); }
fs.writeFileSync(`${out}/trace.json`, JSON.stringify(trace));
console.log(errs.length ? 'PAGE ERRORS ' + [...new Set(errs)].slice(0, 8).join(' | ') : 'no page errors'); console.log(results.every(r => r[1]) ? 'ALL PASS' : 'SOME FAIL', out);
await b.close(); await srv?.close(); process.exit(0);
