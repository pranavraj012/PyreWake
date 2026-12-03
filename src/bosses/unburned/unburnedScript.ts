import type { BossWords } from '../../boss/words.ts';
import type { Line } from '../../game/script.ts';
export { speak } from '../../game/script.ts';
export const UNBURNED_NAMES={r1:'The Unburned',r2:'The Last Procession',won:'The Unburned Rest'} as const;
export const UNBURNED_INTRO:Line[]=[
  {at:.7,until:3.8,text:'These dead were denied the cremation fires.'},
  {at:4.1,until:7.1,text:'They bound themselves together, so none would be left behind.'},
  {at:7.4,until:10.3,text:'They have carried their dead since the first night.'},
  {at:10.6,until:13.1,text:'"We were not counted. Leave none behind."'},
];
export const UNBURNED_TURN:Line[]=[
  {at:1,until:4.5,text:'"If we lay them down, who will carry them?"'},
  {at:5,until:8.6,text:'The dead pull their bonds tight. The burden rises with them.'},
  {at:10.2,until:13.4,text:'"Still we bear them."'},
];
export const UNBURNED_ENDING:Line[]=[
  {at:1,until:4.7,text:'For the first time, the procession stops.'},
  {at:5.3,until:8.8,text:'"All of us, keeper. Leave none behind."'},
  {at:10,until:13.6,text:'You give them the fire they were denied.'},
  {at:14,until:16.7,text:'"Now let us rest."'},
];
export const UNBURNED_CALLS={open:'Their bonds loosen',rebind:'Strike the leader while they bind the bier.',borne:'Borne with the dead',kindle:'The bindings burn',goal:'One leader bears them all.',sub:'Strike him as they bind the bier. Fire breaks their bonds faster.'};
export const UNBURNED_WORDS:BossWords={voice:{pain:'sPain',pain2:'pPain',screech:'sCall',roar:'pRoar',breath:'kBreath',death:'sDeath',death2:'pDeath'},idleBreath:'kBreath',flame:'Second Flame',quenched:'Quenched',broken:'Bonds broken',crushed:'Crushed',lastRites:'Last Rites ready'};
