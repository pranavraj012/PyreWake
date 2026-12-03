import { describe,it,expect } from 'vitest';
import * as THREE from 'three';
import { makeUnburnedGeometry } from '../src/bosses/unburned/geometry.ts';
import { UnburnedView } from '../src/bosses/unburned/unburnedView.ts';
import { Unburned,BORNE,KINDLE } from '../src/bosses/unburned/unburned.ts';
import { bornePosition,unburnedMoments,KINDLE_CLIP } from '../src/bosses/unburned/unburnedMoments.ts';
import { Motor } from '../src/player/motor.ts';
describe('Unburned procedural presentation',()=>{
  for(const phone of [true,false])it(`builds complete finite geometry and articulated views (${phone?'phone':'desktop'})`,()=>{
    const geo=makeUnburnedGeometry(phone),s=new Unburned(),scene=new THREE.Scene(),mat=new THREE.MeshBasicMaterial();
    for(const g of Object.values(geo)){expect(g).toBeInstanceOf(THREE.BufferGeometry);expect(g.attributes.aInfo.count).toBe(g.attributes.position.count);expect(Array.from(g.attributes.position.array).every(Number.isFinite)).toBe(true);}
    for(const form of [1,2] as const){s.form=form;const v=new UnburnedView(scene,s,form,geo,mat,mat);for(const mode of ['idle','pallSweep','standardThrust','march','layBier','frameFall','stamp','kindle']){s.set(mode);s.mt=1.1;v.update(1/60,0,2,2);expect(v.mark('head',new THREE.Vector3()).y).toBeGreaterThan(1.3);expect(v.mark('cleaver',new THREE.Vector3()).toArray().every(Number.isFinite)).toBe(true);}v.show(false);expect(v.group.visible).toBe(false);v.show(true);expect(v.group.visible).toBe(true);}
    let tris=0,draws=0;scene.children[0].traverse(o=>{if(o instanceof THREE.Mesh){draws++;tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o instanceof THREE.InstancedMesh?o.count:1);}});
    if(phone){expect(tris).toBeLessThan(35000);expect(draws).toBeLessThan(25);}
  });
  it('carries the hero onto the bier then returns the drawing to the released capsule',()=>{const s=new Unburned(),m=new Motor();m.revive(0,-.7,Math.PI);const p=bornePosition(s,m,1.5,new THREE.Vector3());expect(p.y).toBeGreaterThan(2);expect(m.z+p.z).toBeLessThan(s.z);expect(bornePosition(s,m,BORNE.len,new THREE.Vector3()).length()).toBeCloseTo(0);});
  it('holds an authored contact pose at the actual kindle damage beat',()=>{expect(KINDLE_CLIP.dur).toBe(KINDLE.len);const s=new Unburned(),m=new Motor(),spec=unburnedMoments(s,m);for(const moment of [spec.borne,spec.kindle])for(const t of [0,1,2.35,3.6,4.65]){const eye=new THREE.Vector3(),at=new THREE.Vector3();expect(moment.frame(t,eye,at)).toBeGreaterThan(30);expect(eye.distanceTo(at)).toBeGreaterThan(.1);}});
  it('lays the visible burden on the exact marked circle captured by the cue',()=>{const s=new Unburned(),g=makeUnburnedGeometry(true),v=new UnburnedView(new THREE.Scene(),s,1,g,new THREE.MeshBasicMaterial(),new THREE.MeshBasicMaterial());s.set('layBier');s.step(.41,3,5);s.step(1.19,-8,2);v.update(0,-8,2,1.6);const center=v.bier.localToWorld(new THREE.Vector3(0,3.1,0));expect(s.mark).toEqual({x:3,z:5});expect(center.x).toBeCloseTo(3);expect(center.z).toBeCloseTo(5);expect(center.y).toBeLessThan(.5);});
  it('rests the entire funeral bier level on the ground for the final cremation',()=>{const s=new Unburned(),g=makeUnburnedGeometry(true),v=new UnburnedView(new THREE.Scene(),s,2,g,new THREE.MeshBasicMaterial(),new THREE.MeshBasicMaterial());s.form=2;s.set('kneel');s.mt=1.2;v.reveal=0;v.collapse=.9;v.update(0,0,0,12);const foot=v.bier.localToWorld(new THREE.Vector3(0,0,0)),head=v.bier.localToWorld(new THREE.Vector3(0,6.3,0)),bounds=new THREE.Box3().setFromObject(v.bier);expect(foot.y).toBeCloseTo(.2);expect(head.y).toBeCloseTo(foot.y);expect(bounds.min.y).toBeGreaterThan(0);expect(bounds.max.y).toBeLessThan(1.3);});
});
