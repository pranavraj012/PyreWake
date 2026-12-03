import * as THREE from 'three';
import { MOURNER_FRAME } from '../../anim/skeletons.ts';
import { FoeView, type Bones, type Clip, type MatFactory } from '../ashfields/foeView.ts';
import { MOURNER_CLIPS } from '../ashfields/mournerView.ts';
import { ASH_WAKE, Sleeper, SLEEPER_RISE } from './sleeper.ts';

const ASH_CLIP: Clip = {
  dur: 1.46,
  keys: [
    { t: 0, chest: [16, 0, 0], 'upperArm.L': [-5, 0, 16], 'upperArm.R': [-5, 0, -16] },
    { t: 0.77, at: [0, -0.16, 0], spine2: [49, 0, 0], 'upperArm.L': [-92, 0, 12], 'upperArm.R': [-90, 0, -12] },
    { t: 0.95, spine2: [-26, 0, 0], 'upperArm.L': [-82, 0, 64], 'upperArm.R': [-80, 0, -64] },
    { t: 1.46, chest: [16, 0, 0] },
  ],
};

export class SleeperView extends FoeView {
  protected clips = { ...MOURNER_CLIPS, [ASH_WAKE]: ASH_CLIP };
  private sleeper: Sleeper;
  constructor(scene: THREE.Scene, body: THREE.BufferGeometry, shadow: THREE.BufferGeometry, mat: MatFactory, sleeper: Sleeper) {
    super(scene, MOURNER_FRAME, body, mat, shadow, sleeper);
    this.sleeper = sleeper;
  }

  protected choose(): [string, number] {
    const f = this.sleeper;
    if (f.mode === ASH_WAKE) return [ASH_WAKE, f.mt];
    if (f.mode === 'sleeper-swipe') return ['swipe', f.mt];
    if (f.stunT > 0) return ['reel', 0.65 - f.stunT];
    return [f.mode === 'approach' ? 'walk' : 'idle', this.clock];
  }

  protected override adjust(pose: Bones, clip: string): Bones {
    if (clip === 'idle' && this.sleeper.risen < SLEEPER_RISE) {
      const laid: Bones = { head: [-9, 13, -12], 'foreArm.L': [-65, 0, 15], 'foreArm.R': [-38, 0, -11] };
      if (this.sleeper.risen < SLEEPER_RISE * 0.35) return laid;
      pose['foreArm.L'] = [-58, 0, 23];
      pose['foreArm.R'] = [-37, 0, -21];
    }
    return pose;
  }

  protected override place(dt: number) {
    super.place(dt);
    const u = this.sleeper.risen / SLEEPER_RISE;
    if (u >= 1) return;
    const reclining = 1 - u * u * (3 - 2 * u);
    this.group.rotation.x = reclining * Math.PI / 2;
    this.group.position.y += 0.58 * reclining;
    this.group.position.z -= 0.91 * reclining;
  }
}
