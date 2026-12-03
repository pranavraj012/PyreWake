import * as THREE from 'three';
import type { Fight } from '../../combat/fight.ts';
import type { PlayerView } from '../../player/view.ts';
import type { Fx } from '../../render/impact.ts';
import type { Hud } from '../../ui/hud.ts';
import { Cues,Lens } from '../../game/sceneKit.ts';
import { sound } from '../../audio/sound.ts';
import type { Unburned } from './unburned.ts';
import type { UnburnedView } from './unburnedView.ts';
import type { UnburnedCourt } from './court.ts';
import { UNBURNED_NAMES,UNBURNED_INTRO,UNBURNED_TURN,UNBURNED_ENDING,speak } from './unburnedScript.ts';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),E=(a:number,b:number,t:number)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u);};
export interface UnburnedSceneKit{f:Fight;pv:PlayerView;views:[UnburnedView,UnburnedView];arena:UnburnedCourt;fx:Fx;hud:Hud}
export const INTRO_LEN=14,TURN_LEN=16,END_LEN=18;
function clearHero(k:UnburnedSceneKit){k.pv.offset.set(0,0,0);k.pv.tumble=0;k.f.sceneMove={x:0,z:0};}
export class UnburnedIntro{
  t=INTRO_LEN;onEnd:()=>void=()=>{};private c=new Cues();private lens=new Lens();
  private kit:UnburnedSceneKit; constructor(kit:UnburnedSceneKit){this.kit=kit;}
  get active(){return this.t<INTRO_LEN;}
  rest(){const {f,views}=this.kit,k=f.boss as Unburned;k.form=1;k.reset();k.x=0;k.z=-4;k.yaw=0;k.set('idle');views[0].settle();views[0].show(true);views[1].show(false);this.kit.arena.warmth(0);}
  start(){this.t=0;this.c.clear();this.lens.cut=0;this.rest();this.kit.f.m.revive(0,9,Math.PI);this.kit.pv.reset();document.body.classList.add('cine');sound.score?.set('scene');}
  stop(){this.t=INTRO_LEN;this.kit.hud.verse('');clearHero(this.kit);document.body.classList.remove('cine');}
  skip(){if(this.active&&this.t>.6){this.c.off=true;this.finish();}}
  private finish(){this.stop();this.rest();this.onEnd();}
  step(dt:number,_time:number){if(!this.active)return 0;this.t+=dt;const t=this.t,{f,hud,views}=this.kit,k=f.boss as Unburned;
    k.z=-6+2*E(0,10,t);k.speed=t<10?.25:0;k.yaw=0;
    speak(UNBURNED_INTRO,t,(at,id,g)=>this.c.at(t,at,id,g),v=>hud.verse(v));
    this.c.at(t,.1,'place',()=>{hud.say('The Unburned Court',3,'place');sound.duck(.3,4);sound.play('clothB',{gain:.65,wet:.7});});
    for(const at of [1,3,5,7,9])this.c.at(t,at,'step'+at,()=>sound.play('thud',{gain:.45,wet:.7,rate:.65}));
    this.c.at(t,10.4,'voice',()=>sound.play('kBreath',{gain:.9,wet:.65,rate:.75}));
    this.c.at(t,12.2,'title',()=>hud.say(UNBURNED_NAMES.r1,3,'title','None shall be left behind.'));
    views[0].lift=0;if(t>=INTRO_LEN)this.finish();return 0;
  }
  camera(cam:THREE.PerspectiveCamera,time:number,_base?:number){const t=this.t,k=this.kit.f.boss,L=this.lens;
    if(t<3.7)L.aim(cam,1,V(-3.3,.3,k.z+1.5-t*.22),V(-1.35,.55,k.z-2.5),45,time);
    else if(t<7.4){const u=E(3.7,7.4,t);L.aim(cam,2,V(8-u*1.5,2.1,k.z+5),V(0,1.6,k.z-3),54,time);}
    else if(t<10.4){const u=E(7.4,10.4,t);L.aim(cam,3,V(-5+u,1.15,k.z+5),V(0,2.2,k.z-1),47,time);}
    else if(t<12.2)L.aim(cam,4,V(.65,2.45,k.z+2.6),V(0,2.45,k.z),34,time);
    else L.aim(cam,5,V(8,2.4,9),V(0,2,-6),52,time);
  }
}
export class UnburnedTurn{
  t=-1;mono=0;rate=1;onEnd:()=>void=()=>{};private c=new Cues();private lens=new Lens();
  private kit:UnburnedSceneKit; constructor(kit:UnburnedSceneKit){this.kit=kit;}
  get active(){return this.t>=0;}
  start(){this.t=0;this.c.clear();this.lens.cut=0;const {f,pv}=this.kit,k=f.boss as Unburned;k.x=0;k.z=-4;k.yaw=0;k.y=0;k.set('fall');f.m.interrupt();f.m.revive(0,5,Math.PI);pv.reset();clearHero(this.kit);document.body.classList.add('cine');sound.score?.set('scene');}
  stop(){this.t=-1;this.mono=0;const {views,f}=this.kit;views[0].lift=0;views[1].reveal=1;f.boss.y=0;this.kit.hud.verse('');clearHero(this.kit);document.body.classList.remove('cine');}
  skip(){if(this.active&&this.t>.8){this.c.off=true;this.finish();}}
  private become(){const {f,views}=this.kit,k=f.boss as Unburned;k.form=2;k.x=0;k.z=-4;k.y=0;k.yaw=0;views[0].show(false);views[1].show(true);views[1].reveal=1;}
  private finish(){this.become();this.stop();this.kit.f.beginRound2();this.kit.arena.warmth(.65);this.onEnd();}
  step(dt:number,time:number){if(!this.active)return;this.t+=dt;const t=this.t,{f,hud,views,fx,arena}=this.kit,k=f.boss as Unburned;
    speak(UNBURNED_TURN,t,(at,id,g)=>this.c.at(t,at,id,g),v=>hud.verse(v));
    if(k.form===1){k.mt=k.prev=.8;views[0].lift=E(5,10,t);}
    this.c.at(t,.1,'silence',()=>{sound.duck(.15,4);sound.play('sheetFall',{gain:.7,wet:.6});});
    this.c.at(t,5,'wood',()=>sound.play('creak',{gain:1,wet:.7,rate:.65}));
    this.c.at(t,10,'raise',()=>{this.become();k.set('rise');sound.play('boom',{gain:.85});sound.play('clothB',{gain:1,wet:.6});sound.play('pRoar',{gain:.6,rate:.7,wet:.6});fx.puffs.emit(V(0,.2,-5),30,5,1.8,time);this.lens.trauma=.55;});
    this.c.at(t,13.5,'title',()=>hud.say(UNBURNED_NAMES.r2,3,'title','The burden rises.'));
    arena.warmth(.65*E(7,12,t));this.lens.trauma*=Math.exp(-dt*2);this.mono=.35*(1-E(9,12,t));
    if(t>=TURN_LEN)this.finish();
  }
  camera(cam:THREE.PerspectiveCamera,time:number){const t=this.t,L=this.lens;
    if(t<3)L.aim(cam,1,V(3,1,1),V(0,1.3,-4),43,time);
    else if(t<5)L.aim(cam,2,V(3.5,2,-7.5),V(0,2,-7),44,time);
    else if(t<13.5){
      // Hold the horizon and screen direction through the lift so the same load can be followed upright.
      const lift=E(5,10,t),rise=E(10,13.5,t);
      L.aim(cam,3,V(7.85+1.1*lift-.6*rise,1.02+.54*lift+.14*rise,5.2+1.65*lift),V(-.15,1.85+1.18*lift+.46*rise,-4.7),50+5*lift,time);
    }
    else L.aim(cam,5,V(1.5,1.5,1.2),V(0,2.6,-4.3),54,time);
  }
}
export class UnburnedEnding{
  t=-1;over=false;private c=new Cues();private lens=new Lens();
  private kit:UnburnedSceneKit; constructor(kit:UnburnedSceneKit){this.kit=kit;}
  get active(){return this.t>=0;}
  start(){this.t=0;this.over=false;this.c.clear();this.lens.cut=0;const {f,pv,views}=this.kit,k=f.boss as Unburned;k.form=2;k.x=0;k.z=-4;k.yaw=0;k.y=0;k.set('kneel');views[0].show(false);views[1].show(true);f.m.interrupt();f.m.revive(-2.8,1.5,Math.atan2(2.8,-5.5));pv.reset();clearHero(this.kit);document.body.classList.add('cine');sound.score?.set('scene');}
  stop(){this.t=-1;this.over=false;for(const v of this.kit.views){v.reveal=1;v.collapse=v.fire=0;v.dissolve.value=0;}clearHero(this.kit);this.kit.hud.verse('');document.body.classList.remove('cine');}
  skip(){if(this.active&&!this.over&&this.t>1){this.c.off=true;this.finish();}}
  private finish(){this.t=END_LEN;this.over=true;const {f,hud,views,pv}=this.kit;for(const v of views){v.dissolve.value=1;v.show(false);}f.m.interrupt();f.m.revive(-1.5,-1,Math.PI);pv.reset();clearHero(this.kit);hud.verse('');document.body.classList.remove('cine');sound.score?.set('won');hud.won(f);}
  compose(){if(!this.active)return;const v=this.kit.views[1];v.dissolve.value=this.over?1:E(11,16.8,this.t);}
  step(dt:number,time:number){if(!this.active||this.over)return;this.t+=dt;const t=this.t,{f,pv,views,hud,arena,fx}=this.kit,k=f.boss as Unburned,v=views[1];
    k.mt=k.prev=1.2;v.reveal=1-E(.5,5,t);v.collapse=E(1,5,t)*.9;v.fire=E(10,12,t);arena.warmth(.65+.35*E(10,12,t));
    speak(UNBURNED_ENDING,t,(at,id,g)=>this.c.at(t,at,id,g),w=>hud.verse(w));
    const u=E(5,8,t);f.m.x=-2.8+u*1.3;f.m.z=1.5-u*2.5;f.m.yaw=Math.atan2(-f.m.x,-4-f.m.z);f.m.speed=t>5&&t<8?1:0;
    this.c.at(t,.1,'hush',()=>{sound.duck(.05,5);sound.play('creak',{gain:.8,wet:.7,rate:.6});});
    this.c.at(t,5,'rest',()=>sound.play('sheetFall',{gain:.9,wet:.7}));
    this.c.at(t,9,'offer',()=>f.m.begin('flick'));
    this.c.at(t,10,'fire',()=>{sound.play('fireRun',{gain:1,wet:.5});sound.play('embersUp',{gain:.8});fx.bursts.add('flare',V(0,1,-4),5,.7,time);});
    if(t>10&&t<16){const p=V(Math.sin(t*11)*1.4,.35+Math.sin(t*5)**2,-5-Math.sin(t*7)**2*4);fx.bursts.add('fire',p,2.1,.6,time);fx.sparks.emit(p,V(0,1,0),3,2,1.6,-.8,time);}
    this.c.at(t,16.2,'title',()=>hud.say(UNBURNED_NAMES.won,3,'title','None were left behind.'));
    pv.offset.set(0,0,0);if(t>=END_LEN)this.finish();
  }
  camera(cam:THREE.PerspectiveCamera,time:number){const t=this.t,L=this.lens;
    if(t<5){const u=E(0,5,t);L.aim(cam,1,V(9,2.2,7),V(0,3.5-u*2,-6),54,time);}
    else if(t<9)L.aim(cam,2,V(3,1.3,.5),V(-.8,1,-4),44,time);
    else if(t<13.1){
      const u=E(9,13.1,t);
      L.aim(cam,3,V(4.9+.85*u,1.5+.77*u,1.4+.7*u),V(-.72+.46*u,.95+.22*u,-4.6),48,time);
    }
    else{const u=E(13.1,END_LEN,t);L.aim(cam,4,V(7.3+u*3.2,2.75+u*3.75,6.6+u*4.8),V(0,1.4+.65*u,-6.6),53,time);}
  }
}
