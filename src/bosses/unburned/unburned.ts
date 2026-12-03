import type { Boss } from '../../boss/boss.ts';
import type { Strike } from '../../boss/strike.ts';
import type { Fight, FightEvent } from '../../combat/fight.ts';
import { MOVE_LENGTH, REBIND_MOVES, UNBURNED_ATTACKS } from './moves.ts';

export const BORNE = { impact:3.55, len:4.65, damage:38 } as const;
export const KINDLE = { hit:2.35, len:4.1, damage:520, window:4 } as const;
export const COURT_RADIUS = 18;
const wrap=(a:number)=>a-Math.round(a/(Math.PI*2))*Math.PI*2;
const smooth=(a:number,b:number,t:number)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u);};
/** The only combat body is the leader. All followers are choreography, not hidden enemies. */
export class Unburned implements Boss {
  x=0;z=-4;y=0;yaw=0;vx=0;vz=0;speed=0;mode='idle';mt=0;prev=0;burst=0;r=1.05;form:1|2=1;rate=1;pace=1;serial=0;
  cues:Strike[]=[];live:Strike[]=[];ended:string|null=null;armed=true;crawling=false;ht=0;th=0;dir=0;mark={x:0,z:0};
  staging:'borne'|'kindle'|null=null;reward:'kindle'|null=null;stage=0;rewardLeft=0;grabbedOnce=false;
  private rebindHits=0;private rewarded=new Set<number>();private stagePrev=0;private delivering=false;private pending:FightEvent[]=[];
  private origin={x:0,z:0};private travel=0;private release={x:0,z:0};
  get hx(){return this.x;}get hz(){return this.z;}get hr(){return this.r;}
  get hanging(){return false;}get airborne(){return false;}
  get strikes(){return this.staging||this.reward?[]:UNBURNED_ATTACKS[this.mode]??[];}
  get committed(){return !!this.strikes.length&&this.mt<this.strikes[0].t[1];}
  get helpless(){return ['kneel','fall','reel','reel2','rebind','kindle'].includes(this.mode);}
  get attacking(){return this.strikes.length>0;}
  get vulnerable(){return (!this.staging||this.delivering)&&!['die','rise'].includes(this.mode);}
  get dmgMul(){return this.mode==='rebind'?1.25:1;}
  get hp():[number,number]{return [4600,4400];}
  get reelMode(){return this.form===1?'reel':'reel2';}get kneelMode(){return 'kneel';}get downMode(){return 'fall';}get dieMode(){return 'die';}
  get reeling(){return this.mode==='reel'||this.mode==='reel2';}get holdKneel(){return 1.6;}get holdDie(){return 6.4;}
  forcesGrab(){return !this.grabbedOnce;}
  set(mode:string,rate=1){this.mode=mode;this.mt=this.prev=0;this.rate=rate;this.serial++;this.y=0;this.travel=0;this.origin={x:this.x,z:this.z};if(mode==='rebind')this.rebindHits=0;}
  reset(){if(this.form===1){this.grabbedOnce=false;this.rewarded.clear();}else this.rewarded.delete(2);this.staging=this.reward=null;this.stage=this.stagePrev=this.rewardLeft=0;this.rebindHits=0;this.pending=[];this.delivering=false;this.y=0;this.cues=[];this.live=[];}
  break(){if(!this.staging){this.reward=null;this.rewardLeft=0;this.set(this.reelMode);}}
  turn(step:number,to:number){const d=wrap(to-this.yaw);this.yaw+=Math.max(-step,Math.min(step,d));return d;}
  covers(s:Strike,px:number,pz:number,r=.3){const dx=px-this.x,dz=pz-this.z,fw=dx*Math.sin(this.yaw)+dz*Math.cos(this.yaw),side=dx*Math.cos(this.yaw)-dz*Math.sin(this.yaw);if(s.box)return fw>-.4&&fw<s.box[0]+r&&Math.abs(side)<s.box[1]+r;if(s.arc)return Math.hypot(dx,dz)<s.arc[0]+r&&Math.abs(Math.atan2(side,fw))*180/Math.PI<s.arc[1];return false;}
  step(dt:number,px:number,pz:number){
    this.pace=1;
    this.ended=null;this.cues=[];this.live=[];this.speed=this.vx=this.vz=0;
    if(this.staging||this.reward)return;
    // Authored cue windows are stable under every temper. The brain changes rests, never tells.
    this.prev=this.mt;this.mt+=dt;const strikes=this.strikes;
    this.cues=strikes.filter(s=>s.cue>this.prev&&s.cue<=this.mt);this.live=strikes.filter(s=>this.mt>=s.t[0]&&this.prev<=s.t[1]);
    if(this.mode==='layBier'&&this.cues.length)this.mark={x:px,z:pz};
    const dx=px-this.x,dz=pz-this.z,dist=Math.hypot(dx,dz),face=Math.atan2(dx,dz);
    if(this.mode==='advance'){this.turn(dt*1.8,face);this.speed=dist>3.1?(this.form===1?2.2:1.75):0;this.vx=Math.sin(this.yaw)*this.speed;this.vz=Math.cos(this.yaw)*this.speed;this.x+=this.vx*dt;this.z+=this.vz*dt;}
    else if(this.mode==='idle')this.turn(dt*1.2,face);
    else if(strikes.length&&this.mt<strikes[0].cue)this.turn(dt*2,face);
    if(this.mode==='march'||this.mode==='lastMarch'){
      const contact=strikes[0].t[0],want=(this.form===1?7.2:8.5)*smooth(contact,contact+.8,this.mt),d=want-this.travel;this.travel=want;
      this.x+=Math.sin(this.yaw)*d;this.z+=Math.cos(this.yaw)*d;this.speed=d/Math.max(dt,.0001);this.vx=Math.sin(this.yaw)*this.speed;this.vz=Math.cos(this.yaw)*this.speed;
    }
    const radius=Math.hypot(this.x,this.z);if(radius>14){this.x*=14/radius;this.z*=14/radius;}
    const duration=MOVE_LENGTH[this.mode]??(this.reeling?1.2:this.mode==='kneel'?2.4:this.mode==='rebind'?(this.form===1?2.2:2.4):this.mode==='rise'?2.6:Infinity);
    if(this.mt>=duration){const old=this.mode;this.set(REBIND_MOVES.has(old)?'rebind':'idle');this.ended=old;}
  }
  struck(f:Fight,kind:'blade'|'fire'){
    if(f.bossHp<=0||!['r1','r2'].includes(f.phase)){this.reward=null;this.rewardLeft=0;return;}
    if(this.mode!=='rebind'||this.rewarded.has(this.form)||this.staging)return;
    this.rebindHits+=kind==='fire'?2:1;
    if(this.rebindHits>=3){this.reward='kindle';this.rewardLeft=KINDLE.window;f.hazards.length=0;f.brain.broken();f.raise({k:'b',e:'unbound',x:this.x,z:this.z});}
  }
  seize(_kind:string,f:Fight){
    if(this.staging||f.m.dead)return;this.grabbedOnce=true;f.brain.seen.add('bearLiving');this.startStage('borne',f);f.raise({k:'b',e:'borne',x:this.x,z:this.z});
  }
  acceptReward(kind:string,f:Fight){if(kind!=='kindle'||this.reward!=='kindle'||this.rewardLeft<=0||this.staging||f.m.dead||f.bossHp<=0||!['r1','r2'].includes(f.phase))return false;this.rewarded.add(this.form);this.startStage('kindle',f);f.raise({k:'b',e:'kindle',x:this.x,z:this.z});return true;}
  private startStage(kind:'borne'|'kindle',f:Fight){
    this.reward=null;this.rewardLeft=0;this.staging=kind;this.stage=this.stagePrev=0;this.set(kind);this.pending=[];
    f.hazards.length=0;f.shots.length=0;f.m.interrupt();f.invuln=Math.max(f.invuln,.2);
    const sx=Math.sin(this.yaw),sz=Math.cos(this.yaw);this.release={x:this.x+sx*3.3,z:this.z+sz*3.3};
    f.m.x=this.release.x;f.m.z=this.release.z;f.m.yaw=wrap(this.yaw+Math.PI);
  }
  tick(f:Fight,dt:number){
    if(this.reward){if(f.bossHp<=0||!['r1','r2'].includes(f.phase)){this.reward=null;this.rewardLeft=0;return;}this.rewardLeft=Math.max(0,this.rewardLeft-dt);if(this.rewardLeft===0){this.reward=null;this.set('idle');}return;}
    if(!this.staging)return;
    const kind=this.staging;this.stagePrev=this.stage;this.stage+=dt;const cross=(at:number)=>this.stagePrev<at&&this.stage>=at;
    const m=f.m;m.x=this.release.x;m.z=this.release.z;m.y=0;m.vx=m.vz=m.speed=0;f.invuln=Math.max(f.invuln,.2);
    if(kind==='borne'&&cross(BORNE.impact)){f.invuln=0;f.strikePlayer(BORNE.damage,true,this.yaw,'bearLiving');f.raise({k:'b',e:'borneImpact',x:m.x,z:m.z});}
    if(kind==='kindle'&&cross(KINDLE.hit)){
      this.delivering=true;f.damage(KINDLE.damage,2,false,0,'fire');this.delivering=false;
      this.pending=f.ev.filter(e=>e.k==='half'||e.k==='finish');f.ev=f.ev.filter(e=>e.k!=='half'&&e.k!=='finish');
      f.raise({k:'b',e:'kindleHit',x:this.x,z:this.z});
    }
    if(this.stage>=(kind==='borne'?BORNE.len:KINDLE.len)){
      this.staging=null;if(f.phase==='r1'||f.phase==='r2')this.set('idle');
      if(!m.dead)m.revive(this.release.x,this.release.z,wrap(this.yaw+Math.PI));f.invuln=1.2;
      for(const e of this.pending)f.raise(e);this.pending=[];f.raise({k:'b',e:'unburnedFree',x:m.x,z:m.z});
    }
  }
}
