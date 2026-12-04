import * as THREE from 'three';
import type { Spawn } from './spawns.ts';

const RANGE = 18;
const INSTANCES = 32;

export function showFoeHealth({ awake, foe }: Pick<Spawn, 'awake' | 'foe'>, distance: number): boolean {
  return awake && !foe.dead && foe.life > 0 && foe.lockable && distance < RANGE;
}

/** Small screen-sized bars at world positions, with normal scene depth so scenery can cover them. */
export class FoeHealth {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly anchors = new THREE.InstancedBufferAttribute(new Float32Array(INSTANCES * 3), 3).setUsage(THREE.DynamicDrawUsage);
  private readonly health = new THREE.InstancedBufferAttribute(new Float32Array(INSTANCES * 3), 3).setUsage(THREE.DynamicDrawUsage);
  private readonly size = new THREE.Vector2();
  private readonly width: number;
  private readonly height: number;

  constructor(scene: THREE.Scene, phone: boolean) {
    this.width = phone ? 37 : 48;
    this.height = phone ? 5.5 : 6;
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.setAttribute('aAnchor', this.anchors);
    geometry.setAttribute('aHealth', this.health);
    geometry.instanceCount = 0;
    const material = new THREE.ShaderMaterial({
      uniforms: { uSize: { value: this.size } },
      depthWrite: false,
      vertexShader: `attribute vec3 aAnchor, aHealth;
        uniform vec2 uSize;
        varying vec2 vBar;
        varying vec2 vHealth;
        void main() {
          vBar = position.xy + .5;
          vHealth = aHealth.xy;
          gl_Position = projectionMatrix * viewMatrix * vec4(aAnchor, 1.);
          gl_Position.xy += position.xy * uSize * aHealth.z * gl_Position.w;
        }`,
      fragmentShader: `varying vec2 vBar, vHealth;
        void main() {
          if (abs(vBar.x - .5) * .18 + abs(vBar.y - .5) > .54) discard;
          bool edge = vBar.x < .025 || vBar.x > .975 || vBar.y < .19 || vBar.y > .81;
          vec3 border = mix(vec3(.045, .028, .023), vec3(.98, .64, .26), vHealth.y);
          vec3 fill = vBar.x < .025 + .95 * vHealth.x ? vec3(1.04, .12, .075) : vec3(.085, .045, .042);
          gl_FragColor = vec4(edge ? border : fill, 1.);
        }`,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = 'Foe health bars';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  begin(viewportHeight: number, aspect: number) {
    this.mesh.geometry.instanceCount = 0;
    this.size.set(2 * this.width / (viewportHeight * aspect), 2 * this.height / viewportHeight);
  }

  add(at: THREE.Vector3, hp: number, max: number, distance: number, locked: boolean) {
    const i = this.mesh.geometry.instanceCount;
    if (i >= INSTANCES) return;
    this.anchors.setXYZ(i, at.x, at.y, at.z);
    this.health.setXYZ(i, THREE.MathUtils.clamp(hp / max, 0, 1), Number(locked), 1 - 0.32 * distance / RANGE);
    this.mesh.geometry.instanceCount++;
  }

  finish() {
    this.mesh.visible = this.mesh.geometry.instanceCount > 0;
    if (this.mesh.visible) this.anchors.needsUpdate = this.health.needsUpdate = true;
  }
}
