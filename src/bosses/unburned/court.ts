import * as THREE from 'three';
import { loadGeo, loadJson, type TexSet } from '../../render/assets.ts';
import { surface, DEPTH, FOG } from '../../render/surface.ts';
import { makeAsh, makeFires, makeSmoke } from '../../render/ambient.ts';
import { Ruin } from '../../arena/ruin.ts';
import type { Prop } from '../../arena/props.ts';
import type { Tier } from '../../core/quality.ts';
import { tag } from './geometry.ts';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
/** An open cremation square. The long pale processional road is kept clear for every tell. */
export async function buildUnburnedCourt(tex:TexSet,tier:Tier){
  const group=new THREE.Group(),ph=tier.name==='phone';
  const names=['stele','pillar0','pillar1','pillar2','steleBits','pillar0Bits','pillar1Bits','pillar2Bits','shard0','shard1','pyre'];
  const gs=await Promise.all(names.map(n=>loadGeo(n))),G=Object.fromEntries(names.map((n,i)=>[n,gs[i]]));
  const xs=await Promise.all(names.slice(0,4).map(n=>loadGeo(n,'.xs'))),info=await Promise.all(names.slice(4,8).map(n=>loadJson(n)));
  const stone=surface(tex,tier,{world:true,ash:.58,scars:true}),wood=surface(tex,tier,{world:true,ash:.18});
  const mesh=(g:THREE.BufferGeometry,mat=stone,cast=true)=>{const m=new THREE.Mesh(g,mat);m.castShadow=cast;m.receiveShadow=true;m.customDepthMaterial=DEPTH.still;group.add(m);return m;};
  const inst=(g:THREE.BufferGeometry,list:THREE.Matrix4[],mat=stone)=>{const m=new THREE.InstancedMesh(g,mat,list.length);list.forEach((a,i)=>m.setMatrixAt(i,a));m.castShadow=!ph;m.receiveShadow=true;m.customDepthMaterial=DEPTH.inst;m.frustumCulled=false;group.add(m);return m;};
  const M=(x:number,y:number,z:number,yaw=0,sx=1,sy=1,sz=1)=>new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromAxisAngle(V(0,1,0),yaw),V(sx,sy,sz));
  mesh(tag(new THREE.PlaneGeometry(170,170).rotateX(-Math.PI/2).translate(0,-.055,0),21),stone,false);
  const slabs:THREE.Matrix4[]=[];for(let x=-8;x<=8;x++)for(let z=-10;z<=10;z++)slabs.push(M(x*2.08,-.09+Math.sin(x*4+z)*.012,z*2.1,Math.sin(x*5+z)*.005,1,.75,1));
  inst(tag(new THREE.BoxGeometry(2.04,.18,2.06),16),slabs);
  const props:Prop[]=Array.from({length:6},(_,i)=>{const a=(i+.5)/6*Math.PI*2;return{id:i,kind:'pillar',shape:i%3,x:Math.sin(a)*17.4,z:Math.cos(a)*17.4,r:.7,yaw:a,h:[6.3,4.4,2.6][i%3],hp:5,max:5,broken:false};});
  const ruin=new Ruin({stele:G.stele,steleXs:xs[0],pillars:[G.pillar0,G.pillar1,G.pillar2],pillarsXs:xs.slice(1),bits:gs.slice(4,8),info,shards:gs.slice(8,10),stone,loose:wood,depth:DEPTH,tier},props);group.add(ruin.group);
  // This is the widened end of the Burning Street, enclosed by inhabited-scale
  // architecture. Every new solid-looking piece stands outside the 18 m arena.
  const masonry=surface(tex,tier,{world:true,ash:.18,wet:.025});
  const fabric=surface(tex,tier,{world:true,ash:.16,side:THREE.DoubleSide});
  const batches=new Map<number,THREE.Matrix4[]>(),banners:THREE.Matrix4[]=[],namesCloth:THREE.Matrix4[]=[];
  const put=(id:number,x:number,y:number,z:number,sx:number,sy:number,sz:number,yaw=0,roll=0)=>{
    const a=new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,yaw,roll,'YXZ')),V(sx,sy,sz));
    const list=batches.get(id)??[];list.push(a);batches.set(id,list);
  };
  const windowFires:THREE.Vector3[]=[],roofSmoke:THREE.Vector3[]=[];
  const standard=(x:number,z:number,yaw=0)=>{
    put(19,x,4,z,.13,8,.13);put(45,x,7.8,z,2.1,.09,.09,yaw);
    banners.push(M(x,5.9,z,yaw,1.7,3.7,1));namesCloth.push(M(x,5.9,z+.025,yaw,.13,3.25,1));
  };
  // Local facade coordinates: x runs along the frontage and positive z faces the square.
  const house=(x:number,z:number,yaw:number,width:number,height:number,seed:number)=>{
    const local=(id:number,u:number,y:number,v:number,sx:number,sy:number,sz:number)=>{
      put(id,x+Math.cos(yaw)*u+Math.sin(yaw)*v,y,z-Math.sin(yaw)*u+Math.cos(yaw)*v,sx,sy,sz,yaw);
    };
    local(36,0,height/2,-3,width,height,6);
    local(16,0,.35,.1,width+.3,.7,.45);
    // Deep charcoal shutters, framed doorways and irregular upper windows.
    for(const u of [-width*.29,width*.29]){
      local(19,u,1.8,.07,width*.30,3.2,.16);
      for(const edge of [-1,1])local(16,u+edge*width*.165,1.8,.16,.18,3.6,.30);
      local(16,u,3.55,.16,width*.36,.22,.32);
      local(19,u,6.0,.08,width*.23,1.9,.18);
      local(16,u,7.05,.18,width*.29,.20,.36);
      local(45,u,6,.21,.08,1.9,.12);
      if(seed%3!==0){const v=.38;windowFires.push(V(x+Math.cos(yaw)*u+Math.sin(yaw)*v,5.2,z-Math.sin(yaw)*u+Math.cos(yaw)*v));}
    }
    // Projecting balcony with a real floor, balusters and rails, above combat headroom.
    local(19,0,4.05,.8,width+.5,.22,1.8);
    local(19,0,5.25,1.63,width+.45,.11,.11);
    for(let u=-width/2;u<=width/2;u+=.72)local(45,u,4.65,1.63,.075,1.15,.075);
    local(16,0,height+.05,-2.6,width+.55,.4,6.8);
    local(19,0,height+.38,-2.6,width+.7,.23,7.0);
    for(const u of [-width*.43,width*.43])local(19,u,height*.5,.22,.22,height+.5,.24);
    // Faded market canvas remains below the balcony; its outer edge is uneven.
    local(48,0,3.25,.78,width*.82,.12,1.6);
    if(seed%2===0)roofSmoke.push(V(x, height*.8,z-2));
  };
  for(const side of [-1,1]){
    for(let i=0;i<7;i++){
      const z=-24+i*8.1,h=8.4+(i*7%5)*.85;
      house(side*23.8,z,-side*Math.PI/2,7.6,h,i+(side===1?2:0));
      // A second roof line prevents the city from ending at the first wall.
      put(19,side*(34+i%2*3),h*.7,z-2,8,h*1.4,9);
      put(36,side*(42+i%3*2),h*.9,z-4,6,h*1.8,8);
      if(i%2===0)standard(side*21.2,z-2,-side*Math.PI/2);
    }
    for(let i=0;i<2;i++)house(side*(12.7+i*9),-27.5,0,8.6,10.7+i*2,5+i);
    // The entrance road recedes behind the player rather than dropping into a void.
    for(let i=0;i<4;i++)house(side*9.5,36+i*8.5,-side*Math.PI/2,8,8.5+i*1.1,8+i);
    put(16,side*6.6,.10,47,.42,.22,48);
    standard(side*6.5,26);
  }
  for(let z=24;z<72;z+=2.1)for(let x=-3;x<=3;x++)put(16,x*1.85,-.06,z,1.80,.12,2.04);
  // Broad masonry arch: individually set radial stones over deep jambs. No square lintel.
  for(const side of [-1,1]){
    put(36,side*7,3,-26.5,1.8,6,3.4);
    put(16,side*7,.38,-26.5,2.6,.76,4.0);
    put(16,side*7,5.9,-26.5,2.25,.38,3.8);
    standard(side*9.2,-24.8);
    house(side*11,-44,0,8,13,11);
  }
  for(let i=0;i<23;i++){
    const a=(i+.5)/23*Math.PI;
    put(i%4===0?16:36,Math.cos(a)*7,6+Math.sin(a)*7,-26.5,1.04,1.8,3.4,0,a-Math.PI/2);
    put(16,Math.cos(a)*8.0,6+Math.sin(a)*8.0,-26.5,1.15,.25,3.7,0,a-Math.PI/2);
  }
  put(16,0,13.1,-26.35,1.2,2.0,3.8);
  // Narrow processional track continues through the arch, into a darker street.
  for(let z=-24;z>-65;z-=2.1)for(let x=-3;x<=3;x++)put(16,x*1.85,-.065,z,1.8,.12,2.04);
  for(const side of [-1,1])for(let i=0;i<3;i++)put(19,side*(15+i*5),8+i*2,-53-i*5,8,16+i*4,10);
  for(const [id,list]of batches)inst(tag(new THREE.BoxGeometry(),id),list,masonry);
  const redBanners=inst(tag(new THREE.PlaneGeometry(),6),banners,fabric);
  inst(tag(new THREE.PlaneGeometry(),52),namesCloth,fabric);
  redBanners.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const flagPose=new THREE.Object3D();
  const windowFlames=makeFires(windowFires,ph?1:2,.66,.10),citySmoke=makeSmoke(roofSmoke);
  group.add(windowFlames,citySmoke);
  // Six warm fires frame the cold ash lane; none is a combat hazard.
  const fires=[V(-16,.3,-13),V(16,.3,-13),V(-17,.3,1),V(17,.3,1),V(-15,.3,14),V(15,.3,14)];
  inst(G.pyre,fires.map((p,i)=>M(p.x,0,p.z,i*.7)),wood);
  const flames=makeFires(fires,ph?3:5,1.15),smoke=makeSmoke(fires.map(p=>p.clone().add(V(0,1,0))));group.add(flames,smoke,makeAsh(tier));
  const lights=fires.slice(0,tier.lights).map(()=>{const l=new THREE.PointLight(0xff8d47,40,20,1.8);group.add(l);return l;});
  let heat=0;const warmth=(v:number)=>{heat=v;(flames.material as THREE.ShaderMaterial).uniforms.uGain.value=.75+v*.6;fires.forEach((p,i)=>FOG.uGlowP.value[i].set(p.x,1.3,p.z,.004+v*.003));};warmth(0);
  return {group,ruin,warmth,breach(_x:number,_z:number,_r:number,_n:number){},tear(_x:number,_z:number,_r:number,_n:number){},update(t:number,focus:THREE.Vector3){
    const near=fires.slice().sort((a,b)=>a.distanceToSquared(focus)-b.distanceToSquared(focus));lights.forEach((l,i)=>{l.position.copy(near[i]).y+=1;l.intensity=(36+heat*24)*(1+.08*Math.sin(t*7+i));});
    banners.forEach((rest,i)=>{rest.decompose(flagPose.position,flagPose.quaternion,flagPose.scale);flagPose.rotateZ(Math.sin(t*1.25+i*2.1)*.035);flagPose.updateMatrix();redBanners.setMatrixAt(i,flagPose.matrix);});redBanners.instanceMatrix.needsUpdate=true;
  }};
}
export type UnburnedCourt=Awaited<ReturnType<typeof buildUnburnedCourt>>;
