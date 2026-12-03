import { describe, expect, it } from 'vitest';
import { Fight } from '../src/combat/fight.ts';
import { Motor } from '../src/player/motor.ts';
import { Unburned, BORNE, KINDLE } from '../src/bosses/unburned/unburned.ts';
import { UnburnedBrain } from '../src/bosses/unburned/brain.ts';
import { UNBURNED_ATTACKS, MOVE_LENGTH } from '../src/bosses/unburned/moves.ts';
const make = () => { const k = new Unburned(), f = new Fight(new Motor(), k, new UnburnedBrain()); f.passive = true; f.invuln = 0; return { k, f }; };
const run = (f: Fight, seconds: number) => { const events = []; for(let i=0;i<seconds*60;i++){f.step(1/60,0,0,[]);events.push(...f.ev);}return events; };
describe('the Unburned procession', () => {
  it('authors a single attack at a time with readable cues and recovery', () => {
    for (const [name, strikes] of Object.entries(UNBURNED_ATTACKS)) {
      expect(strikes).toHaveLength(1);
      expect(strikes[0].t[0] - strikes[0].cue).toBeGreaterThanOrEqual(.5);
      expect(MOVE_LENGTH[name]).toBeGreaterThan(strikes[0].t[1] + .85);
    }
  });
  it('retains the first grab through phase two and its checkpoint', () => {
    const { k, f } = make(); k.seize('borne', f); expect(k.forcesGrab()).toBe(false);
    f.beginRound2(); expect(k.forcesGrab()).toBe(false); f.reset(); expect(k.forcesGrab()).toBe(false);
    f.reset(true); expect(k.forcesGrab()).toBe(true);
  });
  it('grabs once, deals one impact and releases with a clean motor', () => {
    const { k, f } = make(); k.seize('borne', f); const hp=f.hp;
    const events=run(f,BORNE.len+.2);
    expect(events.filter(e=>e.k==='hurt')).toHaveLength(1);
    expect(f.hp).toBe(hp-BORNE.damage); expect(k.staging).toBeNull(); expect(f.m.y).toBe(0);
    expect(f.invuln).toBeGreaterThan(.5);
  });
  it('requires three rebind hits and accepts a reward only once', () => {
    const { k, f } = make(); k.set('rebind'); k.struck(f,'blade'); k.struck(f,'blade'); expect(k.reward).toBeNull();
    k.struck(f,'blade'); expect(k.reward).toBe('kindle');
    expect(k.acceptReward('kindle',f)).toBe(true); expect(k.acceptReward('kindle',f)).toBe(false);
    const hp=f.bossHp; run(f,KINDLE.len+.1); expect(f.bossHp).toBe(hp-KINDLE.damage); expect(k.staging).toBeNull();
  });
  it('fire counts as two, an expired offer gives no free reward', () => {
    const {k,f}=make(); k.set('rebind'); k.struck(f,'fire'); k.struck(f,'blade');
    run(f,4.2); expect(k.reward).toBeNull(); expect(k.acceptReward('kindle',f)).toBe(false);
  });
  it('defers a lethal reward transition until its contact and exit finish', () => {
    const {k,f}=make(); k.set('rebind'); k.struck(f,'fire'); k.struck(f,'blade'); k.acceptReward('kindle',f); f.bossHp=100;
    const early=run(f,KINDLE.hit+.1); expect(f.bossHp).toBe(0); expect(early.some(e=>e.k==='half')).toBe(false);
    const late=run(f,3); expect(late.filter(e=>e.k==='half')).toHaveLength(1); expect(k.staging).toBeNull();
  });
  it('phase-two reward damage announces the finale only after the keeper steps clear',()=>{
    const {k,f}=make();f.beginRound2();f.passive=true;k.set('rebind');k.struck(f,'fire');k.struck(f,'blade');k.acceptReward('kindle',f);f.bossHp=100;
    const early=run(f,KINDLE.hit+.1);expect(f.phase).toBe('finish');expect(early.some(e=>e.k==='finish')).toBe(false);
    const late=run(f,3);expect(late.filter(e=>e.k==='finish')).toHaveLength(1);expect(k.staging).toBeNull();expect(Math.hypot(f.m.x-k.x,f.m.z-k.z)).toBeGreaterThan(k.r+1);
  });
  it('retry clears every staged clock, offer and pending lethal transition',()=>{const {k,f}=make();k.seize('borne',f);run(f,2);f.reset(true);expect(k.staging).toBeNull();expect(k.reward).toBeNull();expect(k.stage).toBe(0);expect(k.grabbedOnce).toBe(false);expect(run(f,5).some(e=>e.k==='b'&&e.e==='borneImpact')).toBe(false);});
  for(const form of [1,2])it(`a lethal third rebind hit cannot offer a reward in defeated phase ${form}`,()=>{const {k,f}=make();if(form===2)f.beginRound2();k.set('rebind');k.struck(f,'fire');f.bossHp=1;f.damage(10,1,false,0,'blade');expect(k.reward).toBeNull();expect(k.acceptReward('kindle',f)).toBe(false);expect(k.staging).toBeNull();});
  for(const form of [1,2])it(`a lethal follow-up closes an already open offer without overwriting defeat in phase ${form}`,()=>{const {k,f}=make();if(form===2)f.beginRound2();f.passive=true;k.set('rebind');k.struck(f,'fire');k.struck(f,'blade');expect(k.reward).toBe('kindle');f.bossHp=1;f.damage(10,1,false,0,'fire');expect(k.reward).toBeNull();expect(k.acceptReward('kindle',f)).toBe(false);run(f,9);expect(k.mode).toBe(form===1?'fall':'kneel');expect(f.phase).toBe(form===1?'scene':'finish');});
  it('normal blades always damage the exposed leader', () => { const {k,f}=make(); for(const form of [1,2] as const){k.form=form;k.set('idle');f.phase=form===1?'r1':'r2';f.bossHp=1000;f.damage(100,1,false,0);expect(f.bossHp).toBe(900);} });
  it('a real white parry recovers instead of leaving the procession kneeling forever',()=>{
    const {k,f}=make();f.m.revive(0,-1.6,Math.PI);k.set('pallSweep');f.brain.seen.add('pallSweep');run(f,.82);
    f.step(1/60,0,0,[{a:'guard',up:false}]);const ev=run(f,1);expect(ev.some(e=>e.k==='parry')).toBe(true);expect(k.mode).toBe('kneel');
    run(f,4);expect(k.mode).toBe('idle');f.passive=false;run(f,3);expect(k.mode).not.toBe('kneel');
  });
  it('the final kneel stays held while waiting for the finishing blow',()=>{const {k,f}=make();f.beginRound2();f.passive=true;f.bossHp=1;f.damage(5,1,false,0);run(f,7);expect(f.phase).toBe('finish');expect(k.mode).toBe('kneel');expect(k.mt).toBeLessThanOrEqual(k.holdKneel+1/60);});
  it('the original brain chooses a march and a first grab within a sustained fight', () => {
    const {k,f}=make(); f.passive=false; f.hp=1e6; f.m.revive(0,1,Math.PI); run(f,55);
    expect(f.brain.seen.has('bearLiving')).toBe(true); expect([...f.brain.seen].some(n=>n==='march'||n==='layBier')).toBe(true);
    expect(k.grabbedOnce).toBe(true);
  });
});
