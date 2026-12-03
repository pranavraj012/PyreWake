import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MOURNER_FRAME } from '../../anim/skeletons.ts';
import { DEPTH } from '../../render/surface.ts';
import { FoeView, tagMat, type Bones, type Clip, type MatFactory } from '../ashfields/foeView.ts';
import { MOURNER_CLIPS } from '../ashfields/mournerView.ts';
import { Herald, HERALD_CALL, Shrouded, SHROUD_THRUST, STREET_FIRE, TorchBearer, Wailer, WAIL, type StreetFoe } from './streetFoes.ts';

const FIRE: Clip = { dur: 2.35, keys: [
  { t: 0, spine2: [-6, 0, 0], 'upperArm.L': [-125, 0, 12], 'foreArm.L': [-26, 0, 0] },
  { t: 0.35, chest: [-13, 18, 0], 'upperArm.L': [-150, 8, 20], 'foreArm.L': [-45, 0, 0] },
  { t: 1.12, chest: [-15, 18, 0], 'upperArm.L': [-155, 8, 20] },
  { t: 1.28, at: [0, -0.12, 0.18], chest: [32, -14, 3], 'upperArm.L': [-43, 0, 8], 'foreArm.L': [-10, 0, 0] },
  { t: 1.65, chest: [29, -12, 3], 'upperArm.L': [-43, 0, 8] },
  { t: 2.35, at: [0, 0, 0], chest: [0, 0, 0], 'upperArm.L': [-110, 0, 10], 'foreArm.L': [-28, 0, 0] },
] };
const SWEEP: Clip = { dur: 1.8, keys: [
  { t: 0, chest: [0, 0, 0], 'upperArm.L': [-65, 0, 30], 'foreArm.L': [-35, 0, 0] },
  { t: 0.3, hips: [0, 22, 0], chest: [-8, 45, 0], 'upperArm.L': [-55, 24, 65] },
  { t: 0.9, chest: [-8, 45, 0], 'upperArm.L': [-55, 24, 65] },
  { t: 1.05, hips: [0, -25, 0], chest: [8, -60, 5], 'upperArm.L': [-60, -25, -20] },
  { t: 1.8, hips: [0, 0, 0], chest: [0, 0, 0], 'upperArm.L': [-90, 0, 15] },
] };
const CRY: Clip = { dur: 1.8, keys: [
  { t: 0, at: [0, -0.08, 0], head: [25, 0, 0], 'upperArm.L': [-48, 0, 18], 'upperArm.R': [-48, 0, -18] },
  { t: 0.4, at: [0, 0.03, 0], spine2: [-14, 0, 0], head: [-26, 0, 0], 'upperArm.L': [-80, 0, 70], 'upperArm.R': [-80, 0, -70] },
  { t: 1.35, at: [0, 0.09, 0], spine2: [-22, 0, 0], head: [-35, 0, 0], 'upperArm.L': [-95, 0, 75], 'upperArm.R': [-95, 0, -75] },
  { t: 1.5, at: [0, -0.04, 0], head: [8, 0, 0], 'upperArm.L': [-55, 0, 40], 'upperArm.R': [-55, 0, -40] },
  { t: 1.8, at: [0, 0, 0], spine2: [4, 0, 0], head: [12, 0, 0] },
] };
const THRUST: Clip = { dur: 2.9, keys: [
  { t: 0, chest: [4, 0, 0], 'upperArm.L': [-50, 0, 0], 'upperArm.R': [-50, 0, 0] },
  { t: 0.4, at: [0, -0.08, -0.18], chest: [-13, 0, 0], 'foreArm.L': [-90, 0, 0], 'foreArm.R': [-90, 0, 0] },
  { t: 1.03, at: [0, -0.1, -0.2], chest: [-13, 0, 0] },
  { t: 1.15, at: [0, -0.14, 0.44], chest: [35, 0, 0], 'upperArm.L': [-90, 0, 0], 'upperArm.R': [-90, 0, 0], 'foreArm.L': [-5, 0, 0], 'foreArm.R': [-5, 0, 0] },
  { t: 2.2, at: [0, -0.14, 0.3], chest: [31, 0, 0], head: [15, 0, 0] },
  { t: 2.9, at: [0, 0, 0], chest: [4, 0, 0], 'upperArm.L': [-50, 0, 0], 'upperArm.R': [-50, 0, 0] },
] };
const CALL: Clip = { dur: 3.3, keys: [
  { t: 0, at: [0, 0, 0], spine2: [-8, 0, 0], 'upperArm.L': [-55, 0, 20], 'foreArm.L': [-75, 0, 0] },
  { t: 0.4, at: [0, 0.12, 0], head: [-20, 0, 0], 'upperArm.L': [-155, 0, 10], 'foreArm.L': [-8, 0, 0], 'upperArm.R': [-80, 0, -65] },
  { t: 1.35, at: [0, 0.12, 0], head: [-20, 0, 0], 'upperArm.L': [-155, 0, 10] },
  { t: 1.5, at: [0, -0.18, 0.15], chest: [25, 0, 0], 'upperArm.L': [-35, 0, 10], 'foreArm.L': [-55, 0, 0], 'upperArm.R': [-100, 0, -10] },
  { t: 2.5, at: [0, -0.12, 0.15], chest: [20, 0, 0], 'upperArm.L': [-35, 0, 10] },
  { t: 3.3, at: [0, 0, 0], chest: [0, 0, 0], 'upperArm.L': [-55, 0, 20], 'foreArm.L': [-75, 0, 0] },
] };

/** The four street silhouettes share a skeleton, but have their own props, posture and tells. */
export class StreetFoeView extends FoeView {
  protected clips: Record<string, Clip> = { ...MOURNER_CLIPS, [STREET_FIRE]: FIRE, 'torch-sweep': SWEEP,
    [WAIL]: CRY, 'wailer-shove': THRUST, [SHROUD_THRUST]: THRUST, [HERALD_CALL]: CALL, 'herald-sweep': { ...SWEEP, dur: 2.2 } };
  private foe: StreetFoe;
  private props = new THREE.Group();
  private attachments: { group: THREE.Group; bone: string; turn?: boolean }[] = [];
  private owned: THREE.BufferGeometry[] = [];
  private flame?: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private banner?: THREE.Mesh;

  constructor(scene: THREE.Scene, body: THREE.BufferGeometry, lo: THREE.BufferGeometry, mat: MatFactory, foe: StreetFoe) {
    super(scene, MOURNER_FRAME, body, mat, lo, foe); this.foe = foe;
    this.group.add(this.props);
    const shape = (g: THREE.BufferGeometry, id: number, x: number, y: number, z: number) => tagMat(g.translate(x, y, z), id);
    const joined = (shapes: THREE.BufferGeometry[], group: THREE.Group) => {
      // primitives have different UV channels; only the surface's position/normal/material data are needed.
      for (const g of shapes) g.deleteAttribute('uv');
      const g = mergeGeometries(shapes); for (const s of shapes) s.dispose();
      this.owned.push(g); const mesh = new THREE.Mesh(g, this.mesh.material); mesh.castShadow = true; mesh.customDepthMaterial = DEPTH.still; group.add(mesh); return mesh;
    };
    const attach = (bone: string, turn = true) => { const group = new THREE.Group(); this.props.add(group); this.attachments.push({ group, bone, turn }); return group; };
    if (foe instanceof TorchBearer) {
      const held = attach('hand.L', false);
      joined([shape(new THREE.CylinderGeometry(0.045, 0.06, 1.7, 7), 19, 0, 0.38, 0), shape(new THREE.CylinderGeometry(0.14, 0.10, 0.36, 8), 12, 0, 1.16, 0)], held);
      this.flame = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 1.3), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { time: { value: 0 } },
        vertexShader: 'varying vec2 uv0; void main(){uv0=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy;gl_Position=projectionMatrix*p;}',
        fragmentShader: 'varying vec2 uv0;uniform float time;void main(){vec2 q=uv0;float sway=sin(q.y*12.-time*9.)*.07*q.y;float a=pow(max(0.,1.-abs(q.x-.5+sway)/(max(.02,(1.-q.y)*.4))),1.4)*sin(q.y*3.14159);gl_FragColor=vec4(mix(vec3(2.4,.25,.025),vec3(3.6,1.8,.4),1.-q.y),a);}',
      }));
      this.flame.position.y = 1.72; held.add(this.flame);
      joined([shape(new THREE.CylinderGeometry(0.37, 0.5, 0.72, 10, 1, true), 6, 0, -0.2, 0)], attach('chest'));
    } else if (foe instanceof Wailer) {
      const hood = attach('head');
      joined([shape(new THREE.ConeGeometry(0.24, 0.75, 7), 34, -0.19, 0.30, -0.1), shape(new THREE.ConeGeometry(0.24, 0.75, 7), 34, 0.19, 0.30, -0.1)], hood);
      joined([shape(new THREE.CylinderGeometry(0.34, 0.52, 1.2, 10, 1, true), 52, 0, -0.35, -0.06)], attach('chest'));
    } else if (foe instanceof Shrouded) {
      joined([shape(new THREE.CylinderGeometry(0.43, 0.59, 1.3, 12, 1, true, -Math.PI / 2, Math.PI), 33, 0, -0.36, 0.08),
        shape(new THREE.BoxGeometry(0.15, 1.2, 0.08), 34, 0, -0.35, -0.38),
        shape(new THREE.TorusGeometry(0.45, 0.035, 5, 16).rotateX(Math.PI / 2), 11, 0, -0.12, 0)], attach('chest'));
    } else {
      const held = attach('hand.L', false);
      joined([shape(new THREE.CylinderGeometry(0.055, 0.07, 3.15, 8), 41, 0, 0.8, 0), shape(new THREE.BoxGeometry(1.9, 0.085, 0.08), 45, 0.63, 2.18, 0),
        shape(new THREE.ConeGeometry(0.14, 0.4, 6), 37, 0, 2.6, 0)], held);
      const flag = tagMat(new THREE.BoxGeometry(1.45, 1.95, 0.03).translate(0.66, 1.17, 0), 6); this.owned.push(flag);
      this.banner = new THREE.Mesh(flag, this.mesh.material); held.add(this.banner);
      joined([shape(new THREE.CylinderGeometry(0.38, 0.56, 1.22, 10, 1, true), 52, 0, -0.35, -0.07)], attach('chest'));
      this.group.scale.setScalar(1.18);
    }
  }
  protected choose(): [string, number] {
    const f = this.foe;
    if (f.stunT > 0) return ['reel', f.spec.stagger - f.stunT];
    if (f.attack) return [f.mode, f.mt];
    return [f.mode === 'approach' || f.mode === 'circle' ? 'walk' : 'idle', this.clock];
  }
  protected override adjust(p: Bones, clip: string): Bones {
    if (clip !== 'walk' && clip !== 'idle') return p;
    const breath = Math.sin(this.clock * 1.8) * 2;
    if (this.foe instanceof TorchBearer) { p['upperArm.L'] = [-115 + breath, 0, 12]; p['foreArm.L'] = [-24, 0, 0]; p.head = [-8, 0, 6]; }
    else if (this.foe instanceof Wailer) { p.spine2 = [-7, 0, 0]; p.head = [-14 + breath, 0, 0]; p['upperArm.L'] = [-42, 0, 32]; p['upperArm.R'] = [-42, 0, -32]; }
    else if (this.foe instanceof Shrouded) { p.spine2 = [2, 0, 0]; p.head = [13, 0, 0]; p['upperArm.L'] = [-43, 0, -8]; p['upperArm.R'] = [-43, 0, 8]; p['foreArm.L'] = [-65, 0, 0]; p['foreArm.R'] = [-65, 0, 0]; }
    else { p.spine2 = [-10, 0, 0]; p.head = [-7, 0, 0]; p['upperArm.L'] = [-50, 0, 15]; p['foreArm.L'] = [-70, 0, 0]; }
    return p;
  }
  protected override place(dt: number) {
    super.place(dt);
    this.props.visible = !this.foe.dead;
    for (const a of this.attachments) { const i = this.rig.i(a.bone); a.group.position.copy(this.rig.pos[i]); if (a.turn) a.group.quaternion.copy(this.rig.rot[i]); }
    if (this.flame) this.flame.material.uniforms.time.value = this.clock;
    if (this.banner) this.banner.rotation.z = Math.sin(this.clock * 2.1) * 0.045;
  }
  dispose() {
    for (const g of this.owned) g.dispose();
    this.flame?.geometry.dispose(); this.flame?.material.dispose();
  }
}
