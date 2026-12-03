import * as THREE from 'three';
import type { Director } from '../../game/director.ts';
import type { Fight } from '../../combat/fight.ts';
import type { Hud } from '../../ui/hud.ts';
import type { Unburned } from './unburned.ts';
import { sound } from '../../audio/sound.ts';
import { UNBURNED_CALLS } from './unburnedScript.ts';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
export class UnburnedDirector{
  onStage:((kind:'borne'|'kindle')=>void)|null=null;onFree:(()=>void)|null=null;onKindle:(()=>void)|null=null;
  private dir:Director;private f:Fight;private hud:Hud;private dustT=0;private taught=false;
  constructor(dir:Director,f:Fight,hud:Hud){this.dir=dir;this.f=f;this.hud=hud;dir.moods={procession:'unburned',lastProcession:'procession'};
    dir.ambient=()=>{sound.bed('windLow',.4);sound.bed('fireBed',.2);sound.bed('clothBed',.24);};
    dir.extra=(e,t)=>{const k=f.boss as Unburned,p=V(e.x??k.x,1,e.z??k.z),fx=dir.fx;
      if(e.e==='borne'||e.e==='kindle'){this.onStage?.(e.e);sound.play('clothB',{gain:.9,wet:.5});sound.duck(.4,3);if(e.e==='borne')hud.callout(UNBURNED_CALLS.borne);}
      if(e.e==='unburnedFree')this.onFree?.();
      if(e.e==='unbound'){hud.callout(UNBURNED_CALLS.open);sound.play('tear',{gain:.9});fx.sparks.emit(p,V(0,.4,0),30,2,1.2,.2,t);}
      if(e.e==='borneImpact'){sound.play('boom',{gain:.9});sound.play('crackStone',{gain:.7});fx.puffs.emit(p.setY(.1),22,3,1.2,t);dir.cam.trauma=.9;dir.court.ruin.scar(0,p.x,p.z,1.5);}
      if(e.e==='kindleHit'){this.onKindle?.();sound.play('fireRun',{gain:1,wet:.5});sound.play('tear',{gain:.8});hud.callout(UNBURNED_CALLS.kindle);fx.bursts.add('flare',p,4,.5,t);fx.sparks.emit(p,V(0,1,0),70,5,1.8,-.5,t);dir.cam.trauma=.55;
        for(let i=0;i<10;i++){const side=i%2?1:-1,row=Math.floor(i/2),x=side*1.4,z=k.form===1?-2.8-row: -.25;const q=V(k.x+Math.cos(k.yaw)*x+Math.sin(k.yaw)*z,k.form===1?2.3:1+row*1.15,k.z-Math.sin(k.yaw)*x+Math.cos(k.yaw)*z);fx.bursts.add('fire',q,1.4,.8,t+row*.09);fx.sparks.emit(q,V(0,1,0),5,2,1.2,-.5,t+row*.09);}
      }
    };
    // Wood and ash, rather than unrelated fire columns, accompany the ground tells.
    dir.zoneFx=(z,t)=>{const fx=dir.fx;
      if(z.shape==='line'){for(let i=0;i<8;i++){const d=(i+.5)/8*(z.len??10),p=V(z.x+Math.sin(z.yaw)*d,.12,z.z+Math.cos(z.yaw)*d);fx.puffs.emit(p,2,1.6,1,t+i*.025);}}
      else{fx.bursts.add('ground',V(z.x,.06,z.z),z.r*2,.5,t,0,.65,.55,.4);fx.puffs.emit(V(z.x,.1,z.z),15,3,1.3,t);}
      sound.play('creak',{gain:.7,rate:.8});sound.play('thud',{gain:.9,wet:.5});dir.cam.trauma=Math.max(dir.cam.trauma,.4);return true;
    };
  }
  reset(){this.dustT=0;this.taught=false;}
  teach(){this.hud.say(UNBURNED_CALLS.goal,5,'place',UNBURNED_CALLS.sub);}
  step(dt:number,t:number){const k=this.f.boss as Unburned;if(k.mode==='rebind'&&!this.taught){this.taught=true;this.hud.callout(UNBURNED_CALLS.rebind);}if(k.speed>.2&&(this.dustT-=dt)<0){this.dustT=.24;this.dir.fx.puffs.emit(V(k.x,.1,k.z-1),2,1.2,.7,t);}}
}
