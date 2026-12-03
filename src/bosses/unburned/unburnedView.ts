import * as THREE from 'three';
import type { BossView } from '../../boss/view.ts';
import type { Unburned } from './unburned.ts';
import type { ProcessionGeometry } from './geometry.ts';
import { DEPTH } from '../../render/surface.ts';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),E=(a:number,b:number,t:number)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u);};
/** A single bare-faced leader, borne by an articulated, delayed wave of shrouded bodies. */
export class UnburnedView implements BossView {
  group=new THREE.Group();leader=new THREE.Group();bier=new THREE.Group();cleaver=new THREE.Group();
  flash={value:new THREE.Vector4(1,.65,.3,0)};flashAt={value:new THREE.Vector4()};dissolve={value:0};ember={value:.3};
  wounds={w:{value:Array.from({length:5},()=>new THREE.Vector4())},n:{value:Array.from({length:5},()=>V(0,1,0))}};
  shake=0;steps=0;fxFired:string[]=[];lift=0;collapse=0;fire=0;reveal=1;
  private chest=new THREE.Group();private head=new THREE.Group();private left=new THREE.Group();private right=new THREE.Group();private foreL=new THREE.Group();private foreR=new THREE.Group();
  private followers:THREE.InstancedMesh;private feet:THREE.InstancedMesh;private tethers:THREE.InstancedMesh;private standard:THREE.Mesh;private clothBase:Float32Array;private board:THREE.Mesh;private lastStep=0;private visible=true;private flinchK=0;private woundN=0;
  sim:Unburned;form:1|2;
  constructor(scene:THREE.Scene,sim:Unburned,form:1|2,g:ProcessionGeometry,mat:THREE.Material,followersMat:THREE.Material){
    this.sim=sim;this.form=form;
    const mesh=(geo:THREE.BufferGeometry,parent:THREE.Object3D,material=mat,cast=true)=>{const o=new THREE.Mesh(geo,material);o.castShadow=cast;o.receiveShadow=true;o.customDepthMaterial=DEPTH.still;parent.add(o);return o;};
    this.group.add(this.leader,this.bier);this.leader.add(this.chest);mesh(g.body,this.leader);this.chest.position.y=1.8;mesh(g.shoulder,this.chest);this.chest.add(this.head,this.left,this.right);this.head.position.y=.48;mesh(g.hood,this.head);mesh(g.eyes,this.head,mat,false);
    this.left.position.set(-.53,-.03,0);this.right.position.set(.53,-.03,0);mesh(g.arm,this.left);mesh(g.arm,this.right);this.foreL.position.y=this.foreR.position.y=-.72;this.left.add(this.foreL);this.right.add(this.foreR);mesh(g.forearm,this.foreL);mesh(g.forearm,this.foreR);this.foreR.add(this.cleaver);this.cleaver.position.set(0,-.59,0);mesh(g.staff,this.cleaver);
    mesh(g.bier,this.bier,followersMat);mesh(g.burden,this.bier,followersMat);mesh(g.rope,this.bier,followersMat,false);this.board=mesh(g.board,this.leader);this.board.position.set(0,1.2,.48);
    this.standard=mesh(g.banner.clone(),this.cleaver,followersMat,false);this.standard.position.set(0,2.2,.03);this.clothBase=Float32Array.from(this.standard.geometry.attributes.position.array);
    this.followers=new THREE.InstancedMesh(g.follower,followersMat,10);this.feet=new THREE.InstancedMesh(g.foot,followersMat,20);
    const ropeGeo=new THREE.CylinderGeometry(.026,.026,1,5),ropeInfo=new Uint8Array(ropeGeo.attributes.position.count*4);for(let i=0;i<ropeInfo.length;i+=4)ropeInfo.set([180,128,0,7],i);ropeGeo.setAttribute('aInfo',new THREE.BufferAttribute(ropeInfo,4,true));
    this.tethers=new THREE.InstancedMesh(ropeGeo,followersMat,4);this.tethers.frustumCulled=false;this.group.add(this.tethers);
    for(const o of [this.followers,this.feet]){o.castShadow=true;o.receiveShadow=true;o.customDepthMaterial=DEPTH.inst;o.frustumCulled=false;this.group.add(o);}
    scene.add(this.group);this.settle();
  }
  get x(){return this.sim.x;}get z(){return this.sim.z;}
  show(v:boolean){this.visible=v;this.group.visible=v;}
  settle(){this.flash.value.w=0;this.flinchK=0;this.lift=this.collapse=this.fire=0;this.reveal=1;this.lastStep=0;this.update(0,this.sim.x,this.sim.z+3,0);}
  flinch(_from:number,power:number){this.flinchK=Math.min(.24,power*.07);this.flash.value.w=.6;this.shake=.12;}
  wound(p:THREE.Vector3,_slash:THREE.Vector3,toward:THREE.Vector3,heat:number){const i=this.woundN++%5;this.wounds.w.value[i].set(p.x-this.sim.x,p.y,p.z-this.sim.z,heat);this.wounds.n.value[i].copy(toward);}
  hurt(out:THREE.Vector3){return out.set(this.x,1.35,this.z);}
  nearest(a:THREE.Vector3,b:THREE.Vector3,out:THREE.Vector3){const d=b.clone().sub(a),u=Math.max(0,Math.min(1,V(this.x,1.4,this.z).sub(a).dot(d)/(d.lengthSq()||1)));return out.copy(a).addScaledVector(d,u);}
  mark(m:'cleaver'|'handL'|'head',out:THREE.Vector3){const node=m==='head'?this.head:m==='handL'?this.foreL:this.cleaver;node.getWorldPosition(out);if(m==='cleaver')out.add(V(Math.sin(this.sim.yaw)*1.4,0,Math.cos(this.sim.yaw)*1.4));return out;}
  frozen(t:number){this.update(0,this.x,this.z+3,t);}
  update(dt:number,_px:number,_pz:number,t:number){
    if(!this.visible)return;const k=this.sim,mt=k.mt,mode=k.mode,stage=k.stage;
    this.flinchK*=Math.exp(-dt*8);this.shake*=Math.exp(-dt*6);this.flash.value.w*=Math.exp(-dt*8);
    this.group.position.set(k.x,k.y,k.z);this.group.rotation.y=k.yaw;
    const walk=Math.min(1,k.speed/2),step=t*(k.speed>3?6:3.2),kneel=['fall','kneel','rebind'].includes(mode)?E(0,.65,mt):0;
    const sweep=['pallSweep','ropeWheel'].includes(mode)?E(.35,1.15,mt)*(1-E(1.3,2.2,mt)):0;
    const thrust=['standardThrust','nameboard'].includes(mode)?E(.65,1.05,mt)*(1-E(1.25,2.1,mt)):0;
    const reach=mode==='bearLiving'?E(.3,1.1,mt):k.staging==='borne'?1-E(2.5,3.5,stage):0;
    const shoulder=mode==='shoulder'?E(.25,.8,mt)*(1-E(1,1.8,mt)):0;
    const br=Math.sin(t*1.2)*.025;
    this.leader.position.set(Math.sin(step)*walk*.045,br-kneel*.42-this.collapse*.8,thrust*.32);
    this.leader.scale.setScalar(this.form===1?1.08:.91);
    this.chest.rotation.set(kneel*.32+thrust*.5+shoulder*.35+this.flinchK, -.5*sweep+shoulder*.65+Math.sin(step)*walk*.045,Math.sin(step*.5)*walk*.035);
    this.head.rotation.x=-kneel*.2;this.head.rotation.y=Math.sin(t*.4)*.045;
    this.left.rotation.set(-.3-reach*1.3-kneel*.4-shoulder*1.2,0,.18+sweep*.4);this.right.rotation.set(-.35-thrust*1.5-reach*.9,2.5*sweep,-.22);
    this.foreL.rotation.x=-.9;this.foreR.rotation.x=-.8+thrust*.4;
    // Cancel the arm's resting pitch so the long crimson standard is upright,
    // then let the real attack carry it through the sweep/thrust.
    const armQ=this.chest.quaternion.clone().multiply(this.right.quaternion).multiply(this.foreR.quaternion);
    this.cleaver.quaternion.copy(armQ.invert()).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(.08+thrust*1.35,0,sweep*-1.4)));
    if(k.staging==='kindle'){this.chest.rotation.x=.55+Math.sin(stage*3)*.03;this.left.rotation.x=-1.2;this.right.rotation.x=-1.0;}
    this.board.scale.setScalar(k.reward?1+.05*Math.sin(t*5):1);this.board.position.z=.48+(mode==='nameboard'?thrust*.7:0);
    const upright=this.form===2?this.reveal:this.lift;
    this.bier.position.set(0,2-upright*1.75-this.collapse*2,-2.5+upright*1.95);
    this.bier.rotation.x=-Math.PI/2*(1-upright);
    if(mode==='frameFall')this.bier.rotation.x+=1.15*E(.6,1.6,mt)*(1-E(1.8,3.2,mt));
    if(mode==='layBier'){
      // The marked circle belongs to the captured cue position. The bearers
      // pay out four visible ropes and lower the actual burden onto that spot.
      const u=E(.45,1.6,mt)*(1-E(1.8,2.95,mt)),dx=k.mark.x-k.x,dz=k.mark.z-k.z;
      const side=dx*Math.cos(k.yaw)-dz*Math.sin(k.yaw),forward=dx*Math.sin(k.yaw)+dz*Math.cos(k.yaw);
      this.bier.position.lerp(V(side,.36,forward+3.1),u);this.bier.position.y+=Math.sin(E(.45,1.6,mt)*Math.PI)*2.4*(1-E(1.8,2.95,mt));
    }
    if(mode==='stamp')this.bier.position.y+=.7*Math.sin(E(.4,1.55,mt)*Math.PI);
    const M=new THREE.Matrix4(),q=new THREE.Quaternion();
    for(let i=0;i<10;i++){
      const side=i%2?1:-1,row=Math.floor(i/2),phase=step-row*.55+side*.2,lean=walk*Math.sin(phase)*.07;
      const recoil=this.fire*Math.max(0,Math.sin(t*7-row*.5))*.18;
      const y=-this.collapse*(.5+.08*row)+Math.sin(phase*2)*walk*.035-recoil;
      const x=side*(this.form===1?1.35:1.65+.09*row),z=-1.55-row*(this.form===1?1.12:.73);
      q.setFromEuler(new THREE.Euler(.08+lean+this.collapse*.7-recoil,side*-.08,side*.055));M.compose(V(x,y,z),q,V(1,1,1));this.followers.setMatrixAt(i,M);
      for(let foot=0;foot<2;foot++){const a=phase+foot*Math.PI;M.compose(V(x+(foot?-.14:.14),Math.max(0,Math.sin(a))*.12*walk+y,z+Math.cos(a)*.22*walk),new THREE.Quaternion(),V(1,1,1));this.feet.setMatrixAt(i*2+foot,M);}
    }
    this.followers.instanceMatrix.needsUpdate=this.feet.instanceMatrix.needsUpdate=true;
    this.tethers.visible=mode==='layBier'&&mt>.4;this.bier.updateMatrix();
    if(this.tethers.visible)for(let i=0;i<4;i++){const side=i%2?1:-1,row=Math.floor(i/2),a=V(side*1.9,1.8,-1.55-row*3.4),b=V(side*2.15,row?5.8:.4,0).applyMatrix4(this.bier.matrix),d=b.clone().sub(a);M.compose(a.clone().add(b).multiplyScalar(.5),new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.clone().normalize()),V(1,d.length(),1));this.tethers.setMatrixAt(i,M);}this.tethers.instanceMatrix.needsUpdate=true;
    const p=this.standard.geometry.attributes.position as THREE.BufferAttribute;
    for(let i=0;i<p.count;i++){const x=this.clothBase[i*3],y=this.clothBase[i*3+1],z=this.clothBase[i*3+2],loose=Math.max(0,-y/3.1);p.setXYZ(i,x+Math.sin(t*1.3+y*2)*.055*loose,y,z+Math.sin(t*1.7+y*2.5+x*4)*.16*loose);}
    p.needsUpdate=true;this.standard.geometry.computeVertexNormals();this.ember.value=.3+this.fire*2;this.fire*=Math.exp(-dt*.6);
    const stamp=Math.floor(step/Math.PI);this.steps=walk>.2&&stamp!==this.lastStep?1:0;this.lastStep=stamp;
    this.group.updateMatrixWorld(true);
  }
}
