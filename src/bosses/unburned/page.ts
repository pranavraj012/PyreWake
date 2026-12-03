import * as THREE from 'three';
import type { Ctx } from '../../core/boot.ts';
import { fightPage,type BuildKit,type Parts,type WireKit,type Wired,type FightPageSpec } from '../../game/fightPage.ts';
import { FOG,RIM } from '../../render/surface.ts';
import { SUN } from '../../render/sky.ts';
import { Offer,offerSpec } from '../../game/moment.ts';
import { Unburned } from './unburned.ts';
import { UnburnedBrain } from './brain.ts';
import { makeUnburnedGeometry } from './geometry.ts';
import { UnburnedView } from './unburnedView.ts';
import { buildUnburnedCourt,type UnburnedCourt } from './court.ts';
import { UnburnedIntro,UnburnedTurn,UnburnedEnding } from './unburnedScenes.ts';
import { UnburnedDirector } from './unburnedDirector.ts';
import { unburnedMoments,KINDLE_CLIP } from './unburnedMoments.ts';
import { UNBURNED_NAMES,UNBURNED_WORDS } from './unburnedScript.ts';
import { unburnedTheatre } from './theatre.ts';
interface UnburnedParts extends Parts{sim:Unburned;arena:UnburnedCourt;views:[UnburnedView,UnburnedView]}
async function build(k:BuildKit):Promise<UnburnedParts>{
  const {c,tex,surf}=k,arena=await buildUnburnedCourt(tex,c.tier);c.scene.add(arena.group);
  const sim=new Unburned(),brain=new UnburnedBrain(),g=makeUnburnedGeometry(c.tier.name==='phone');
  const views=([1,2] as const).map(form=>{const body=surf({ash:.03}),crowd=surf({ash:.12,side:THREE.DoubleSide}),v=new UnburnedView(c.scene,sim,form,g,body,crowd);
    const bodyFx=surf({ash:.03,fx:{dis:v.dissolve,flash:v.flash,at:v.flashAt,wounds:v.wounds,ember:v.ember}}),crowdFx=surf({ash:.12,side:THREE.DoubleSide,fx:{dis:v.dissolve,flash:{value:new THREE.Vector4()},at:v.flashAt,ember:v.ember}});
    v.group.traverse(o=>{if(o instanceof THREE.Mesh)o.material=o.material===body?bodyFx:crowdFx;});body.dispose();crowd.dispose();return v;
  }) as [UnburnedView,UnburnedView];views[1].show(false);
  c.moonDir.set(-.3,.8,-.4).normalize();c.moon.position.copy(c.moonDir).multiplyScalar(55);c.moon.color.setRGB(.72,.82,1);c.moon.intensity=2.25;
  c.hemi.color.setRGB(.52,.62,.78);c.hemi.groundColor.setRGB(.17,.095,.06);c.hemi.intensity=.64;c.kick.color.setRGB(1,.49,.23);c.kick.intensity=1.15;
  FOG.uMoonDir.value.copy(c.moonDir);FOG.uFogCol.value.setRGB(.022,.028,.037);FOG.uFogMoon.value.setRGB(.085,.1,.13);FOG.uFogP.value.x=.0048;FOG.uFogP.value.y=.018;FOG.uGlowC.value.setRGB(1,.39,.12);RIM.value.set(.48,.62,.8,.22);SUN.value=0;c.post.exposure.value=1.5;c.post.shaft.value.set(.3,.36,.48);
  return{sim,brain,arena,views};
}
function wire(k:WireKit<UnburnedParts>):Wired{
  const {parts,fight,m,pv,hud,fx,dir,moment,qte,follow,c,menuOpen}=k,{sim,views,arena}=parts;
  m.arena=18;
  const ud=new UnburnedDirector(dir,fight,hud),kit={f:fight,pv,views,arena,fx,hud},intro=new UnburnedIntro(kit),turn=new UnburnedTurn(kit),ending=new UnburnedEnding(kit);
  const specs=unburnedMoments(sim,m);let staged:typeof sim.staging=null;
  const offer=new Offer(moment,offerSpec(m,()=>({x:sim.x,y:1.55,z:sim.z})),(_kind,secs)=>qte.show('attack','Give them fire',secs,c.input.lastDevice));
  const stage=(kind:'borne'|'kindle')=>{if(staged===kind)return;staged=kind;specs.borne.first=true;moment.start(specs[kind]);if(kind==='kindle')m.beginClip(KINDLE_CLIP);};
  const free=()=>{if(staged){moment.stop();staged=null;pv.offset.set(0,0,0);pv.tumble=0;follow.snap(m,sim);}};
  ud.onStage=stage;ud.onFree=free;ud.onKindle=()=>{views[sim.form-1].fire=1;};
  const clean=()=>{offer.reset();qte.hide();moment.reset();staged=null;pv.offset.set(0,0,0);pv.tumble=0;pv.group.visible=true;for(const v of views){v.settle();v.dissolve.value=0;}ud.reset();arena.warmth(sim.form===2?.65:0);};
  return{
    intro,turn,ending,
    before(dt,t,ev0,walk){let ev=ev0,mx=walk.x,mz=walk.z;if(menuOpen()){ev=[];mx=mz=0;}
      else if(intro.active){if(intro.t>.6&&ev.some(e=>!e.up))intro.skip();else intro.step(dt,t);ev=[];mx=mz=0;}
      if(turn.active&&ev.some(e=>!e.up))turn.skip();if(ending.active&&!ending.over&&ev.some(e=>!e.up))ending.skip();
      offer.step(dt,sim.reward,sim.rewardLeft,!!sim.staging);qte.step(dt);
      if(qte.on&&ev.some(e=>e.a==='attack'&&!e.up)&&sim.acceptReward('kindle',fight)){qte.accept();stage('kindle');}
      if(moment.active){ev=[];mx=mz=0;}return{ev,mx,mz};
    },
    after(){if(sim.staging)stage(sim.staging);else if(staged)free();if(sim.staging==='borne')specs.borne.first=sim.stage<2.55;if(sim.staging==='kindle'){if(m.clip?.name!==KINDLE_CLIP.name)m.beginClip(KINDLE_CLIP);m.t=sim.stage;}pv.tumble=moment.hero(sim.stage,pv.offset);
      if(c.Q.has('still')){const at=(window as unknown as {__freezeAt?:number}).__freezeAt;if(at!==undefined&&sim.mt>=at)sim.mt=sim.prev=at;}
    },
    tick(sd,dt,t){turn.step(dt,t);ending.step(dt,t);ud.step(sd,t);dir.mono=turn.mono;},
    end(){ending.compose();},blocker:()=>({x:sim.x,z:sim.z,r:sim.r}),clock:()=>sim.staging?sim.stage:sim.mt,
    reset:clean,begin(){clean();ud.teach();},toMenu(){clean();intro.rest();},turnEnd(){clean();ud.teach();},round2(){clean();arena.warmth(.65);},theatreReset:clean,
    tap(){},decay:()=>menuOpen()||intro.active||turn.active||ending.active,
    camera(cam,ms,t){if(moment.active&&moment.camera(cam,Math.min(ms/1000,.05),sim.staging?sim.stage:sim.mt,t))return true;if(turn.active){turn.camera(cam,t);return true;}if(ending.active){ending.camera(cam,t);return true;}if(intro.active){intro.camera(cam,t);return true;}return false;},
    followTarget:()=>({x:sim.x,z:sim.z,solid:true,h:sim.form===2?3.2:2}),
    frame(cam,ms){moment.settle(cam,Math.min(ms/1000,.05));document.body.classList.toggle('letter',moment.letterbox);pv.group.visible=pv.eye.mesh.visible=pv.blade.mesh.visible=!moment.hideHero;},debug:()=>({__ud:ud,__unburnedViews:views,__unburnedCourt:arena}),
  };
}
export const unburnedSpec:FightPageSpec<UnburnedParts>={bossId:'unburned',status:'Following the procession',heroAsh:{skin:.08,held:.08},names:UNBURNED_NAMES,words:UNBURNED_WORDS,moment:unburnedTheatre,score:{r1:'unburned',r2:'procession'},beaten:8,shots:{main:[[5,2.5,10],[0,2,-5],50],wide:[[12,5,13],[0,2,-6],54],boss:[[4,2,2],[0,2,-5],48],face:[[.8,2.5,-1.5],[0,2.45,-4],36],side:[[10,3,-5],[0,2,-6],52],burden:[[8,3,4],[0,3.2,-5],54]},build,wire};
export async function bootUnburned(c:Ctx){await fightPage(c,unburnedSpec);}
