import * as THREE from 'three';
import type { Hazard } from '../../combat/fight.ts';
import type { Foe } from '../foe.ts';
import { Herald, HERALD_CALL, STREET_FIRE, Wailer } from './streetFoes.ts';
import { sound } from '../../audio/sound.ts';

const MAX_LANES = 12, MAX_GHOSTS = MAX_LANES * 3, MAX_THREADS = 16;

/** Bounded effects: actual hazard lanes, a spectral procession, and threads to healed allies. */
export class StreetFx {
  private group = new THREE.Group();
  private lanes: THREE.InstancedMesh;
  private ghosts: THREE.InstancedMesh;
  private heads: THREE.InstancedMesh;
  private scorch: THREE.InstancedMesh;
  private scars: { id: number; x: number; z: number; yaw: number; len: number; half: number; age: number }[] = [];
  private heard = new Map<Wailer, number>();
  private thread: THREE.LineSegments;
  private stamp = new THREE.Object3D();
  private linePoints = new Float32Array(MAX_THREADS * 6);
  /** The page may supply its current reach's ground height; defaults to flat streets. */
  ground: (x: number, z: number) => number = () => 0;

  constructor(scene: THREE.Scene) {
    this.lanes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xff7d36, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), MAX_LANES);
    const spectral = new THREE.MeshBasicMaterial({ color: 0xb7d1dc, transparent: true, opacity: 0.23, depthWrite: false, blending: THREE.AdditiveBlending });
    this.ghosts = new THREE.InstancedMesh(new THREE.ConeGeometry(0.44, 1.35, 8), spectral, MAX_GHOSTS);
    this.heads = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.19, 0), spectral, MAX_GHOSTS);
    this.scorch = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x251512, transparent: true, opacity: 0.65, depthWrite: false }), MAX_LANES);
    for (const mesh of [this.lanes, this.ghosts, this.heads, this.scorch]) { mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.count = 0; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(this.linePoints, 3).setUsage(THREE.DynamicDrawUsage)); geo.setDrawRange(0, 0);
    this.thread = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xbfe8e4, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.thread.frustumCulled = false;
    this.group.add(this.scorch, this.lanes, this.ghosts, this.heads, this.thread); scene.add(this.group);
  }
  step(dt: number, time: number, hazards: readonly Hazard[], foes: readonly Foe[]) {
    let lanes = 0, ghosts = 0, threads = 0;
    const o = this.stamp;
    this.scars = this.scars.filter(s => (s.age += dt) < 3);
    for (const f of this.heard.keys()) if (!foes.includes(f)) this.heard.delete(f);
    for (const h of hazards) {
      if ((h.mode !== STREET_FIRE && h.mode !== HERALD_CALL) || lanes >= MAX_LANES || h.t > h.delay + 0.8) continue;
      const sx = Math.sin(h.yaw), sz = Math.cos(h.yaw), x = h.x + sx * h.len / 2, z = h.z + sz * h.len / 2;
      const live = h.t >= h.delay && h.t < h.delay + 0.15;
      if (h.mode === STREET_FIRE && live && !this.scars.some(s => s.id === h.id)) {
        if (this.scars.length >= MAX_LANES) this.scars.shift();
        this.scars.push({ id: h.id, x, z, yaw: h.yaw, len: h.len, half: h.half, age: 0 });
      }
      const fade = h.t <= h.delay ? 0.25 + 0.45 * Math.min(1, h.t / h.delay) : live ? 1 : Math.max(0, 0.28 * (1 - (h.t - h.delay) / 0.8));
      o.position.set(x, this.ground(x, z) + 0.035, z); o.rotation.set(0, h.yaw, 0); o.scale.set(h.half * 2, 1, h.len); o.updateMatrix();
      this.lanes.setMatrixAt(lanes, o.matrix); this.lanes.setColorAt(lanes++, new THREE.Color(fade, fade * (live ? 0.6 : 0.3), fade * 0.1));
      if (h.mode !== HERALD_CALL || h.t > h.delay + 0.18) continue;
      const advance = Math.min(1, h.t / h.delay);
      for (let i = 0; i < 3 && ghosts < MAX_GHOSTS; i++) {
        const distance = Math.max(0.4, h.len * advance - i * 2.4);
        const px = h.x + sx * distance, pz = h.z + sz * distance, y = this.ground(px, pz);
        o.position.set(px, y + 0.80, pz); o.rotation.set(-0.12, h.yaw, Math.sin(time * 7 + i) * 0.04); o.scale.set(1, 1.1, 0.85); o.updateMatrix(); this.ghosts.setMatrixAt(ghosts, o.matrix);
        o.position.y = y + 1.65; o.scale.setScalar(1); o.updateMatrix(); this.heads.setMatrixAt(ghosts++, o.matrix);
      }
    }
    for (const f of foes) {
      if (!(f instanceof Wailer) || f.dead || f.healPulse <= 0) continue;
      if (this.heard.get(f) !== f.serial) { this.heard.set(f, f.serial); sound.play('heal', { x: f.x, z: f.z, gain: 0.45 }); }
      for (const target of f.healed) {
        if (threads >= MAX_THREADS || target.dead || target instanceof Herald) continue;
        const i = threads++ * 6;
        this.linePoints.set([f.x, this.ground(f.x, f.z) + 1.9, f.z, target.x, this.ground(target.x, target.z) + 1.1 + Math.sin(time * 12) * 0.07, target.z], i);
      }
    }
    this.scars.forEach((s, i) => {
      o.position.set(s.x, this.ground(s.x, s.z) + 0.022, s.z); o.rotation.set(0, s.yaw, 0); o.scale.set(s.half * 2 * (1 - s.age / 3), 1, s.len); o.updateMatrix(); this.scorch.setMatrixAt(i, o.matrix);
    });
    this.scorch.count = this.scars.length; this.scorch.instanceMatrix.needsUpdate = true;
    this.lanes.count = lanes; this.ghosts.count = this.heads.count = ghosts;
    this.lanes.instanceMatrix.needsUpdate = this.ghosts.instanceMatrix.needsUpdate = this.heads.instanceMatrix.needsUpdate = true;
    if (this.lanes.instanceColor) this.lanes.instanceColor.needsUpdate = true;
    this.thread.geometry.setDrawRange(0, threads * 2); this.thread.geometry.attributes.position.needsUpdate = true;
    this.group.visible = lanes + threads + this.scars.length > 0;
  }
  clear() { this.lanes.count = this.ghosts.count = this.heads.count = this.scorch.count = 0; this.scars = []; this.heard.clear(); this.thread.geometry.setDrawRange(0, 0); this.group.visible = false; }
  dispose() {
    this.group.removeFromParent();
    for (const mesh of [this.lanes, this.ghosts, this.heads, this.scorch]) { mesh.dispose(); mesh.geometry.dispose(); }
    (this.lanes.material as THREE.Material).dispose(); (this.ghosts.material as THREE.Material).dispose();
    (this.scorch.material as THREE.Material).dispose();
    this.thread.geometry.dispose(); (this.thread.material as THREE.Material).dispose();
  }
}
