import { place,type MomentPlan } from '../../dev/theatre.ts';
import type { Unburned } from './unburned.ts';
export const unburnedTheatre:MomentPlan={what:{borne:'borne with the dead',kindle:'give them fire',turn:'the burden rises'},play(name,c){const k=c.sim as Unburned,f=c.fight;if(name==='turn'){f.bossHp=1;f.hits=5;f.passive=false;c.halfway?.();return;}place(c,0,-4,0,0,.5);if(name==='borne')k.seize('borne',f);if(name==='kindle'){k.set('rebind');for(let i=0;i<3;i++)k.struck(f,'blade');k.acceptReward('kindle',f);}}};
