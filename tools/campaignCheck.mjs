import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const PORT = 5293;
const BASE_URL = `http://localhost:${PORT}`;
const OUT = 'shots_out';
const NAVIGATION = { waitUntil: 'domcontentloaded', timeout: 120000 };
const CHROME_ARGS = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force-high-performance-gpu'];

// Exercise the production campaign paths with the normal gates, finishers and save UI.
// Debug teleports and accelerated enemy health keep the check focused on progression.
function waitForGame(page) {
  return page.waitForFunction(() => document.body.classList.contains('ready') && window.__frames > 6, null, { timeout: 180000 });
}

function readSave(page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('pyrewake.save.v1')).slots[0]);
}

async function placeAtGate(page, reach, x, z, nextReach) {
  await page.evaluate(([id, px, pz]) => window.__go(id, px, pz), [reach, x, z]);
  if (nextReach) await page.waitForFunction(id => window.__reach() === id, nextReach);
  await page.waitForTimeout(700);
}

async function defeatGateFoe(page, id) {
  await page.evaluate(foeId => {
    const spawns = window.__foes().sp;
    spawns.step(1 / 60, 0, 0, []);
    const spawn = spawns.list.find(entry => entry.id === foeId);
    if (!spawn) throw new Error(`Missing foe ${foeId}`);
    const foe = spawn.foe;
    foe.life = 1;
    foe.cooldown = 99;
    foe.mode = 'idle';
    foe.attack = null;
    window.__m.revive(foe.x, foe.z + 1.15, Math.PI);
    window.__vitals.hp = window.__vitals.max;
  }, id);
  await page.waitForTimeout(100);

  // Toll-taker shields can absorb an opening strike even at one health.
  for (let hit = 0; hit < 6; hit++) {
    await page.keyboard.press('KeyJ');
    await page.waitForTimeout(700);
    if (await page.evaluate(foeId => !!window.__progress().flags[foeId], id)) break;
  }
  await page.waitForFunction(foeId => window.__progress().flags[foeId], id);
  console.log('PASS elite', id);
}

async function skipOpening(page) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const { intro, story, lesson } = await page.evaluate(() => ({
      intro: window.__intro.active,
      story: !!window.__story?.active,
      lesson: !!window.__lessons?.active,
    }));
    if (!intro && !story && !lesson) break;
    if (lesson) {
      await page.keyboard.press('Escape');
      await page.locator('.pause [data-b=sk]').click();
    } else {
      await page.keyboard.press('KeyJ');
      await page.waitForTimeout(900);
    }
  }
  await page.waitForFunction(() => !window.__intro.active && !window.__story?.active && !window.__lessons?.active);
  assert.equal(await page.evaluate(() => window.__menu.open), false);
}

async function defeatFirstForm(page) {
  await page.evaluate(() => {
    window.__f.passive = true;
    window.__f.damage(99999, 3, true, 0, 'fire');
    window.__dir.step(1 / 60, 1 / 60, performance.now() / 1000);
  });
  await page.waitForFunction(() => window.__turn.active);
  await page.waitForTimeout(1200);
  await page.keyboard.press('KeyJ');
  await page.waitForFunction(() => window.__f.round === 2 && !window.__turn.active);
}

async function landFinisher(page) {
  await page.evaluate(() => {
    window.__f.passive = true;
    window.__king.set('idle');
    window.__f.damage(99999, 3, true, 0, 'fire');
    window.__dir.step(1 / 60, 1 / 60, performance.now() / 1000);
    window.__m.revive(window.__king.x, window.__king.z + 2.8, Math.PI);
  });
  await page.keyboard.press('KeyJ');
}

async function winBoss(page, number, id, nextRegion) {
  await page.waitForURL(new RegExp(`boss=${number}`));
  await waitForGame(page);
  await page.waitForTimeout(1000);
  await skipOpening(page);
  await defeatFirstForm(page);
  await landFinisher(page);
  await page.waitForFunction(() => window.__ending.active);
  await page.waitForFunction(() => window.__ending.t > 3);

  if (number === 5) {
    assert.equal((await readSave(page)).burned.includes('ember'), false);
    await page.waitForFunction(() => window.__ending.t > 5);
    await page.screenshot({ path: `${OUT}/campaign-mira.jpg`, quality: 92 });
  }

  await page.keyboard.press('KeyJ');
  await page.waitForFunction(() => window.__ending.over);
  assert.equal((await readSave(page)).burned.includes(id), true);
  assert.equal((await readSave(page)).burned.length, number);
  console.log('PASS victory', id, 'count', number);

  await page.locator('.win [data-b=next]').click();
  await page.waitForURL(new RegExp(`region=${nextRegion}`));
  await waitForGame(page);
  await page.waitForTimeout(1000);
}

async function playCampaign(page) {
  await page.goto(`${BASE_URL}/?tier=phone`, NAVIGATION);
  await waitForGame(page);
  await page.locator('[data-b=new]').click();
  await page.waitForURL(/region=ashfields/);
  await waitForGame(page);
  assert.equal((await readSave(page)).burned.length, 0);
  console.log('PASS title New Game empty save');

  await placeAtGate(page, 'pyres', 24, -61, 'road');
  await placeAtGate(page, 'road', 24, -147, 'yard');
  await placeAtGate(page, 'yard', 24, -225);
  await winBoss(page, 1, 'king', 'ghats');

  await placeAtGate(page, 'ferry-steps', -7, -17, 'lamp-banks');
  await placeAtGate(page, 'lamp-banks', 4, -38);
  await defeatGateFoe(page, 'ghats-boatwright');
  await placeAtGate(page, 'lamp-banks', 4, -47, 'toll-quay');
  await placeAtGate(page, 'toll-quay', 3, -19);
  await defeatGateFoe(page, 'ghats-toll-east');
  await placeAtGate(page, 'toll-quay', -4.8, -24.5);
  await defeatGateFoe(page, 'ghats-toll-west');
  await placeAtGate(page, 'toll-quay', 4, -41);
  await winBoss(page, 2, 'river', 'hill-road');

  await placeAtGate(page, 'shore-steps', 0, -27, 'sick-houses');
  await placeAtGate(page, 'sick-houses', 0, -41);
  await winBoss(page, 3, 'hours', 'hub');

  await placeAtGate(page, 'pyre', 27, 0);
  await page.waitForFunction(() => window.__region() === 'burning-street');
  await placeAtGate(page, 'cinder-gate', 0, -47, 'cloth-market');
  await placeAtGate(page, 'cloth-market', 0, -51, 'procession-rise');
  await placeAtGate(page, 'procession-rise', 0, -34);
  await defeatGateFoe(page, 'street-herald');
  await placeAtGate(page, 'procession-rise', 0, -54);
  await winBoss(page, 4, 'unburned', 'hub');

  await placeAtGate(page, 'pyre', 0, 27);
  await page.waitForFunction(() => window.__region() === 'into-pyre');
  await placeAtGate(page, 'kiln-mouth', 0, -34, 'heart-vault');
  await placeAtGate(page, 'heart-vault', 5, 2.3);
  await page.keyboard.press('KeyG');
  await page.waitForTimeout(100);
  assert.equal((await readSave(page)).at.shrine, 'ember-heart-shrine');
  await placeAtGate(page, 'heart-vault', 0, -31);
  await winBoss(page, 5, 'ember', 'hub');

  assert.equal((await readSave(page)).flags['campaign:complete'], true);
  const credits = page.locator('#campaign-credits');
  await credits.waitFor({ state: 'visible', timeout: 15000 });
  await page.keyboard.press('Escape');
  await credits.waitFor({ state: 'detached' });
  console.log('PASS final credits close and dawn control');
  return readSave(page);
}

async function checkContinue(page, completed) {
  await page.goto(`${BASE_URL}/`, NAVIGATION);
  await waitForGame(page);
  await page.locator('[data-b=continue]').click();
  await page.waitForURL(/resume/);
  await waitForGame(page);
  assert.equal(await page.evaluate(() => window.__region()), 'hub');
  assert.deepEqual((await readSave(page)).burned, completed.burned);
  console.log('PASS title Continue completed journey');
}

async function checkReplay(page, completed) {
  await page.goto(`${BASE_URL}/`, NAVIGATION);
  await waitForGame(page);
  await page.locator('#menu [data-b=replay]').click();
  await page.getByRole('button', { name: 'The First Ember', exact: true }).click();
  await page.waitForURL(url => url.searchParams.get('boss') === '5' && url.searchParams.has('replay'));
  await waitForGame(page);
  await skipOpening(page);
  assert.deepEqual(await readSave(page), completed);
  await defeatFirstForm(page);
  await landFinisher(page);
  await page.waitForFunction(() => window.__ending.active && window.__ending.t > 3);
  await page.keyboard.press('KeyJ');
  await page.waitForFunction(() => window.__ending.over);
  assert.deepEqual(await readSave(page), completed);
  console.log('PASS replay leaves completed save unchanged');
}

function writeValidation(report) {
  writeFileSync(`${OUT}/campaign-validation.json`, JSON.stringify(report, null, 2));
}

async function reportFailure(page, errors) {
  console.log('FAIL', page.url(), await page.evaluate(() => ({
    body: document.body.innerText,
    phase: window.__f?.phase,
    round: window.__f?.round,
    mode: window.__king?.mode,
    intro: window.__intro?.active,
    story: window.__story?.active,
    reach: window.__reach?.(),
    foes: window.__foes?.()?.sp.list.map(spawn => ({ id: spawn.id, life: spawn.foe.life, dead: spawn.foe.dead })),
  })));
  await page.screenshot({ path: `${OUT}/campaign-failure.jpg` });
  console.log('ERRORS', errors);
}

mkdirSync(OUT, { recursive: true });
const server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: 'error' });
let browser;
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: CHROME_ARGS });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const errors = [];
  page.setDefaultTimeout(30000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && errors.length < 10) errors.push(message.text().slice(0, 2000));
  });

  try {
    const completed = await playCampaign(page);
    await checkContinue(page, completed);
    const report = { complete: false, checks: ['campaign', 'continue'], save: completed, errors };
    writeValidation(report);

    await checkReplay(page, completed);
    assert.equal(errors.length, 0);
    console.log('PASS FULL ROUTE no browser errors');
    writeValidation({ ...report, complete: true, checks: [...report.checks, 'replay'] });
  } catch (error) {
    await reportFailure(page, errors);
    throw error;
  }
} finally {
  try {
    await browser?.close();
  } finally {
    await new Promise(resolve => server.httpServer.close(resolve));
  }
}
