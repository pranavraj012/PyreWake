import type { Boss, BossBrain } from '../../boss/boss.ts';
import type { Unburned } from './unburned.ts';
/** A procession plants before striking, then gathers its bearers before moving again. */
export class UnburnedBrain implements BossBrain {
  temper=1;seen=new Set<string>();style='procession';began:string|null=null;
  private wait=1.4;private elapsed=0;private recent:string[]=[];private cursor=0;private easing=0;
  reset(form:1|2){this.wait=1.4;this.elapsed=0;this.recent=[];this.cursor=0;this.style=form===1?'procession':'lastProcession';this.began=null;this.easing=0;}
  struck(_k:Boss,_dmg:number){return false;}broken(){this.wait=1.1;}drop(_k:Boss){this.wait=1.1;}hurt(_t:number){this.easing=1.2;}
  step(dt:number,b:Boss,px:number,pz:number,_hits:number,frac:number){
    const k=b as Unburned;this.began=null;this.elapsed+=dt;if(k.staging||k.reward)return;
    if(k.ended){this.wait=Math.max(this.wait,.9+this.easing+(this.temper===0?.3:0));this.easing=0;}
    if(!['idle','advance'].includes(k.mode))return;
    this.wait-=dt;const dist=Math.hypot(px-k.x,pz-k.z),face=Math.atan2(px-k.x,pz-k.z);
    if(this.wait>0){if(k.mode!=='idle')k.set('idle');return;}
    const forced=!k.grabbedOnce&&this.elapsed>=20;
    if(dist>(forced?6.5:12)){if(k.mode!=='advance')k.set('advance');return;}
    if(Math.abs(k.turn(dt*2.6,face))>.25)return;
    let choices=k.form===1?(dist<3.5?['pallSweep','shoulder','march','standardThrust']:['layBier','march','standardThrust','bearLiving']):(dist<4.5?['ropeWheel','stamp','nameboard','lastMarch']:['frameFall','lastMarch','stamp','bearLiving']);
    choices=choices.filter(n=>n!==this.recent.at(-1)&&!(n==='bearLiving'&&dist>7));
    const next=forced?'bearLiving':choices[(this.cursor++)%choices.length];
    k.set(next);this.seen.add(next);this.recent.push(next);this.recent=this.recent.slice(-2);this.began=this.style;
    this.wait=frac<.3?.9:1.1;
  }
}
