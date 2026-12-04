import type { BossWords } from '../../boss/words.ts';
import type { Line } from '../../game/script.ts';
export { speak } from '../../game/script.ts';
export const UNBURNED_NAMES={r1:'The Unburned',r2:'The Last Procession',won:'The Unburned Rest'} as const;
export const UNBURNED_INTRO:Line[]=[
  {at:.7,until:3.8,text:'“We brought our dead to the gate. They shut it on us.”'},
  {at:4.1,until:7.1,text:'“So we lashed the biers together and took the long road.”'},
  {at:7.4,until:10.3,text:'“I can still feel my brother’s weight on this rail.”'},
  {at:10.6,until:13.1,text:'“Keeper. Will you take all of us?”'},
];
export const UNBURNED_TURN:Line[]=[
  {at:1,until:4.5,text:'"If we lay them down, who will carry them?"'},
  {at:5,until:8.6,text:'“Pull the bindings tight. Lift on my count.”'},
  {at:10.2,until:13.4,text:'“Together. Up.”'},
];
export const UNBURNED_ENDING:Line[]=[
  {at:1,until:4.7,text:'“Set my brother down. Gently.”'},
  {at:5.3,until:8.8,text:'“We have no lamp for him. Will you use yours?”'},
  {at:10,until:13.6,text:'The fire runs from bier to bier.'},
  {at:14,until:16.7,text:'“There. I can let go now.”'},
];
export const UNBURNED_CALLS={open:'Their bonds loosen',rebind:'Strike the leader while they bind the bier.',borne:'Borne with the dead',kindle:'The bindings burn'};
export const UNBURNED_WORDS:BossWords={voice:{pain:'sPain',pain2:'pPain',screech:'sCall',roar:'pRoar',breath:'kBreath',death:'sDeath',death2:'pDeath'},idleBreath:'kBreath',flame:'Second Flame',quenched:'Quenched',broken:'Bonds broken',crushed:'Crushed',lastRites:'Last Rites ready'};
