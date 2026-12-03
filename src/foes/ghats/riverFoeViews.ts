import * as THREE from 'three';
import { MOURNER_FRAME } from '../../anim/skeletons.ts';
import type { Hazard } from '../../combat/fight.ts';
import type { Fx } from '../../render/impact.ts';
import { DEPTH } from '../../render/surface.ts';
import { FoeView, tagMat, type Bones, type Clip, type MatFactory } from '../ashfields/foeView.ts';
import { MOURNER_CLIPS } from '../ashfields/mournerView.ts';
import { Boatwright, LampWisp, WISP_CAST } from './riverFoes.ts';

export class WispView {
  readonly group = new THREE.Group();
  readonly mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 1), new THREE.MeshBasicMaterial());
  private cage = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.022, 5, 20), new THREE.MeshBasicMaterial({ color: 0x87512e }));
  private aura = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 1.16), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { power: { value: 1 } },
    vertexShader: `varying vec2 vUv;
      void main() { vUv=uv; vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.); p.xy+=position.xy; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec2 vUv; uniform float power;
      void main() { vec2 q=(vUv-.5)*vec2(2.,2.); float f=pow(max(0.,1.-length(q)),3.);
        gl_FragColor=vec4(vec3(1.,.27,.034)*f*power,1.); }`,
  }));
  deadT = -1;
  constructor(privateScene: THREE.Scene, privateFoe: LampWisp) {
    this.foe = privateFoe;
    this.group.add(this.cage, this.mesh, this.aura);
    privateScene.add(this.group);
  }
  private foe: LampWisp;
  show(visible: boolean) { this.group.visible = visible && !this.foe.dead; }
  update(dt: number, time: number, fx: Fx | null) {
    const wisp = this.foe;
    if (wisp.dead && this.deadT < 0) {
      this.deadT = 0;
      fx?.sparks.emit(this.group.position.clone(), new THREE.Vector3(0, 0.8, 0), 24, 2.5, 1, 0.55, time);
    }
    if (wisp.dead) this.deadT += dt;
    const pulse = 0.91 + 0.09 * Math.sin(time * 17 + wisp.x);
    const charge = wisp.mode === WISP_CAST ? Math.min(1, wisp.mt / 0.5) : 0;
    this.group.position.set(wisp.x, 0.95 + 0.17 * Math.sin(time * 3 + wisp.z), wisp.z);
    this.cage.rotation.set(0.78 + 0.19 * Math.sin(time * 2), 0, time * 1.5);
    this.mesh.scale.setScalar(pulse + charge * 0.48);
    this.mesh.material.color.setRGB(1.65 + charge * 0.55, 0.26 + charge * 0.45, 0.045);
    this.aura.material.uniforms.power.value = pulse * (0.65 + charge * 0.52);
  }
  dispose() {
    for (const mesh of [this.mesh, this.cage, this.aura]) mesh.geometry.dispose();
    this.cage.material.dispose();
    this.aura.material.dispose();
  }
}

const SWING_CLIP: Clip = {
  dur: 1.46,
  keys: [
    { t: 0, spine2: [8, 0, 0], 'upperArm.R': [-24, 5, -16], 'foreArm.R': [-65, 0, 0] },
    { t: 0.76, at: [0, -0.08, 0], spine2: [8, -53, 0], 'upperArm.R': [-61, 4, -40], 'foreArm.R': [-19, 0, 0] },
    { t: 0.99, at: [0, -0.08, 0.35], spine2: [19, 70, 0], 'upperArm.R': [-48, 7, -53], 'foreArm.R': [-24, 0, 0] },
    { t: 1.46, spine2: [8, 0, 0], 'upperArm.R': [-24, 5, -16], 'foreArm.R': [-65, 0, 0] },
  ],
};
const THRUST_CLIP: Clip = {
  dur: 1.68,
  keys: [
    { t: 0, 'foreArm.R': [-60, 0, 0] },
    { t: 0.92, at: [0, -0.16, -0.24], chest: [4, -34, 0], 'upperArm.R': [-45, 14, -47], 'foreArm.R': [-98, 0, 0], 'thigh.R': [-30, 0, 0] },
    { t: 1.10, at: [0, -0.2, 0.43], chest: [26, 15, 0], 'upperArm.R': [-93, 0, 0], 'foreArm.R': [-3, 0, 0], 'thigh.L': [-24, 0, 0] },
    { t: 1.68, 'foreArm.R': [-65, 0, 0] },
  ],
};

export class BoatwrightView extends FoeView {
  protected clips = { ...MOURNER_CLIPS, 'oar-sweep': SWING_CLIP, 'oar-thrust': THRUST_CLIP };
  private gear: THREE.BufferGeometry[] = [];
  private boatwright: Boatwright;
  constructor(scene: THREE.Scene, base: THREE.BufferGeometry, shadow: THREE.BufferGeometry, mat: MatFactory, foe: Boatwright) {
    super(scene, MOURNER_FRAME, base, mat, shadow, foe);
    this.boatwright = foe;
    this.mesh.scale.set(1.15, 1.12, 1.16);
    const fit = (geo: THREE.BufferGeometry, id: number, bone: string, x: number, y: number, z: number) => {
      this.gear.push(tagMat(geo, id));
      const mesh = new THREE.Mesh(geo, this.mesh.material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true; mesh.customDepthMaterial = DEPTH.still;
      this.rig.bones[this.rig.i(bone)].add(mesh);
    };
    const hat = new THREE.ConeGeometry(0.49, 0.23, 14);
    fit(hat, 28, 'head', 0, 0.18, 0.02);
    fit(new THREE.CylinderGeometry(0.043, 0.048, 2.30, 8), 24, 'hand.R', 0, -0.58, 0);
    fit(new THREE.BoxGeometry(0.32, 0.65, 0.055), 24, 'hand.R', 0, -1.67, 0);
    fit(new THREE.BoxGeometry(0.35, 0.12, 0.067), 29, 'hand.R', 0, -1.91, 0);
    fit(new THREE.TorusGeometry(0.23, 0.04, 6, 18).rotateX(1.25), 26, 'chest', 0, 0, 0.07);
  }
  protected choose(): [string, number] {
    const foe = this.boatwright;
    if (foe.attacking) return [foe.mode, foe.mt];
    if (foe.stunT > 0) return ['reel', 0.58 - foe.stunT];
    return [foe.mode === 'approach' || foe.mode === 'circle' ? 'walk' : 'idle', this.clock];
  }
  protected override adjust(pose: Bones, clip: string): Bones {
    if (clip === 'walk' || clip === 'idle') {
      pose['upperArm.R'] = [-42, 12, -17];
      pose['foreArm.R'] = [-77, 0, 0];
    }
    return pose;
  }
  dispose() { for (const geo of this.gear) geo.dispose(); }
}

/** Each visible ember travels to the same target and over the same clock as its hazard. */
export class WispFire {
  private ring = new THREE.RingGeometry(0.91, 1, 32).rotateX(-Math.PI / 2);
  private spark = new THREE.IcosahedronGeometry(0.13, 1);
  private warning = new THREE.MeshBasicMaterial({ color: 0xff8729, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide });
  private fire = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 0.93, 0.09) });
  private shots = new Map<Hazard, { origin: THREE.Vector3; mark: THREE.Mesh; embers: THREE.Mesh[] }>();
  constructor(privateScene: THREE.Scene) { this.scene = privateScene; }
  private scene: THREE.Scene;
  add(hazard: Hazard, origin: THREE.Vector3, y: number) {
    const mark = new THREE.Mesh(this.ring, this.warning);
    mark.position.set(hazard.x, y + 0.15, hazard.z);
    mark.scale.setScalar(hazard.r);
    const embers = Array.from({ length: 5 }, () => new THREE.Mesh(this.spark, this.fire));
    this.scene.add(mark, ...embers);
    this.shots.set(hazard, { origin, mark, embers });
  }
  update(hazards: readonly Hazard[]) {
    for (const [hazard, shot] of this.shots) {
      if (!hazards.includes(hazard)) { this.remove(hazard); continue; }
      shot.mark.rotation.y += 0.03;
      for (let i = 0; i < shot.embers.length; i++) {
        const ember = shot.embers[i];
        const u = THREE.MathUtils.clamp(hazard.t / hazard.delay - i * 0.054, 0, 1);
        ember.position.lerpVectors(shot.origin, shot.mark.position, u);
        ember.position.y += 0.94 * Math.sin(Math.PI * u);
        ember.scale.setScalar(1.26 - i * 0.2);
      }
    }
  }
  private remove(hazard: Hazard) {
    const shot = this.shots.get(hazard);
    if (!shot) return;
    shot.mark.removeFromParent();
    for (const ember of shot.embers) ember.removeFromParent();
    this.shots.delete(hazard);
  }
  clear() { for (const hazard of this.shots.keys()) this.remove(hazard); }
}
