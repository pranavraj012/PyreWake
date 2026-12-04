import * as THREE from 'three';
import { settings } from '../../core/settings.ts';

const TAU = 2 * Math.PI;
const noise = (i: number) => { const n = Math.sin(i * 91.713 + 0.637) * 43758.5453; return n - Math.floor(n); };

/** A practical lamp reflection and a shared particle pool for the three story scenes. */
export class RiverSceneEffects {
  private reflection: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private particles: THREE.InstancedMesh<THREE.OctahedronGeometry, THREE.MeshBasicMaterial>;
  private lamp: THREE.PointLight | null;
  private pivot = new THREE.Object3D();
  private color = new THREE.Color();
  private capacity: number;
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(group: THREE.Group, phone: boolean) {
    this.capacity = phone ? 30 : 88;
    const reflection = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uGain: { value: 0 } },
      vertexShader: `varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec2 vUv; uniform float uTime, uGain;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float wash = max(0.0, 1.0 - abs(p.y));
          float dx = p.x + 0.10 * sin(p.y * 23.0 + uTime * 3.1) + 0.035 * cos(p.y * 70.0 - uTime * 2.0);
          float pool = exp(-8.0 * dx * dx) * wash * wash;
          float chop = 0.58 + 0.42 * cos(p.y * 56.0 + uTime * 4.0 + sin(p.x * 7.0));
          float edge = 1.0 - smoothstep(0.66, 1.0, abs(p.x));
          gl_FragColor = vec4(vec3(1.0, 0.43, 0.10) * pool * edge * chop * uGain, 1.0);
        }`,
    });
    this.reflection = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI * 0.5), reflection);
    this.reflection.renderOrder = 4;
    this.particles = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({ color: 0x9e9e9e, fog: false }), this.capacity);
    this.particles.setColorAt(0, this.color.setRGB(1, 1, 1));
    this.particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particles.frustumCulled = false;
    this.lamp = phone ? null : new THREE.PointLight(0xff9a4b, 0, 12, 2);
    group.add(this.reflection, this.particles);
    if (this.lamp) group.add(this.lamp);
    this.clear();
  }

  light(at: THREE.Vector3, eye: THREE.Vector3, level: number, time: number, strength: number, spread = 1) {
    this.reflection.visible = strength > 0.01;
    if (!this.reflection.visible) {
      if (this.lamp) this.lamp.intensity = 0;
      return;
    }
    const pulse = this.reduced || !settings.flash ? 1 : 0.94 + 0.06 * Math.sin(time * 8.4);
    const angle = Math.atan2(eye.x - at.x, eye.z - at.z);
    this.reflection.position.set(at.x + Math.sin(angle) * spread * 0.75, level + 0.009, at.z + Math.cos(angle) * spread * 0.75);
    this.reflection.rotation.y = angle;
    this.reflection.scale.set(2 * spread, 1, 6.1 * spread);
    this.reflection.material.uniforms.uTime.value = time;
    this.reflection.material.uniforms.uGain.value = strength * pulse * (settings.flash ? 0.78 : 0.42);
    if (this.lamp) { this.lamp.position.copy(at); this.lamp.intensity = strength * pulse * 29; }
  }

  scatter(kind: 'spray' | 'souls' | 'coins', x: number, z: number, level: number, progress: number) {
    if (progress < 0 || progress >= 1) { this.particles.count = 0; return; }
    const swirl = kind === 'coins', floating = kind === 'souls';
    const count = Math.floor(this.capacity * (this.reduced ? 0.55 : kind === 'spray' ? 1 : 0.8));
    let visible = 0;
    for (let i = 0; i < count; i++) {
      const phase = noise(i + 23), delay = phase * (swirl ? 0.3 : 0.42);
      const age = (progress - delay) / (1 - delay);
      if (age <= 0 || age >= 1) continue;
      const angle = phase * TAU + (swirl ? age * 5.7 : floating ? age * 0.65 : 0);
      const reach = 0.3 + noise(i + 75) * 0.7;
      const radius = swirl ? (3.5 + 8.5 * reach) * (1 - age) ** 1.1 : floating ? 1.6 + 9 * reach : 0.25 + 5.5 * reach * age;
      const height = swirl ? Math.sin(age * Math.PI * 0.72) * (1.8 + reach * 2.9)
        : floating ? age * (1.7 + reach * 2.6) : 4 * age * (1 - age) * (0.65 + reach * 2.4);
      this.pivot.position.set(x + Math.sin(angle) * radius, level + height, z + Math.cos(angle) * radius);
      const size = (swirl ? 0.104 : floating ? 0.055 : 0.038) * (0.5 + reach) * Math.sin(age * Math.PI) ** 0.55;
      this.pivot.scale.set(size, size * (swirl ? 1.3 : floating ? 3.4 : 1.9), size * (swirl ? 0.25 : 1));
      this.pivot.rotation.set(age * (swirl ? 11.7 : 2.2), angle * 2.7, phase * 2.1);
      this.pivot.updateMatrix();
      this.particles.setMatrixAt(visible, this.pivot.matrix);
      const bright = (settings.flash ? 1 : 0.65) * (0.7 + reach * 1.25);
      if (swirl) this.color.setRGB(0.92, 0.29, 0.047);
      else this.color.setRGB(0.12, 0.32, 0.50);
      this.particles.setColorAt(visible++, this.color.multiplyScalar(bright));
    }
    this.particles.count = visible;
    this.particles.instanceMatrix.needsUpdate = true;
    if (this.particles.instanceColor) this.particles.instanceColor.needsUpdate = true;
  }

  clear() {
    this.reflection.visible = false;
    this.particles.count = 0;
    if (this.lamp) this.lamp.intensity = 0;
  }
}
