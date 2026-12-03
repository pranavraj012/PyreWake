import * as THREE from 'three';
import type { MomentSpec } from '../../game/moment.ts';
import type { Motor } from '../../player/motor.ts';
import { BORNE,KINDLE,type Unburned } from './unburned.ts';
import { clip } from '../../anim/pose.ts';
/** Approach, touch the burning blade to the bindings, then withdraw. Contact is the simulation's 2.35s. */
export const KINDLE_CLIP=clip('unburnedKindle',{dur:KINDLE.len,blend:.12,keys:[
  {t:0,hp:6,sp:8,ra:-95,re:-45,rl:.8,ba:-20,be:-45,la:20,le:-60,ll:.8},
  {t:.8,hy:-.2,hp:13,sp:20,ra:-50,re:-38,rl:.9,ba:2,be:-30,la:20,le:-52},
  {t:1.65,hy:-.22,hp:15,sp:25,ra:-22,re:-18,rl:1,ba:10,be:-14},
  {t:KINDLE.hit,hy:-.18,hp:12,sp:18,ra:5,re:-12,rl:1,ba:5,be:-9},
  {t:2.75,hy:-.18,hp:12,sp:18,ra:5,re:-12,rl:1,ba:5,be:-9},
  {t:3.5,hy:-.05,hp:5,sp:5,ra:-65,re:-45,rl:.85,ba:-10,be:-40},
]});
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),E=(a:number,b:number,t:number)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u);};
/** A body carried on the bier, then thrown clear: drawing offsets never move the combat capsule. */
export function bornePosition(k:Unburned,m:Motor,t:number,out:THREE.Vector3){
  const forward=V(Math.sin(k.yaw),0,Math.cos(k.yaw)),base=V(m.x,0,m.z),bed=V(k.x,2.45,k.z).addScaledVector(forward,k.form===1?-3.8:-1.1);
  const p=t<1.05?base.clone().lerp(bed,E(0,1.05,t)):t<2.55?bed:bed.clone().lerp(base,E(2.55,BORNE.impact,t));
  if(t>2.55&&t<BORNE.impact)p.y+=Math.sin(E(2.55,BORNE.impact,t)*Math.PI)*1.4;
  return out.copy(p).sub(base);
}
export function unburnedMoments(k:Unburned,m:Motor):{borne:MomentSpec;kindle:MomentSpec}{
  const local=(x:number,y:number,z:number)=>V(k.x+Math.cos(k.yaw)*x+Math.sin(k.yaw)*z,y,k.z-Math.sin(k.yaw)*x+Math.cos(k.yaw)*z);
  return {
    borne:{first:true,snap:true,letterbox:true,hero:(t,o)=>{bornePosition(k,m,t,o);},tumble:t=>t<2.55?-Math.PI/2*E(.45,1,t):-Math.PI/2*(1-E(2.55,BORNE.impact,t)),
      frame(t,eye,at){const o=bornePosition(k,m,t,V());eye.set(m.x+o.x,o.y+1.15,m.z+o.z);if(t<.75)at.copy(local(0,2.5,0));else if(t<2.55)at.copy(eye).add(V(.12,5,-.4));else{eye.copy(local(8,1.5,6));at.set(m.x+o.x,o.y+.6,m.z+o.z);at.lerp(local(0,2,-1),.3);}return t<2.55?70:54;},
      roll:t=>.1*Math.sin(t*5)+(t>2.55&&t<BORNE.impact?.35*Math.sin(E(2.55,BORNE.impact,t)*Math.PI):0),dim:t=>t>BORNE.impact&&t<BORNE.impact+.18?.35*(1-E(BORNE.impact,BORNE.impact+.18,t)):0},
    kindle:{letterbox:true,snap:true,hero(t,o){const u=E(0,.8,t)*(1-E(2.8,KINDLE.len,t));const p=local(-.7,0,1.1);o.set((p.x-m.x)*u,0,(p.z-m.z)*u);},
      frame(t,eye,at){if(t<1){eye.copy(local(-3.4,1.1,4));at.copy(local(0,1.2,0));return 46;}if(t<KINDLE.hit+.3){eye.copy(local(-2.9,1.5,2.1));at.copy(local(-.05,1.35,.15));return 48;}eye.copy(local(-6,1.8,6));at.copy(local(0,k.form===2?3:1.8,-1.5));return 54;},rate:t=>t>KINDLE.hit-.08&&t<KINDLE.hit+.22?.45:1},
  };
}
