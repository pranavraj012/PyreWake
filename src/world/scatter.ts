// Set dressing, instanced and culled per instance: one model's copies in a reach are two instanced meshes (the full model near the hero, the model's own
// lo beyond), and each frame only the instances that can be seen are written (inside the camera's frustum, or inside the sun's shadow frustum for the
// copies that cast). Draws stay at two a model however many copies there are; triangles follow what is on screen. Generic: it knows no model by name.
import * as THREE from 'three';

export interface ScatterItem { x: number; y: number; z: number; yaw: number; s: number }
export interface ScatterOpt {
  /** Copies within this distance (m) of the hero use the full model; beyond it the lo (when there is one). */
  hiDist: number;
  /** A copy is full within hiK times its radius of the hero, but not less than hiMin m and not more than hiDist: a small thing goes lo sooner. */
  hiK: number; hiMin: number;
  /** A copy is not drawn beyond cullK times its radius, but not before cullMin m (and never beyond cullDist). */
  cullK?: number; cullMin?: number;
  /** Copies beyond this distance (m) from the hero are not drawn at all. */
  cullDist: number;
  /** The full copies cast shadows (the lo never do). */
  cast: boolean;
  depth?: THREE.Material;
}

const INV = new THREE.Matrix4(), F = new THREE.Frustum(), FS = new THREE.Frustum(), M4 = new THREE.Matrix4(), SP = new THREE.Sphere();

export class Scatter {
  readonly hi: THREE.InstancedMesh;
  readonly lo: THREE.InstancedMesh | null;
  private m: Float32Array; private cx: Float32Array; private cz: Float32Array; private cy: Float32Array; private r: Float32Array;
  private hd: Float32Array; private cd: Float32Array; private n: number; private key = ''; private o: ScatterOpt;
  constructor(parent: THREE.Object3D, name: string, hi: THREE.BufferGeometry, lo: THREE.BufferGeometry | undefined, mat: THREE.Material, items: ScatterItem[], o: ScatterOpt) {
    this.o = o;
    const n = this.n = items.length;
    this.hd = new Float32Array(n); this.cd = new Float32Array(n); this.m = new Float32Array(n * 16); this.cx = new Float32Array(n); this.cy = new Float32Array(n); this.cz = new Float32Array(n); this.r = new Float32Array(n);
    if (!hi.boundingSphere) hi.computeBoundingSphere();
    const bs = hi.boundingSphere!, Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), M = new THREE.Matrix4();
    items.forEach((it, i) => {
      Q.setFromAxisAngle(UP, it.yaw); M.compose(P.set(it.x, it.y, it.z), Q, S.setScalar(it.s)); M.toArray(this.m, i * 16);
      // the sphere of the copy: the model's centre turned and scaled, and its radius scaled
      const c = bs.center, ca = Math.cos(it.yaw), sa = Math.sin(it.yaw);
      this.cx[i] = it.x + (c.x * ca + c.z * sa) * it.s; this.cy[i] = it.y + c.y * it.s; this.cz[i] = it.z + (-c.x * sa + c.z * ca) * it.s; this.r[i] = bs.radius * it.s; this.hd[i] = Math.min(o.hiDist, Math.max(o.hiMin, this.r[i] * o.hiK)) ** 2; this.cd[i] = Math.min(o.cullDist, Math.max(o.cullMin ?? 0, this.r[i] * (o.cullK ?? Infinity))) ** 2;
    });
    const mk = (g: THREE.BufferGeometry, cast: boolean) => {
      const im = new THREE.InstancedMesh(g, mat, Math.max(1, n));
      im.name = name; im.frustumCulled = false; im.castShadow = cast; im.receiveShadow = true; if (o.depth) im.customDepthMaterial = o.depth; im.count = 0; parent.add(im); return im;
    };
    this.hi = mk(hi, o.cast);
    // Identical meshes with identical shadow behavior can share one instanced draw at every distance.
    this.lo = lo && (lo !== hi || o.cast) ? mk(lo, false) : null;
  }
  /** Chooses the copies to draw. `cam` is the camera, `sun` the shadow camera (its matrices as last rendered), (hx, hz) the hero. */
  update(cam: THREE.Camera, sun: THREE.Camera | null, hx: number, hz: number) {
    const e = cam.matrixWorld.elements, key = `${e[12].toFixed(1)},${e[13].toFixed(1)},${e[14].toFixed(1)},${e[8].toFixed(3)},${e[10].toFixed(3)},${hx.toFixed(1)},${hz.toFixed(1)},${cam.projectionMatrix.elements[5].toFixed(3)}`;
    if (key === this.key) return;
    this.key = key;
    F.setFromProjectionMatrix(M4.multiplyMatrices(cam.projectionMatrix, INV.copy(cam.matrixWorld).invert()));
    const useSun = !!sun && this.o.cast; if (useSun) FS.setFromProjectionMatrix(M4.multiplyMatrices(sun!.projectionMatrix, sun!.matrixWorldInverse));
    const lo = this.lo;
    let nh = 0, nl = 0; const hiA = this.hi.instanceMatrix.array as Float32Array, loA = lo ? lo.instanceMatrix.array as Float32Array : null;
    for (let i = 0; i < this.n; i++) {
      const dx = this.cx[i] - hx, dz = this.cz[i] - hz, d2 = dx * dx + dz * dz;
      if (d2 > this.cd[i]) continue;
      SP.center.set(this.cx[i], this.cy[i], this.cz[i]); SP.radius = this.r[i];
      const near = d2 < this.hd[i] || !lo;
      if (near) {
        // a full copy: seen, or in the sun's frustum (its shadow falls where the hero can see it)
        if (!F.intersectsSphere(SP) && !(useSun && FS.intersectsSphere(SP))) continue;
        hiA.set(this.m.subarray(i * 16, i * 16 + 16), nh * 16); nh++;
      } else {
        if (!F.intersectsSphere(SP)) continue;
        loA!.set(this.m.subarray(i * 16, i * 16 + 16), nl * 16); nl++;
      }
    }
    this.hi.count = nh; this.hi.visible = nh > 0; this.hi.instanceMatrix.needsUpdate = true;
    if (lo) { lo.count = nl; lo.visible = nl > 0; lo.instanceMatrix.needsUpdate = true; }
  }
  dispose() { this.hi.dispose(); this.lo?.dispose(); }
}
