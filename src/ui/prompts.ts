// One-line prompts that appear once, at the moment they matter, and leave when you have done the thing.
import type { Spell } from '../combat/spells.ts';
import type { Action } from '../input/input.ts';
import type { Fight } from '../combat/fight.ts';

export interface Prompt { id: string; action: Action | 'move'; text: string; tone?: 'white' | 'red' | 'ground' }
const P: Record<string, Prompt> = {
  move: { id: 'move', action: 'move', text: 'Move' },
  attack: { id: 'attack', action: 'attack', text: 'Attack' },
  dodge: { id: 'dodge', action: 'dodge', text: 'White glint: dodge', tone: 'white' },
  jump: { id: 'jump', action: 'jump', text: 'Jump, then Attack in the air' },
  guard: { id: 'guard', action: 'guard', text: 'White glint: you can also hold Guard', tone: 'white' },
  red: { id: 'red', action: 'dodge', text: 'Red: cannot be blocked. Dodge', tone: 'red' },
  ground: { id: 'ground', action: 'move', text: 'Glowing ground: get off it, or jump as it goes off', tone: 'ground' },
  hang: { id: 'hang', action: 'attack', text: 'Strike the hanging head' },
  reckon: { id: 'reckon', action: 'attack', text: 'Now! Attack' },
  execute: { id: 'execute', action: 'attack', text: 'It is helpless: attack' },
  finish: { id: 'finish', action: 'attack', text: 'End it' },
  sunder: { id: 'sunder', action: 'skill2', text: 'Sunder Arc: cut from afar' },
  wake: { id: 'wake', action: 'ultimate', text: 'Last Rites' },
  heal: { id: 'heal', action: 'heal', text: 'Heal' },
  skill: { id: 'skill', action: 'skill1', text: 'Fire ready: Cinder Rush, straight through it' },
  heavy: { id: 'heavy', action: 'attack', text: 'Hold for a heavy strike' },
  finisher: { id: 'finisher', action: 'attack', text: 'Hold during a combo for a finisher' },
};
/** Most urgent first. */ const ORDER = ['finish', 'red', 'ground', 'dodge', 'guard', 'reckon', 'execute', 'heal', 'hang', 'wake', 'sunder', 'skill', 'attack', 'move', 'jump', 'finisher', 'heavy'];
const PRACTICE = new Set(['move', 'attack', 'jump', 'finisher', 'heavy', 'skill', 'sunder']);

export class Prompts {
  current: Prompt | null = null; done = new Set<string>(); private t = 0; private moved = 0; private cueT = 0; private kind: 'white' | 'red' | 'ground' = 'white'; private white = 0; private combos = 0;
  private readonly practiceBasics: boolean;
  constructor(practiceBasics = true) { this.practiceBasics = practiceBasics; }
  /** Reset reminders for the next attempt. */
  reset() { this.current = null; this.done.clear(); this.t = this.moved = this.white = this.combos = 0; this.cueT = -1; }
  /** Training has covered these. */
  /** Name the carried arts in the prompts. */
  spells(a: Spell, b: Spell) { P.skill.text = a.ready; P.sunder.text = b.ready; }
  taught() { for (const id of ['move', 'attack', 'dodge', 'guard', 'red', 'reckon', 'execute', 'sunder', 'wake', 'skill', 'heavy', 'finisher', 'jump']) this.done.add(id); this.current = null; }
  private want(id: string) {
    return (this.practiceBasics || !PRACTICE.has(id)) && !this.done.has(id);
  }
  private show(id: string) { if (!this.want(id)) return; const cur = this.current; if (cur && cur.id !== id && ORDER.indexOf(cur.id) <= ORDER.indexOf(id)) return; if (cur?.id !== id) { this.current = P[id]; this.t = 0; } }
  private finish(id: string) { this.done.add(id); if (this.current?.id === id) this.current = null; }
  step(dt: number, f: Fight) {
    const m = f.m; this.t += dt; this.cueT -= dt; this.moved += Math.hypot(m.vx, m.vz) * dt;
    for (const e of m.events) {
      if (/^clip:(light|heavy|alt|b\d|c\d)/.test(e)) { if (m.targetDist < 4) this.finish('attack'); if (e === 'clip:heavy') this.finish('heavy'); if (m.weapon.chains.some(c => e === 'clip:' + c[4])) this.combos++; }
      if (m.weapon.finishers.some(n => e === 'clip:' + n)) this.finish('finisher');
      if (e.startsWith('clip:dodge') && this.cueT > 0) this.finish(this.kind === 'red' ? 'red' : this.kind === 'ground' ? 'ground' : 'dodge');
      if (e === 'clip:' + m.weapon.air.cut || e === 'clip:' + m.weapon.air.plunge) this.finish('jump'); if (e === 'use:skill1') this.finish('skill'); if (e === 'use:skill2') this.finish('sunder'); if (e === 'use:ultimate') this.finish('wake');
      if (/^clip:(reckon|riposte)/.test(e)) this.finish('reckon'); if (e === 'clip:finale') this.finish('finish'); if (e === 'clip:execute') { this.finish('execute'); this.finish('finish'); }
    }
    if (m.guarding && this.white > 1) this.finish('guard');
    if (this.moved > 3) this.finish('move');
    for (const e of f.ev) {
      if (e.k === 'heal') this.finish('heal'); if (e.k === 'leap') this.finish('ground');
      if (e.k === 'cue') { this.cueT = e.lead + 0.15; this.kind = e.strike.kind; if (e.strike.kind === 'red') this.show('red'); else if (e.strike.kind === 'ground') this.show('ground'); else { this.white++; this.show(this.want('dodge') ? 'dodge' : 'guard'); } }
      // a cue prompt goes when its blow has passed, and comes back with the next one until answered
      if (e.k === 'hit' && e.head) this.finish('hang'); if (e.k === 'reset') this.current = null;
      if (e.k === 'evade' || e.k === 'hurt' || e.k === 'block' || e.k === 'parry') this.cueT = Math.min(this.cueT, 0.2);
    }
    const cue = this.current && (this.current.id === 'dodge' || this.current.id === 'guard' || this.current.id === 'red' || this.current.id === 'ground');
    if (cue && this.cueT <= 0) { if (this.current!.id === 'ground' && m.targetDist > 2.6) this.finish('ground'); this.current = null; }
    if (this.current?.id === 'reckon' && m.reckoning <= 0) this.current = null; if (this.current?.id === 'execute' && !m.can.execute) this.current = null; if (this.current?.id === 'hang' && !f.boss.hanging) this.current = null;
    if (this.current && !cue && this.t > 7) { if (this.current.id !== 'attack' && this.current.id !== 'heal' && !/^(hang|finish|execute|reckon|wake)$/.test(this.current.id)) this.done.add(this.current.id); this.current = null; }
    if (f.phase === 'finish') { this.done.delete('finish'); this.show('finish'); return; }
    if (m.dead || f.phase === 'scene' || f.phase === 'won') { this.current = null; return; }
    if (f.time > 0.5) this.show('move');
    if (m.targetDist < 4.2 && f.hits === 0) this.show('attack');
    if (f.hp < f.playerMaxHp * 0.4 && f.heals > 0) this.show('heal');
    if (m.reckoning > 0 && m.targetDist < 5) this.show('reckon'); if (m.can.execute) this.show('execute'); if (f.boss.hanging && f.boss.ht > 1.2) this.show('hang'); if (m.can.ultimate) this.show('wake'); if (m.can.skill2 && this.done.has('skill') && (m.spells[1] === 'sunder' || m.spells[1] === 'ashfall' ? m.targetDist > 5 : m.targetDist < 6)) this.show('sunder');
    if (m.can.skill1 && m.targetDist < (m.spells[0] === 'ashfall' || m.spells[0] === 'sunder' ? 30 : 9)) this.show('skill');
    if (f.hits > 5 && this.cueT <= 0 && m.targetDist < 6) this.show('jump');
    if (this.combos >= 1 && f.hits > 8 && this.cueT <= 0) this.show('finisher');
    if (this.combos >= 2 && this.done.has('finisher') && this.cueT <= 0) this.show('heavy');
  }
}
