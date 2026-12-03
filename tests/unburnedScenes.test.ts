import { describe,it,expect } from 'vitest';
import * as THREE from 'three';
import { Fight } from '../src/combat/fight.ts';
import { Motor } from '../src/player/motor.ts';
import { Unburned } from '../src/bosses/unburned/unburned.ts';
import { UnburnedBrain } from '../src/bosses/unburned/brain.ts';
const classes=new Set<string>();Object.assign(globalThis,{document:{body:{classList:{add:(s:string)=>classes.add(s),remove:(s:string)=>classes.delete(s)}}}});
const {UnburnedIntro,UnburnedTurn,UnburnedEnding,END_LEN}=await import('../src/bosses/unburned/unburnedScenes.ts');
function setup(){const f=new Fight(new Motor(),new Unburned(),new UnburnedBrain());let wins=0,particles=0;const view=()=>({visible:true,lift:0,reveal:1,collapse:0,fire:0,dissolve:{value:0},settle(){},show(v:boolean){this.visible=v;}});const views=[view(),view()] as const,pv={offset:new THREE.Vector3(),tumble:0,reset(){}};const kit={f,pv,views,arena:{warmth(){}},hud:{verse(){},say(){},won(){wins++;}},fx:{puffs:{emit(){particles++;}},sparks:{emit(){particles++;}},bursts:{add(){particles++;}}}};return{f,pv,views,kit:kit as never,wins:()=>wins,particles:()=>particles};}
const run=(s:{step(dt:number,t:number):unknown},n:number)=>{for(let i=0;i<n*60;i++)s.step(1/60,i/60);};
describe('Unburned scenes',()=>{
  it('intro skip restores the combat stage and clears cinematic state',()=>{const s=setup(),i=new UnburnedIntro(s.kit);let ends=0;i.onEnd=()=>ends++;i.start();run(i,1);i.skip();i.skip();expect(ends).toBe(1);expect(s.f.boss.z).toBe(-4);expect(classes.has('cine')).toBe(false);expect(s.views[1].visible).toBe(false);});
  for(const skip of [true,false])it(`transformation enters a reachable phase two with no drawing offset (${skip?'skip':'play'})`,()=>{const s=setup(),t=new UnburnedTurn(s.kit);s.f.phase='scene';t.start();run(t,1);if(skip)t.skip();else run(t,16);expect(s.f.round).toBe(2);expect(s.f.phase).toBe('r2');expect(s.f.boss.y).toBe(0);expect(s.views[0].visible).toBe(false);expect(s.views[1].visible).toBe(true);expect(s.views[1].reveal).toBe(1);expect(s.pv.offset.length()).toBe(0);});
  for(const skip of [true,false])it(`completes the release once and stops particles (${skip?'skip':'play'})`,()=>{const s=setup(),e=new UnburnedEnding(s.kit);e.start();run(e,2);if(skip)e.skip();else run(e,END_LEN);const n=s.particles();run(e,15);e.skip();expect(s.wins()).toBe(1);expect(s.particles()).toBe(n);expect(s.views.every(v=>!v.visible&&v.dissolve.value===1)).toBe(true);expect(s.pv.offset.length()).toBe(0);});
  it('ending owns dissolve after the shared director and releases it on reset',()=>{const s=setup(),e=new UnburnedEnding(s.kit);e.start();e.step(13.9,13.9);s.views[1].dissolve.value=1;e.compose();expect(s.views[1].dissolve.value).toBeCloseTo(.5);e.stop();s.views[1].dissolve.value=.2;e.compose();expect(s.views[1].dissolve.value).toBe(.2);});
});
