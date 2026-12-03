import * as THREE from 'three';
import type { BossView } from '../../boss/view.ts';
import type { Surf } from '../../game/fightPage.ts';
import { DEPTH, SHARED } from '../../render/surface.ts';
import { DRAW, QUENCH, type Ember } from './ember.ts';
import { TAU, UP, V, type EmberGeometry } from './geometry.ts';
import { EMBER_MOVES, ease, type Echo } from './moves.ts';

type Arm = { upper: THREE.Mesh; fore: THREE.Mesh; palm: THREE.Mesh; elbow: THREE.Vector3 };
const pulse = (a: number, b: number, c: number, d: number, t: number) => ease(a, b, t) * (1 - ease(c, d, t));

/** Thin ribbons peel upwards behind the body. The face and weapon stay clear. */
function fireMantle(phone: boolean, heat: { value: number }) {
  const g = new THREE.BufferGeometry(), p: number[] = [], uv: number[] = [], seed: number[] = [], index: number[] = [];
  const rows = phone ? 8 : 15, count = phone ? 7 : 12;
  for (let i = 0; i < count; i++) {
    const side = i % 2 ? -1 : 1, span = .32 + (i % 5) / 5;
    for (let j = 0; j <= rows; j++) for (let k = 0; k <= 1; k++) {
      const u = j / rows, w = (k - .5) * (.36 + (i % 3) * .16) * (1 - .82 * u);
      p.push(side * (span + u * (.6 + .7 * Math.sin(i * 7) ** 2)) + w, 1.62 + 3.87 * u + Math.sin(i) * .31, -.64 - .68 * u - (i % 3) * .10);
      uv.push(k, u); seed.push(i * 1.732);
    }
    for (let j = 0; j < rows; j++) {
      const a = (i * (rows + 1) + j) * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1));
  g.setIndex(index);
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { time: SHARED.uTime, heat },
    vertexShader: `uniform float time; attribute float seed; varying vec2 fUv; varying float fSeed;
      void main(){fUv=uv; fSeed=seed; vec3 p=position; p.x+=sin(time*3.3+seed+uv.y*10.)*.22*uv.y;
      p.y+=sin(time*4.1+seed+uv.y*6.)*.19*uv.y; p.z+=cos(time*2.1+uv.y*7.+seed)*.20*uv.y;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform float time,heat; varying vec2 fUv; varying float fSeed;
      void main(){float y=fUv.y; float x=abs(2.*fUv.x-1.); float f=sin(y*22.-time*7.5+fSeed)*sin(y*13.-time*4.9+fSeed);
      float a=pow(max(0.,1.-x),1.65)*smoothstep(0.,.15,y)*smoothstep(1.,.44,y+f*.19)*(.67+.33*f);
      vec3 col=mix(vec3(1.,.13,.012),vec3(1.,.54,.16),a*(1.-y));gl_FragColor=vec4(col*a*heat,1.);}`,
  });
  const mesh = new THREE.Mesh(g, material);
  mesh.renderOrder = 4;
  return mesh;
}

export class EmberView implements BossView {
  readonly sim: Ember;
  readonly form: 1 | 2;
  readonly group = new THREE.Group();
  readonly cleaver = new THREE.Group();
  readonly flash = { value: new THREE.Vector4(1, .48, .13, 0) };
  readonly flashAt = { value: new THREE.Vector4(0, 2, 0, 2.6) };
  readonly wounds = { w: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) }, n: { value: Array.from({ length: 5 }, () => V(0, 1, 0)) } };
  readonly dissolve = { value: 0 };
  readonly ember = { value: .4 };
  readonly ribbonHeat = { value: .42 };
  readonly fire = { value: 0 };
  shake = 0; steps = 0; fxFired: string[] = [];
  fold = 0;
  opening = 0;
  shellBreak = 0;
  memorySpread = 0;
  introLift = 0;
  contract = 0;
  private torso = new THREE.Group();
  private head = new THREE.Group();
  private cape = new THREE.Group();
  private readonly halo: THREE.Mesh;
  private readonly collar: THREE.Mesh;
  private readonly seal: THREE.Mesh;
  private readonly reed: THREE.Mesh;
  private readonly veil: THREE.Mesh;
  private readonly core = new THREE.Group();
  private readonly left: Arm;
  private readonly right: Arm;
  private readonly memory: Record<Echo, THREE.Mesh>;
  private readonly blades: Record<Echo | 'hook', THREE.Mesh>;
  private readonly fragments: THREE.Mesh[];
  private readonly tip = V();
  private readonly scratch = V();
  private flinchAmount = 0;
  private woundIndex = 0;
  private stride = 0;

  constructor(sim: Ember, form: 1 | 2, scene: THREE.Scene, g: EmberGeometry, surf: Surf, phone: boolean) {
    this.sim = sim;
    this.form = form;
    const fx = { dis: this.dissolve, flash: this.flash, at: this.flashAt, wounds: this.wounds, ember: this.ember };
    const body = surf({ ash: .06, fx }), cloth = surf({ ash: .18, side: THREE.DoubleSide, fx });
    const mesh = (geo: THREE.BufferGeometry, parent: THREE.Object3D, material = body, shadow = true) => {
      const object = new THREE.Mesh(geo, material);
      object.castShadow = shadow && !phone;
      object.receiveShadow = true;
      object.customDepthMaterial = DEPTH.still;
      parent.add(object);
      return object;
    };
    this.group.add(this.torso, this.cape);
    this.torso.add(this.head, this.core, this.cleaver);
    mesh(g.chest, this.torso);
    this.collar = mesh(g.collar, this.torso);
    mesh(g.ribs, this.torso, body, false);
    mesh(g.fabric, this.torso, cloth);
    mesh(g.drapes, this.cape, cloth, false);
    this.torso.add(fireMantle(phone, this.ribbonHeat));
    this.halo = mesh(form === 1 ? g.halo : g.corona, this.torso, body, false);
    this.head.position.set(0, 3.83, .12);
    mesh(form === 1 ? g.mask : g.heartMask, this.head);
    this.reed = mesh(g.reed, this.head, body, false);
    this.reed.position.set(0, .31, -.065);
    this.reed.rotation.x = -.20;
    this.veil = mesh(g.veil, this.head, cloth, false);
    this.veil.position.set(0, .081, -.14);
    this.seal = mesh(g.shell, this.core);
    mesh(g.heart, this.core, body, false).position.z = -.13;
    const arm = (): Arm => ({ upper: mesh(g.arm, this.torso), fore: mesh(g.forearm, this.torso), palm: mesh(g.hand, this.torso), elbow: V() });
    this.left = arm(); this.right = arm();
    this.blades = {
      crown: mesh(g.sword, this.cleaver), crossing: mesh(g.oar, this.cleaver), vigil: mesh(g.scythe, this.cleaver),
      procession: mesh(g.frame, this.cleaver), hook: mesh(g.hook, this.cleaver),
    };
    this.blades.vigil.rotation.x = Math.PI / 2;
    this.blades.vigil.scale.setScalar(1.13);
    this.memory = { crown: mesh(g.crown, this.torso, body, false), crossing: mesh(g.oar, this.torso, body, false),
      vigil: mesh(g.scythe, this.torso, body, false), procession: mesh(g.frame, this.torso, body, false) };
    this.fragments = Array.from({ length: form === 2 ? 6 : 0 }, () => mesh(g.shatter, this.torso, body, false));
    scene.add(this.group);
    this.settle();
  }

  get x() { return this.sim.x; }
  get z() { return this.sim.z; }
  show(visible: boolean) { this.group.visible = visible; }
  settle() {
    this.fold = this.opening = this.shellBreak = this.memorySpread = this.introLift = this.contract = this.fire.value = 0;
    this.dissolve.value = this.shake = this.steps = this.flinchAmount = this.flash.value.w = this.stride = this.woundIndex = 0;
    for (const w of this.wounds.w.value) w.set(0, 0, 0, 0);
    this.update(0, this.x, this.z + 4, 0);
  }
  frozen(t: number) { this.update(0, this.x, this.z + 4, t); }
  flinch(_from: number, power: number, at?: THREE.Vector3) {
    this.flinchAmount = Math.min(.21, power * .067);
    this.flash.value.w = .62;
    if (at) this.flashAt.value.set(at.x, at.y, at.z, 2.6);
    this.shake = .13;
  }
  wound(p: THREE.Vector3, _slash: THREE.Vector3, toward: THREE.Vector3, heat: number) {
    const i = this.woundIndex++ % 5;
    this.torso.worldToLocal(this.scratch.copy(p));
    this.wounds.w.value[i].set(this.scratch.x, this.scratch.y, this.scratch.z, heat);
    this.wounds.n.value[i].copy(toward).applyAxisAngle(UP, -this.sim.yaw);
  }
  hurt(out: THREE.Vector3) { return this.core.getWorldPosition(out); }
  nearest(a: THREE.Vector3, b: THREE.Vector3, out: THREE.Vector3) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const center = this.hurt(this.scratch);
    const u = THREE.MathUtils.clamp(((center.x - a.x) * dx + (center.y - a.y) * dy + (center.z - a.z) * dz) / (dx * dx + dy * dy + dz * dz || 1), 0, 1);
    return out.set(a.x + dx * u, a.y + dy * u, a.z + dz * u);
  }
  mark(kind: 'cleaver' | 'handL' | 'head', out: THREE.Vector3) {
    if (kind === 'handL') return this.left.palm.getWorldPosition(out);
    if (kind === 'head') return this.head.getWorldPosition(out);
    return this.cleaver.localToWorld(out.copy(this.tip));
  }

  update(dt: number, _px: number, _pz: number, time: number) {
    if (!this.group.visible) return;
    const k = this.sim, t = k.mt, stage = k.stage, mode = k.mode;
    const two = this.form === 2, motion = EMBER_MOVES[mode], strike = motion?.strike;
    const kneel = ['kneel', 'fall', 'die'].includes(mode) ? ease(0, .86, t) : 0;
    const vent = mode === 'vent' || mode === 'seal' ? Math.max(.62, ease(0, .46, t)) : 0;
    const prep = strike ? pulse(0, strike.cue + .22, strike.t[0] - .16, strike.t[0] + .06, t) : 0;
    const blow = strike ? pulse(strike.t[0] - .27, strike.t[0], strike.t[1], motion.duration - .24, t) : 0;
    const grip = mode === 'held' ? pulse(0, .82, 2.12, 2.48, stage) : 0;
    const thrower = mode === 'held' ? pulse(2.12, 2.72, DRAW.impact, DRAW.duration, stage) : 0;
    const sealPress = mode === 'seal' ? pulse(.84, QUENCH.contact, 2.26, QUENCH.duration, stage) : 0;
    const drift = Math.min(1, k.speed / 3.25), phase = time * 5.9;
    const stamp = Math.floor(phase / Math.PI);
    this.steps = drift > .4 && stamp !== this.stride ? 1 : 0;
    this.stride = stamp;
    this.flinchAmount *= Math.exp(-dt * 7);
    this.flash.value.w *= Math.exp(-dt * 9);
    this.shake *= Math.exp(-dt * 7);
    this.fire.value *= Math.exp(-dt * 1.13);
    this.group.position.set(k.x, k.y, k.z);
    this.group.rotation.y = k.yaw;
    this.group.scale.setScalar(1 - .92 * this.contract);
    const drop = Math.max(this.fold, kneel);
    this.torso.position.set(0, this.introLift - drop * .83 + .044 * Math.cos(phase * 2) * drift, .20 * drop);
    this.torso.rotation.set(.20 * drop + .17 * blow + .20 * vent + this.flinchAmount, Math.sin(phase) * drift * .06, .055 * Math.sin(phase) * drift);
    this.torso.scale.setScalar(two ? 1.06 : 1);
    this.cape.position.y = this.torso.position.y * .24;
    this.cape.scale.set(1 + .12 * drop, 1 - .24 * drop, 1 + .12 * drop);
    this.cape.rotation.set(.20 * drop - .14 * drift, -.035 * Math.sin(time * 1.9), .025 * Math.sin(phase) * drift);
    this.head.position.set(0, 3.83 - .14 * drop, .10 + .12 * drop);
    this.head.rotation.set(-.15 * prep + .25 * drop, .10 * Math.sin(time * 1.3) * (1 - blow), -.04 * prep);
    this.collar.rotation.z = .06 * prep - .08 * blow;

    const opening = Math.max(this.opening, vent);
    this.core.position.set(0, 2.52 - .14 * opening, .47 + .29 * opening);
    this.core.rotation.set(.15 * opening, 0, .029 * Math.sin(time * 3.3));
    this.core.scale.setScalar(1 + .16 * opening + .035 * Math.sin(time * 4.7));
    this.seal.visible = !two && this.shellBreak < .94;
    this.seal.rotation.x = -1.35 * this.shellBreak;
    this.seal.position.set(.8 * this.shellBreak ** 2, -.57 * this.shellBreak, .19 + .49 * this.shellBreak);
    this.halo.position.set(0, 3.95 + (two ? .58 : .12) + .32 * prep - .42 * drop, -.40 - .40 * this.memorySpread);
    this.halo.rotation.set(.15 + .24 * prep + .31 * drop, -.14 * Math.sin(time * .5), (two ? time * .27 : -.075 * Math.sin(time * .71)) + .37 * this.shellBreak);
    this.halo.scale.setScalar((two ? 1.12 : 1) * (1 + .19 * prep + .21 * this.memorySpread));
    this.ember.value = (two ? .63 : .33) + .77 * opening + .65 * this.fire.value + .21 * prep;
    this.ribbonHeat.value = Math.min(1.42, (two ? .67 : .33) + .45 * prep + .51 * opening + .65 * this.fire.value) * (1 - this.dissolve.value);

    const weapon = two ? 'hook' : k.echo;
    const right = V(1.33, 1.78 + .08 * Math.sin(time * 2.7), .06);
    const left = V(-1.10, 1.88, .27);
    let angle = weapon === 'procession' ? 0 : 1.02, pitch = -.51, twist = -.14;
    if (mode === 'crown' || mode === 'fan') {
      const s = ease(strike!.t[0] - .23, strike!.t[1], t);
      angle = 1.50 - 2.98 * s * (1 - ease(strike!.t[1] + .04, motion.duration, t));
      pitch = -.31 * prep - .24 * (1 - prep - blow);
      right.set(Math.sin(angle) * 1.01, 1.48 + (two ? .58 : .05) + .72 * prep, Math.cos(angle) * 1.18);
      left.set(-1 - .61 * prep, 2.10 + .62 * prep, .54 + .36 * blow);
      twist = .76 * prep - .39 * blow;
    } else if (mode === 'crossing') {
      pitch = -1.30 * prep + .48 * blow;
      twist = -.39 * prep;
      right.set(.62 - .45 * blow, 2.18 + .95 * prep - 1.05 * blow, .48 + .84 * blow);
      left.set(-.61 - .24 * prep, 1.89 + .22 * prep - .77 * blow, .62 + .51 * blow);
    } else if (mode === 'vigil') {
      pitch = -1.47 * prep + .43 * blow;
      angle = -.24 + .38 * prep;
      right.set(.95 + .18 * prep, 2.01 + 1.41 * prep - .57 * blow, .66 + .43 * blow);
      left.set(-1.26 + .64 * blow, 2.08 + .80 * prep - .57 * blow, .77 + .52 * blow);
    } else if (mode === 'procession') {
      right.set(.81, 1.83 + .32 * prep - .65 * blow, .56 + 1.35 * blow);
      left.copy(right).x = -.81;
      pitch = -.85 * prep + .08 * blow;
    } else if (mode === 'spindle') {
      const u = THREE.MathUtils.clamp((t - 1.36) / .85, 0, 1);
      angle = (-.7 + 1.4 * u) * (1 - ease(2.23, 3.09, t));
      right.set(Math.sin(angle) * 1.25, 2.46 + .44 * prep - .48 * blow, Math.cos(angle) * 1.25);
      left.set(-1.28, 2.52, .59 + .29 * prep);
      pitch = -.40 - .41 * prep;
    } else if (mode === 'draw' || mode === 'held') {
      left.set(-1.06 + .74 * grip + .69 * blow - .45 * thrower, 2.04 + .54 * (prep + blow) + 1.07 * grip - .60 * thrower, .43 + 1.25 * blow + .92 * grip + .56 * thrower);
      right.set(1.34 + .17 * grip, 2.11 + .64 * grip, .22);
      pitch = -.62 + .16 * grip;
    } else if (mode === 'eclipse' || vent > 0) {
      left.set(-1.10 - .83 * prep + .55 * vent, 2.12 + .91 * prep - .61 * vent, .53 + .30 * vent);
      right.set(1.10 + .83 * prep - .55 * vent, 2.12 + .91 * prep - .61 * vent, .53 + .30 * vent);
      pitch = -1.02 * prep;
    }
    left.y -= .33 * drop + .37 * sealPress;
    right.y -= .33 * drop + .37 * sealPress;
    const weaponHome = weapon === 'procession' ? V(0, right.y + .12, right.z) : right;
    this.cleaver.position.copy(weaponHome);
    this.cleaver.rotation.set(pitch, angle, twist, 'YXZ');
    this.cleaver.scale.setScalar(weapon === 'hook' && (mode === 'draw' || mode === 'held' || mode === 'vent' || mode === 'seal') ? .78 : 1);
    this.tip.set(0, 0, weapon === 'procession' ? 2.4 : weapon === 'hook' ? 2.85 : 2.7);
    this.cleaver.visible = this.memorySpread < .80 && this.fold < .98;
    for (const [name, blade] of Object.entries(this.blades)) blade.visible = name === weapon;
    this.arm(this.left, -1, left, mode === 'draw' || mode === 'held' ? .08 : -.66);
    this.arm(this.right, 1, right, -.27);
    this.arrangeMemories(time, k.echo, prep);
    this.group.updateMatrixWorld(true);
  }

  private arm(arm: Arm, side: number, palm: THREE.Vector3, rotate: number) {
    const shoulder = V(.89 * side, 3.16, -.034);
    arm.elbow.copy(shoulder).lerp(palm, .48);
    arm.elbow.x += side * .40;
    arm.elbow.y -= .27;
    this.link(arm.upper, shoulder, arm.elbow);
    this.link(arm.fore, arm.elbow, palm);
    arm.palm.position.copy(palm);
    arm.palm.rotation.set(rotate, .14 * side, -.12 * side);
  }

  private link(node: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) {
    node.position.copy(a);
    node.scale.y = this.scratch.copy(b).sub(a).length();
    node.quaternion.setFromUnitVectors(UP, this.scratch.normalize());
  }

  private arrangeMemories(time: number, current: Echo, prepare: number) {
    const { crown, crossing, vigil, procession } = this.memory;
    const outward = this.memorySpread;
    crown.visible = this.form === 1 && (current === 'crown' || outward > .05);
    this.reed.visible = this.form === 1 && current === 'crossing' && outward < .35;
    this.veil.visible = this.form === 1 && current === 'vigil' && outward < .35;
    crown.position.set(-1.78 * outward, 4.21 + .67 * outward, .04 - .54 * outward);
    crown.scale.setScalar(1 + .37 * outward);
    crown.rotation.set(.05, 0, .46 * outward);
    for (const [i, object] of [crossing, vigil, procession].entries()) {
      object.visible = this.form === 1 && outward > .06;
      const a = .10 + (i + 1) * TAU / 4 + .25 * Math.sin(time * .67);
      object.position.set(Math.sin(a) * (1.4 + 2 * outward), 3.62 + Math.cos(a) * (1.0 + .76 * outward), -.65 - .37 * outward);
      object.rotation.set(i === 1 ? .16 : -1.25, -.22 + .46 * Math.sin(a), .28 * Math.cos(a));
      object.scale.setScalar(.22 + .38 * outward);
    }
    for (let i = 0; i < this.fragments.length; i++) {
      const part = this.fragments[i], a = (i / this.fragments.length) * TAU + time * .42;
      const flare = Math.max(this.opening, prepare * .65);
      part.position.set(Math.sin(a) * (1.44 + .68 * flare) + .25 * Math.sin(i * 5), 2.93 + Math.cos(a) * (1.34 + .25 * flare), -.34 + .34 * Math.cos(a * 2) - .38 * flare);
      part.scale.setScalar(.37 + (i % 3) * .11);
      part.rotation.set(.19 + .30 * Math.cos(a), -.67 * Math.sin(a), a * -.45);
    }
    // Prime the strike pivot before the next camera mark reads it.
    this.head.updateMatrix();
  }
}
