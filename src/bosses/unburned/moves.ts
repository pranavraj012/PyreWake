import type { Strike } from '../../boss/strike.ts';
/** One formation, one attack. Durations include the whole hazard lifetime and recovery. */
export const UNBURNED_ATTACKS: Record<string, Strike[]> = {
  pallSweep: [{ kind:'white', cue:.35, t:[.95,1.1], dmg:13, mark:'cleaver', low:true, arc:[4.8,105] }],
  standardThrust: [{ kind:'red', cue:.35, t:[1.05,1.2], dmg:17, mark:'cleaver', box:[5.6,.75] }],
  march: [{ kind:'ground', cue:.35, t:[1.35,1.5], dmg:18, mark:'head', down:true, zones:[{shape:'line',at:'self',len:11,half:1.35,delay:1}] }],
  layBier: [{ kind:'ground',cue:.4,t:[1.6,1.75],dmg:16,mark:'head',down:true,zones:[{shape:'circle',at:'player',r:3,delay:1.2}] }],
  shoulder: [{kind:'white',cue:.25,t:[.8,.95],dmg:11,mark:'handL',arc:[3.3,80]}],
  bearLiving: [{kind:'red',cue:.5,t:[1.25,1.4],dmg:0,mark:'handL',box:[7,1.1],seize:'borne'}],
  frameFall: [{kind:'ground',cue:.35,t:[1.6,1.75],dmg:20,mark:'head',down:true,zones:[{shape:'line',at:'self',len:10,half:2,delay:1.25}]}],
  ropeWheel: [{kind:'white',cue:.4,t:[1.1,1.25],dmg:15,mark:'cleaver',low:true,arc:[6,115]}],
  stamp: [{kind:'ground',cue:.4,t:[1.55,1.7],dmg:14,mark:'head',low:true,zones:[{shape:'ring',at:'self',delay:1.15,speed:7,max:12}]}],
  lastMarch: [{kind:'ground',cue:.45,t:[1.7,1.85],dmg:21,mark:'head',down:true,zones:[{shape:'line',at:'self',len:13,half:1.6,delay:1.25}]}],
  nameboard: [{kind:'red',cue:.35,t:[1.05,1.2],dmg:17,mark:'cleaver',box:[5,.8]}],
};
export const MOVE_LENGTH: Record<string,number> = {pallSweep:2.3,standardThrust:2.5,march:2.7,layBier:3.05,shoulder:2.1,bearLiving:3.1,frameFall:3.3,ropeWheel:2.6,stamp:4.25,lastMarch:3.1,nameboard:2.5};
export const REBIND_MOVES = new Set(['march','lastMarch','stamp']);
export const isUnburnedMove = (mode:string) => Object.hasOwn(UNBURNED_ATTACKS,mode);
