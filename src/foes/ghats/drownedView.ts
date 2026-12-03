import * as THREE from 'three';
import { MOURNER_FRAME } from '../../anim/skeletons.ts';
import { tagMat, FoeView, type Bones, type MatFactory } from '../ashfields/foeView.ts';
import { MOURNER_CLIPS } from '../ashfields/mournerView.ts';
import { Drowned, RISE_TIME } from './drowned.ts';

// The soaked net drags to one side and breaks into ragged strips below the knees.
function riverBody(source: THREE.BufferGeometry) {
  const geo = source.clone();
  const info = geo.getAttribute('aInfo') as THREE.BufferAttribute;
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const riverMaterials: Record<number, number> = { 52: 26, 53: 30, 54: 31, 55: 32 };
  for (let i = 0; i < pos.count; i++) {
    const id = Math.round(info.getW(i) * 255);
    if (riverMaterials[id] !== undefined) info.setW(i, riverMaterials[id] / 255);
    if (id !== 52 && id !== 53) continue;
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const hem = Math.max(0, 1 - y / 0.95);
    pos.setXYZ(i, x + hem * hem * 0.24, y + hem * 0.12 * Math.sin(x * 28 + z * 15), z - hem * hem * 0.19);
  }
  geo.computeBoundingSphere();
  return geo;
}

export class DrownedView extends FoeView {
  protected clips = MOURNER_CLIPS;
  private drowned: Drowned;
  private rope = tagMat(new THREE.TorusGeometry(0.21, 0.021, 5, 22), 26);
  private fare = tagMat(new THREE.CylinderGeometry(0.045, 0.045, 0.013, 12).rotateX(Math.PI / 2), 29);
  constructor(scene: THREE.Scene, body: THREE.BufferGeometry, shadow: THREE.BufferGeometry, material: MatFactory, drowned: Drowned) {
    super(scene, MOURNER_FRAME, riverBody(body), material, shadow, drowned);
    this.drowned = drowned;
    const chest = this.rig.bones[this.rig.i('chest')];
    for (let i = 0; i < 3; i++) {
      const coil = new THREE.Mesh(this.rope, this.mesh.material);
      coil.rotation.set(1.05, 0.18, -0.38);
      coil.position.set(0, 0.015 + i * 0.032, 0.018);
      chest.add(coil);
    }
    for (const side of [-1, 1]) {
      const coin = new THREE.Mesh(this.fare, this.mesh.material);
      coin.position.set(side * 0.061, -0.025, 0.099);
      this.rig.bones[this.rig.i('head')].add(coin);
    }
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.rope.dispose();
    this.fare.dispose();
  }
  protected height() {
    const k = this.drowned.risen / RISE_TIME;
    return -2.25 * (1 - k * k * (3 - 2 * k));
  }
  protected choose(): [string, number] {
    const d = this.drowned;
    if (d.mode === 'cling' || d.holding) return ['grab', d.holding ? 1.03 : d.mt];
    if (d.mode === 'reel') return ['reel', 0.65 - d.stunT];
    return [d.mode === 'approach' ? 'walk' : 'idle', this.clock];
  }
  protected override adjust(pose: Bones, clip: string): Bones {
    if (clip === 'idle' || clip === 'walk') {
      pose['upperArm.L'] = [-68, -18, 32];
      pose['foreArm.L'] = [-23, 0, 4];
      pose.head = [16, 10, -27];
    }
    return pose;
  }
}
