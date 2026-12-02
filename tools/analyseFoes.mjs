// node tools/analyseFoes.mjs [bouts] : headless bots against the region-1 lesser foes (src/foes/ashfields). Each kind is fought alone.
// Per kind: hits a passive hero (stands still) takes per minute; hits a dodger takes per minute (answers about 70% of cues); and the light blows and seconds the attacker bot needs to kill it.
import { Encounter } from '../src/combat/encounter.ts';
import { Motor } from '../src/player/motor.ts';
import { KHANDA } from '../src/weapons/khanda.ts';
import { D } from '../src/combat/difficulty.ts';
import { Mourner } from '../src/foes/ashfields/mourner.ts';
import { spawnPack } from '../src/foes/ashfields/hound.ts';
import { HangingOne } from '../src/foes/ashfields/hanging.ts';

const N = +(process.argv[2] ?? 12), DT = 1 / 60, MIN = 60, KILL_CAP = 90, tap = a => [{ a, up: false }, { a, up: true }];
const KINDS = {
  mourner: () => [new Mourner(0, 2.5)],
  hound: () => spawnPack(3).hounds,
  hanging: () => [new HangingOne(0, 0)],
  // a crowd, for the dodger's rate only: a four-pack and two mourners together
  crowd: () => [...spawnPack(4).hounds, new Mourner(-2.5, 2.2), new Mourner(2.5, -2.2)],
};

/** One bout: the hero stands at the origin, facing +z. mode: passive | dodger | attacker. */
function bout(kind, mode, seed) {
  let s = seed * 7919 + 13; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const m = new Motor(KHANDA); m.x = 0; m.z = 0; m.yaw = 0; m.moveYaw = 0;
  const foes = KINDS[kind](), e = new Encounter(m, foes);
  const R = { hits: 0, dmg: 0, blows: 0, killed: false, t: 0 };
  let dodgeAt = -1, last = -100;
  const limit = (mode === 'attacker' ? KILL_CAP : MIN) * 60;
  for (let i = 0; i < limit; i++) {
    const p = [];
    if (mode === 'dodger') {
      for (const ev of e.ev) if (ev.k === 'cue' && rnd() < 0.7) dodgeAt = i + Math.round(Math.max(0.1, ev.lead - 0.12) * 60);
      if (dodgeAt === i) p.push(...tap('dodge'));
    }
    if (mode === 'attacker') {
      const near = e.alive.some(f => f.hittable && Math.hypot(f.x - m.x, f.z - m.z) - f.r < 2.0);
      if (near && m.state === 'free' && i - last > 30) { last = i; p.push(...tap('attack')); }
    }
    e.hp = D.hp; // the hero stays up for the whole bout: the count is what would have landed
    e.step(DT, 0, 0, p);
    for (const ev of e.ev) {
      if (ev.k === 'hurt') { R.hits++; R.dmg += ev.dmg; }
      if (ev.k === 'foeHit') R.blows++;
    }
    R.t = (i + 1) * DT;
    if (mode === 'attacker' && foes.every(f => f.dead)) { R.killed = true; break; }
  }
  return R;
}

const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;
for (const kind of Object.keys(KINDS)) {
  const P = Array.from({ length: N }, (_, i) => bout(kind, 'passive', i + 1));
  const D1 = Array.from({ length: N }, (_, i) => bout(kind, 'dodger', i + 1));
  const A = Array.from({ length: N }, (_, i) => bout(kind, 'attacker', i + 1));
  const perMin = L => L.reduce((a, r) => a + r.hits, 0) / N;
  const dmgMin = L => L.reduce((a, r) => a + r.dmg, 0) / N;
  const killed = A.filter(r => r.killed);
  const nFoes = KINDS[kind]().length;
  const blowsPer = avg(killed.map(r => r.blows / nFoes));
  console.log(`== ${kind} (${nFoes} foe${nFoes > 1 ? 's' : ''}), ${N} bouts`);
  console.log(`   passive hero: ${perMin(P).toFixed(2)} hits/min, ${dmgMin(P).toFixed(1)} damage/min`);
  console.log(`   dodger (70% of cues): ${perMin(D1).toFixed(2)} hits/min, ${dmgMin(D1).toFixed(1)} damage/min`);
  console.log(`   attacker, light blows: killed ${killed.length}/${N} in ${KILL_CAP} s; ${Number.isFinite(blowsPer) ? blowsPer.toFixed(1) : 'n/a'} light blows per foe, ${Number.isFinite(avg(killed.map(r => r.t))) ? avg(killed.map(r => r.t)).toFixed(1) : 'n/a'} s to clear`);
}
