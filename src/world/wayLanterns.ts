import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FOG } from '../render/surface.ts';
import { groundAt } from './ground.ts';
import type { WayLamp } from './campaignWay.ts';
import type { Reach } from './reach.ts';

const wood = new THREE.Color(0.092, 0.062, 0.045);
const iron = new THREE.Color(0.134, 0.116, 0.082);
const stone = new THREE.Color(0.092, 0.103, 0.108);
const cloth = new THREE.Color(0.048, 0.112, 0.091);
const paint = new THREE.Color(0.83, 0.76, 0.51);
const thread = new THREE.Color(0.23, 0.20, 0.12);
const glass = new THREE.Color(1.42, 2.30, 1.82);

function lantern(threshold: boolean): THREE.BufferGeometry {
  const bits: THREE.BufferGeometry[] = [];
  const add = (source: THREE.BufferGeometry, color: THREE.Color) => {
    const part = source.index ? source.toNonIndexed() : source;
    if (part !== source) source.dispose();
    const normals = part.getAttribute('normal');
    const colors = new Float32Array(normals.count * 3);
    for (let i = 0; i < normals.count; i++) {
      const light = 0.67 + Math.max(0, 0.23 * normals.getX(i) + 0.27 * normals.getY(i) + 0.23 * normals.getZ(i));
      colors.set([color.r * light, color.g * light, color.b * light], i * 3);
    }
    part.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    part.deleteAttribute('uv');
    bits.push(part);
  };
  const y = threshold ? 3.15 : 2.3;
  add(new THREE.CylinderGeometry(0.27, 0.35, 0.23, 6).translate(0, 0.115, 0), stone);
  add(new THREE.BoxGeometry(0.13, y, 0.14).translate(0, y / 2, 0), wood);
  add(new THREE.BoxGeometry(0.71, 0.09, 0.10).translate(0, y - 0.46, 0.005), iron);
  const panel = new THREE.Shape();
  panel.moveTo(-0.30, 0); panel.lineTo(0.30, 0); panel.lineTo(0.31, -0.64);
  panel.lineTo(0.22, -0.81); panel.lineTo(0.02, -0.75); panel.lineTo(-0.24, -0.86); panel.lineTo(-0.30, -0.62);
  const canvas = new THREE.ExtrudeGeometry(panel, { depth: 0.028, bevelEnabled: false }).translate(0, y - 0.42, 0.081);
  add(canvas, cloth);
  for (const edge of [-0.266, 0.266]) for (let i = 0; i < 6; i++) {
    add(new THREE.PlaneGeometry(0.013, 0.039).rotateZ(edge > 0 ? -0.5 : 0.5).translate(edge, y - 0.5 - 0.093 * i, 0.111), thread);
  }
  const glyph = new THREE.Shape();
  glyph.moveTo(-0.19, -0.436); glyph.lineTo(0.007, -0.243); glyph.lineTo(0.19, -0.43);
  glyph.lineTo(0.185, -0.535); glyph.lineTo(0.006, -0.349); glyph.lineTo(-0.19, -0.53);
  add(new THREE.ShapeGeometry(glyph).translate(0, y - 0.42, 0.114), paint);
  add(new THREE.CylinderGeometry(0.21, 0.23, 0.075, 6).translate(0, y - 0.23, 0), iron);
  add(new THREE.CylinderGeometry(0.14, 0.17, 0.35, 6).translate(0, y - 0.035, 0), glass);
  add(new THREE.ConeGeometry(0.26, 0.16, 6).translate(0, y + 0.18, 0), iron);
  for (const angle of [0, Math.PI * 2 / 3, Math.PI * 4 / 3]) {
    add(new THREE.BoxGeometry(0.038, 0.37, 0.042).translate(0, y - 0.035, 0.159).rotateY(angle), iron);
  }
  const fixture = mergeGeometries(bits);
  for (const bit of bits) bit.dispose();
  return fixture;
}

/** A reach's lanterns share one depth-tested, fogged draw on every quality tier. */
export class WayLanterns {
  private readonly post = lantern(false);
  private readonly gate = lantern(true);
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

  constructor(scene: THREE.Scene) {
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
    mat.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, FOG);
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        #ifdef USE_FOG
          vec3 p = vFogW;
          float wear = .72 + .28 * fn(p.xz * 26. + p.y * vec2(4., 9.));
          wear += .21 * fn(p.xz * 95. + p.y * vec2(33., 11.));
          float bright = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
          diffuseColor.rgb *= mix(wear, 1., smoothstep(.45, 1.25, bright));
        #endif
      `);
    };
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    this.mesh.name = 'Campaign route lanterns';
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  set(reach: Reach, lamps: readonly WayLamp[]) {
    const pieces = lamps.flatMap(({ x, z, yaw, threshold }) => {
      const h = groundAt(reach, x, z);
      return h === null ? [] : [(threshold ? this.gate : this.post).clone().rotateY(yaw).translate(x, h, z)];
    });
    this.mesh.geometry.dispose();
    this.mesh.geometry = pieces.length ? mergeGeometries(pieces) : new THREE.BufferGeometry();
    for (const piece of pieces) piece.dispose();
    this.mesh.visible = pieces.length > 0;
  }
}
