import * as THREE from 'three';
import { MOURNER_FRAME } from '../../anim/skeletons.ts';
import { FoeView, tagMat, type Bones, type Clip, type MatFactory } from '../ashfields/foeView.ts';
import { MOURNER_CLIPS } from '../ashfields/mournerView.ts';
import type { TollTaker } from './tollTaker.ts';

const KNOCK: Clip = {
  dur: 1.58, keys: [
    { t: 0, at: [0, 0, 0], chest: [2, -8, 0], 'upperArm.L': [-40, -6, 4], 'foreArm.L': [-55, 0, 0] },
    { t: 0.34, at: [0, -0.09, -0.09], chest: [-12, 21, -9], 'upperArm.L': [-25, -10, 12], 'foreArm.L': [-101, 0, 0] },
    { t: 0.79, at: [0, -0.10, -0.12], chest: [-13, 25, -8], 'upperArm.L': [-22, -10, 12], 'foreArm.L': [-102, 0, 0] },
    { t: 0.94, at: [0, -0.08, 0.28], chest: [12, -16, 7], 'upperArm.L': [-79, -5, 5], 'foreArm.L': [-10, 0, 0] },
    { t: 1.58, at: [0, 0, 0], chest: [2, -8, 0], 'upperArm.L': [-40, -6, 4], 'foreArm.L': [-55, 0, 0] },
  ],
};
function piercedFare() {
  const section = [[0.024, -0.012], [0.103, -0.012], [0.115, -0.006], [0.115, 0.006],
    [0.104, 0.015], [0.094, 0.015], [0.09, 0.008], [0.024, 0.008], [0.024, -0.012]];
  return tagMat(new THREE.LatheGeometry(section.map(([r, y]) => new THREE.Vector2(r, y)), 14).rotateX(Math.PI / 2), 29);
}

export class TollTakerView extends FoeView {
  protected clips = { ...MOURNER_CLIPS, 'toll-knock': KNOCK };
  private readonly foe: TollTaker;
  private readonly shield = new THREE.Group();
  private readonly back: THREE.Mesh;
  private readonly rim: THREE.Mesh;
  private readonly coins: THREE.InstancedMesh;
  private readonly stamps: THREE.Vector3[] = [new THREE.Vector3(0, 0, 0.075)];
  private readonly stamp = new THREE.Object3D();
  private readonly hand: number;
  private burst = -1;

  constructor(scene: THREE.Scene, body: THREE.BufferGeometry, shadow: THREE.BufferGeometry, mat: MatFactory, foe: TollTaker) {
    super(scene, MOURNER_FRAME, body, mat, shadow, foe);
    this.foe = foe;
    this.hand = this.rig.i('hand.L');
    const wood = tagMat(new THREE.CylinderGeometry(0.51, 0.49, 0.068, 18).rotateX(Math.PI / 2), 24);
    this.back = new THREE.Mesh(wood, this.mesh.material);
    this.back.scale.y = 1.12;
    this.rim = new THREE.Mesh(tagMat(new THREE.TorusGeometry(0.5, 0.027, 6, 28), 12), this.mesh.material);
    this.rim.scale.y = 1.12;
    this.rim.position.z = 0.035;
    for (const [count, radius] of [[7, 0.213], [12, 0.401]]) {
      for (let i = 0; i < count; i++) {
        const a = i * Math.PI * 2 / count + radius;
        this.stamps.push(new THREE.Vector3(radius * Math.cos(a), radius * Math.sin(a) * 1.12, 0.067 - 0.042 * radius));
      }
    }
    this.coins = new THREE.InstancedMesh(piercedFare(), this.mesh.material, this.stamps.length);
    this.coins.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.coins.frustumCulled = false;
    this.shield.add(this.back, this.rim, this.coins);
    this.group.add(this.shield);
    this.arrange(0);
  }

  protected choose(): [string, number] {
    const f = this.foe;
    if (f.stunT > 0) return ['reel', f.spec.stagger - f.stunT];
    if (f.mode === 'toll-rake') return ['swipe', f.mt * 1.3 / 1.45];
    if (f.mode === 'toll-knock') return [f.mode, f.mt];
    return [f.mode === 'approach' ? 'walk' : 'idle', this.clock];
  }

  protected override adjust(p: Bones, clip: string): Bones {
    if (this.foe.shield && (clip === 'walk' || clip === 'idle')) {
      p['upperArm.L'] = [-40, -6, 4];
      p['foreArm.L'] = [-55, 0, 0];
      p.head = [2, 13, -4];
      p['foreArm.R'] = [-32, 0, -9];
    }
    return p;
  }

  protected override place(dt: number) {
    super.place(dt);
    if (this.foe.shield > 0) {
      if (this.burst >= 0) this.arrange(0);
      this.burst = -1;
      this.shield.visible = this.rim.visible = this.back.visible = true;
      this.shield.position.copy(this.rig.pos[this.hand]);
      this.shield.position.z += 0.09 - this.foe.recoil * 0.12;
      this.shield.rotation.set(-0.10 - this.foe.recoil * 0.26, 0.08, (3 - this.foe.shield) * 0.13);
    } else {
      this.burst = Math.max(0, this.burst) + dt;
      this.rim.visible = this.back.visible = false;
      this.shield.visible = this.burst < 0.82;
      if (this.shield.visible) this.arrange(this.burst);
    }
  }

  private arrange(t: number) {
    this.stamps.forEach((p, i) => {
      const angle = i * 2.4;
      this.stamp.position.copy(p);
      this.stamp.position.x += t * (p.x * 3.1 + Math.sin(angle) * 0.45);
      if (t > 0) this.stamp.position.y = Math.max(-this.shield.position.y + 0.04, p.y + t * (1.45 + p.y) - 4.9 * t * t);
      this.stamp.position.z += t * (0.7 + 0.4 * Math.cos(angle));
      this.stamp.rotation.set(t * (3 + i % 7), t * Math.sin(angle) * 8, angle);
      this.stamp.scale.setScalar((i === 0 ? 1.32 : 1) * (1 - THREE.MathUtils.smoothstep(t, 0.52, 0.82)));
      this.stamp.updateMatrix();
      this.coins.setMatrixAt(i, this.stamp.matrix);
    });
    this.coins.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.coins.dispose();
    this.coins.geometry.dispose();
    this.back.geometry.dispose();
    this.rim.geometry.dispose();
  }
}
