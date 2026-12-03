import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export function tag(g:THREE.BufferGeometry,id:number){const p=g.attributes.position,n=p.count,a=new Uint8Array(n*4);for(let i=0;i<n;i++)a.set([205+Math.round(24*Math.sin(p.getX(i)*11+p.getY(i)*8)*Math.cos(p.getZ(i)*7)),145,0,id],i*4);g.setAttribute('aInfo',new THREE.BufferAttribute(a,4,true));return g;}
export const join=(parts:THREE.BufferGeometry[])=>{const all=parts.map(g=>{const p=g.index?g.toNonIndexed():g;p.deleteAttribute('uv');return p;});const g=mergeGeometries(all,false)!;for(const p of all)p.dispose();return g;};
const ell=(x:number,y:number,z:number,sx:number,sy:number,sz:number,id:number,seg=12)=>tag(new THREE.SphereGeometry(1,seg,8).scale(sx,sy,sz).translate(x,y,z),id);
export const beam=(a:THREE.Vector3,b:THREE.Vector3,r:number,id=61)=>{const d=b.clone().sub(a),g=new THREE.CylinderGeometry(r,r*.94,d.length(),8);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);return tag(g,id);};
export function shroud(height:number,width:number,phone:boolean){
  const rows=phone?10:22,cols=phone?24:40,p:number[]=[],idx:number[]=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=j/rows,a=i/cols*Math.PI*2;
    const radius=width*(.64+.36*(1-u)**2)+Math.sin(a*13+u*.9)*.071*(1-u*.45)+Math.sin(a*7-u*2)*.035+Math.sin(u*33+a*3)*.009;
    p.push(Math.sin(a)*radius,height*u+(.065*Math.sin(a*9)+.04*Math.sin(a*17))*(1-u)**5,Math.cos(a)*radius*(.65+.1*u));
    if(j<rows&&i<cols){const n=j*(cols+1)+i;idx.push(n,n+cols+1,n+1,n+1,n+cols+1,n+cols+2);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();tag(g,32);
  const attr=g.attributes.aInfo as THREE.BufferAttribute;for(let i=0;i<p.length/3;i++){const y=p[i*3+1],a=Math.atan2(p[i*3],p[i*3+2]);attr.setW(i,(y<.22+.12*Math.sin(a*5)?53:32)/255);}return g;
}
/** A cloth cowl left open at the face, rising to a crooked, narrow crown. */
function cowl(phone:boolean){const p:number[]=[],idx:number[]=[],rows=phone?9:13,cols=phone?18:26;
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){const u=j/rows,a=.62+i/cols*(Math.PI*2-1.24),r=(.4*(1-u)+.045*u)+.018*Math.sin(a*11+u*4);p.push(Math.sin(a)*r+.06*u*u,-.45+u*1.07,Math.cos(a)*r*.78-.045);if(j<rows&&i<cols){const n=j*(cols+1)+i;idx.push(n,n+1,n+cols+1,n+1,n+cols+2,n+cols+1);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return tag(g,32);
}
/** Angular shoulders, a narrow waist and bound feet beneath wrinkled linen. */
function wrapped(phone:boolean){const rows=phone?18:26,cols=phone?16:24,p:number[]=[],idx:number[]=[];
  const profile=[.16,.21,.23,.25,.31,.39,.44,.36,.17,.22,.23,.1];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){const u=j/rows,a=i/cols*Math.PI*2,q=u*(profile.length-1),n=Math.min(profile.length-2,Math.floor(q)),r=profile[n]+(profile[n+1]-profile[n])*(q-n),fold=.027*Math.sin(a*11+u*5)+.016*Math.sin(u*55+a*3);p.push(Math.sin(a)*(r+fold),-1.15+u*2.65,Math.cos(a)*(r*.72+fold)+.05*Math.sin(u*3));if(j<rows&&i<cols){const n=j*(cols+1)+i;idx.push(n,n+1,n+cols+1,n+1,n+cols+2,n+cols+1);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return tag(g,32);
}
function binding(x:number,y:number,z:number,rx:number,rz:number){const pts:THREE.Vector3[]=[];for(let i=0;i<20;i++){const a=i/20*Math.PI*2;pts.push(new THREE.Vector3(x+Math.sin(a)*rx,y+.035*Math.sin(a*3),z+Math.cos(a)*rz));}return tag(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts,true),24,.032,5,true),7);}
export function makeUnburnedGeometry(phone:boolean){
  const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
  const body=shroud(1.85,.58,phone);
  const shoulder=join([shroud(.37,.68,phone).translate(0,-.26,0),ell(0,-.02,0,.55,.17,.27,32)]);
  const hood=join([cowl(phone),ell(0,-.055,.15,.19,.3,.13,43),ell(0,-.065,.26,.14,.24,.11,9),ell(0,-.11,.355,.029,.085,.045,54),ell(-.1,-.07,.31,.052,.07,.036,9),ell(.1,-.07,.31,.052,.07,.036,9),ell(0,-.24,.29,.09,.055,.07,54),beam(V(-.12,.04,.33),V(-.025,.04,.355),.027,54),beam(V(.025,.04,.355),V(.12,.04,.33),.027,54)]);
  const eyes=join([ell(-.065,.008,.36,.034,.016,.013,43,8),ell(.065,.008,.36,.034,.016,.013,43,8),ell(0,-.19,.366,.045,.018,.013,43,8),ell(-.064,.006,.372,.009,.006,.005,64,8),ell(.064,.006,.372,.009,.006,.005,64,8)]);
  const arm=join([tag(new THREE.CylinderGeometry(.14,.17,.72,10).translate(0,-.36,0),52),ell(0,-.72,0,.15,.14,.14,48)]);
  const forearm=join([tag(new THREE.CylinderGeometry(.105,.135,.65,10).translate(0,-.325,0),48),ell(0,-.67,0,.105,.16,.09,54)]);
  const follower=join([shroud(1.42,.4,phone),shroud(.3,.46,phone).translate(0,1.2,0),cowl(phone).scale(.73,.83,.8).translate(0,1.72,0),ell(0,1.69,.14,.12,.2,.075,43),binding(0,1.16,0,.35,.25),
    beam(V(-.35,1.42,0),V(-.58,1.1,.2),.075,32),beam(V(-.58,1.1,.2),V(-.6,1.85,.12),.055,48),beam(V(.35,1.42,0),V(.58,1.1,.2),.075,32),beam(V(.58,1.1,.2),V(.6,1.85,.12),.055,48)]);
  const foot=ell(0,.07,.13,.105,.09,.22,54,8);
  // The bier is authored upright about its foot. The first form lays it back above the shoulders.
  const wood:THREE.BufferGeometry[]=[];for(const x of [-2.15,2.15])wood.push(beam(V(x,0,0),V(x,6.3,0),.12));
  for(const y of [.2,1.8,3.3,4.7,6.1])wood.push(beam(V(-2.35,y,0),V(2.35,y,0),.095));
  for(const x of [-1.4,-.7,0,.7,1.4])wood.push(beam(V(x,.1,-.02),V(x,6.2,-.02),.055));
  const bier=join(wood),ropes:THREE.BufferGeometry[]=[];
  // Six wrapped bodies, laid lengthwise on the bier. Their head/shoulder/foot
  // contours keep the burden readable in silhouette when it is raised upright.
  const bundles:THREE.BufferGeometry[]=[];
  for(const x of [-1.35,0,1.35])for(const y of [1.55,4.5]){
    bundles.push(wrapped(phone).translate(x,y,.32));
    for(const dy of [-.55,.3,.68])bundles.push(binding(x,y+dy,.35,dy<0?.29:.43,dy<0?.24:.34));
  }
  const burden=join(bundles);
  for(const y of [.4,2.1,4.2,5.8])for(const side of [-1,1])ropes.push(beam(V(side*2.2,y,.1),V(0,y+.4,.16),.04,7));
  const rope=join(ropes),staff=join([beam(V(0,-1.3,0),V(0,2.3,0),.055,45),ell(0,2.4,0,.09,.22,.09,37)]);
  const board=join([tag(new THREE.BoxGeometry(.76,.6,.12),24),binding(0,0,0,.44,.39)]);
  const banner=tag(new THREE.PlaneGeometry(.9,3.1,phone?5:8,phone?16:24).translate(.45,-1.55,0),6);
  const bp=banner.attributes.position;for(let i=0;i<bp.count;i++){const u=Math.max(0,-bp.getY(i)/3.1);bp.setXYZ(i,bp.getX(i)*(1-u*.12),bp.getY(i)+.12*Math.sin(bp.getX(i)*25)*u**8,.11*Math.sin(u*13+bp.getX(i)*5));}banner.computeVertexNormals();
  return {body,shoulder,hood,eyes,arm,forearm,follower,foot,bier,burden,rope,staff,board,banner};
}
export type ProcessionGeometry=ReturnType<typeof makeUnburnedGeometry>;
