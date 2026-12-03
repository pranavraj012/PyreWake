// The city is built directly into static world-space vertex buffers. All the masonry, metal and linen
// in a section share one surface draw; the material table supplies their individual scanned surfaces.
import * as THREE from 'three';

export type Point = [number, number, number];
export const BASALT = 65, LIME = 66, SANDSTONE = 67, CHAR = 68, SLATE = 69, CINDER = 70, PAVER = 71;
export const BRASS = 37, IRON = 45, LINEN = 52, MADDER = 6;

export class Masonry {
  private positions: number[] = [];
  private info: number[] = [];
  private indices: number[] = [];
  private matrix = new THREE.Matrix4();
  private cursor = new THREE.Vector3();
  readonly simple: boolean;
  readonly random: () => number;
  constructor(simple: boolean, random: () => number) { this.simple = simple; this.random = random; }

  at(x: number, y: number, z: number, yaw: number, scale: number, draw: () => void) {
    const parent = this.matrix;
    this.matrix = parent.clone().multiply(new THREE.Matrix4().makeRotationY(yaw).scale(new THREE.Vector3(scale, scale, scale)).setPosition(x, y, z));
    draw();
    this.matrix = parent;
  }

  face(corners: Point[], mat: number, ao = 0.9, edge = 0.54) {
    const first = this.positions.length / 3;
    for (const p of corners) {
      this.cursor.set(...p).applyMatrix4(this.matrix);
      this.positions.push(this.cursor.x, this.cursor.y, this.cursor.z);
      this.info.push(Math.round(ao * 255), Math.round(edge * 255), 0, mat);
    }
    for (let i = 1; i + 1 < corners.length; i++) this.indices.push(first, first + i, first + i + 1);
  }

  // Counterclockwise when viewed from outside, with separately shaded tops and undersides.
  block(x: number, y: number, z: number, w: number, h: number, d: number, mat: number) {
    const a = x - w / 2, b = x + w / 2, l = z - d / 2, r = z + d / 2, t = y + h;
    this.face([[a, y, r], [b, y, r], [b, t, r], [a, t, r]], mat);
    this.face([[b, y, l], [a, y, l], [a, t, l], [b, t, l]], mat);
    this.face([[b, y, r], [b, y, l], [b, t, l], [b, t, r]], mat);
    this.face([[a, y, l], [a, y, r], [a, t, r], [a, t, l]], mat);
    this.face([[a, t, r], [b, t, r], [b, t, l], [a, t, l]], mat, 0.97, 0.63);
    this.face([[a, y, l], [b, y, l], [b, y, r], [a, y, r]], mat, 0.65);
  }

  // Individual chipped flagstones have a crown just above the collision tread, with bevels at the joints.
  slab(x: number, y: number, z: number, w: number, d: number, mat: number, depth = 0.038) {
    if (w < 0.08 || d < 0.08) return;
    const a = w / 2, b = d / 2, chip = Math.min(a * 0.52, b * 0.42, 0.07 + this.random() * 0.17);
    const c0 = chip * (0.24 + this.random()), c1 = chip * (0.24 + this.random());
    const rim = [[-a, b - c0], [-a + c0, b], [a - c1, b], [a, b - c1], [a, -b + c0], [a - c0, -b], [-a + c1, -b], [-a, -b + c1]];
    const top = rim.map(([u, v]): Point => [x + u * 0.985, y, z + v * 0.982]);
    const foot = rim.map(([u, v]): Point => [x + u, y - depth, z + v]);
    this.face(top, mat, 0.84 + this.random() * 0.14, 0.51 + this.random() * 0.16);
    for (let i = 0; i < top.length; i++) {
      const j = (i + 1) % top.length;
      this.face([foot[i], foot[j], top[j], top[i]], mat, 0.74, 0.71);
    }
  }

  // Profiles run from the bottom up. Noncircular profiles can be made with four or eight sides.
  turned(x: number, y: number, z: number, profile: [number, number][], sides: number, mat: number, flute = 0) {
    const rings = profile.map(([r, h]) => Array.from({ length: sides }, (_, i): Point => {
      const a = i * Math.PI * 2 / sides, radius = r * (i % 2 ? 1 - flute : 1);
      return [x + Math.cos(a) * radius, y + h, z + Math.sin(a) * radius];
    }));
    for (let k = 1; k < rings.length; k++) for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      this.face([rings[k - 1][j], rings[k - 1][i], rings[k][i], rings[k][j]], mat, k === 1 ? 0.8 : 0.92, profile[k][0] > profile[k - 1][0] ? 0.62 : 0.53);
    }
    this.face([...rings[rings.length - 1]].reverse(), mat);
    this.face(rings[0], mat, 0.72);
  }

  beam(a: Point, b: Point, radius: number, mat: number, sides = 5) {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), along = to.clone().sub(from).normalize();
    const tangent = new THREE.Vector3().crossVectors(along, Math.abs(along.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(radius);
    const cross = new THREE.Vector3().crossVectors(along, tangent);
    const ring = (p: THREE.Vector3) => Array.from({ length: sides }, (_, i) => {
      const angle = i * Math.PI * 2 / sides;
      return p.clone().addScaledVector(tangent, Math.cos(angle)).addScaledVector(cross, Math.sin(angle)).toArray() as Point;
    });
    const start = ring(from), end = ring(to);
    for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; this.face([start[i], start[j], end[j], end[i]], mat); }
    this.face(end, mat); this.face(start.reverse(), mat, 0.75);
  }

  // Arched openings are hollow through their full depth. Stone voussoirs pick up the light at the
  // front; the spandrel closes the space between the arched soffit and the straight cornice above.
  arch(x: number, spring: number, z: number, radius: number, rise: number, depth: number, mat: number, filled = true) {
    const count = this.simple ? 10 : 16, width = Math.max(0.16, radius * 0.15);
    const front = z + depth / 2, back = z - depth / 2, top = spring + rise + width * 1.35;
    const point = (angle: number, outer: boolean, plane: number): Point => {
      const t = Math.sin(angle), radial = outer ? width : 0;
      return [x + Math.cos(angle) * (radius + radial), spring + (rise + radial) * (t * 0.82 + t * t * t * 0.18), plane];
    };
    for (let i = 0; i < count; i++) {
      const a = i * Math.PI / count, b = (i + 1) * Math.PI / count;
      const ai = point(a, false, front), bi = point(b, false, front), ao = point(a, true, front), bo = point(b, true, front);
      this.face([ai, ao, bo, bi], i === count / 2 ? PAVER : mat, i % 3 === 1 ? 0.86 : 0.97, 0.61);
      this.face([bi, point(b, false, back), point(a, false, back), ai], mat, 0.65);
      this.face([point(b, false, back), point(b, true, back), point(a, true, back), point(a, false, back)], mat);
      if (filled) {
        const za = front - width * 0.18, f = point(a, true, za), g = point(b, true, za);
        this.face([bo, ao, f, g], mat, 0.72);
        this.face([g, f, [f[0], top, za], [g[0], top, za]], mat, 0.85);
        this.face([point(a, true, back), point(b, true, back), [g[0], top, back], [f[0], top, back]], mat);
      }
    }
    if (filled) {
      const left = x - radius - width, right = x + radius + width, ledge = front - width * .18;
      this.face([[left, spring, back], [left, spring, ledge], [left, top, ledge], [left, top, back]], mat);
      this.face([[right, spring, ledge], [right, spring, back], [right, top, back], [right, top, ledge]], mat);
      this.block(x, top - 0.015, z, radius * 2 + width * 2, width * 0.34, depth + 0.12, mat);
    }
  }

  // A sagging panel, with irregular missing threads along the free edge.
  cloth(x: number, y: number, z: number, w: number, drop: number, reach: number, mat: number) {
    const columns = this.simple ? 7 : 14, rows = 4;
    const hem = Array.from({ length: columns + 1 }, () => 0.8 + this.random() * 0.2);
    const vertex = (i: number, j: number): Point => {
      const u = i / columns, v = j / rows;
      return [x + (u - 0.5) * w, y - drop * v * hem[i] - 0.23 * Math.sin(u * Math.PI) - 0.12 * Math.sin(v * Math.PI), z + reach * v + Math.sin(u * 21 + v * 2.1) * 0.09 * v];
    };
    for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
      if (j === rows - 1 && hem[i] < 0.829) continue;
      const a = vertex(i, j), b = vertex(i + 1, j), c = vertex(i + 1, j + 1), d = vertex(i, j + 1);
      this.face([a, d, c, b], mat); this.face([a, b, c, d], mat, 0.8);
    }
  }

  geometry(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('aInfo', new THREE.Uint8BufferAttribute(this.info, 4, true));
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  }
}
