import * as THREE from 'three';

// Cluster static, baked scenery in metre-sized cells. Material boundaries stay separate. The result
// retains the baked normals, occlusion, curvature and wear used by the common surface shader.
export function clusterScenery(source: THREE.BufferGeometry, size: number): THREE.BufferGeometry {
  const pos = source.getAttribute('position'), norm = source.getAttribute('normal'), info = source.getAttribute('aInfo');
  const cells = new Map<string, number>(), remap = new Uint32Array(pos.count);
  const positions: number[] = [], normals: number[] = [], attributes: number[] = [], counts: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), mat = Math.round(info.getW(i) * 255);
    const key = [Math.floor(x / size), Math.floor(y / size), Math.floor(z / size), mat].join(',');
    let destination = cells.get(key);
    if (destination === undefined) {
      destination = counts.length;
      cells.set(key, destination);
      positions.push(0, 0, 0); normals.push(0, 0, 0); attributes.push(0, 0, 0, mat); counts.push(0);
    }
    const p = destination * 3, a = destination * 4;
    positions[p] += x; positions[p + 1] += y; positions[p + 2] += z;
    normals[p] += norm.getX(i); normals[p + 1] += norm.getY(i); normals[p + 2] += norm.getZ(i);
    attributes[a] += info.getX(i); attributes[a + 1] += info.getY(i); attributes[a + 2] += info.getZ(i);
    counts[destination]++;
    remap[i] = destination;
  }
  for (let i = 0; i < counts.length; i++) {
    const p = i * 3, a = i * 4;
    if (Math.abs(normals[p]) + Math.abs(normals[p + 1]) + Math.abs(normals[p + 2]) < 0.0001) normals[p + 1] = 1;
    const length = Math.hypot(normals[p], normals[p + 1], normals[p + 2]);
    for (let k = 0; k < 3; k++) {
      positions[p + k] /= counts[i];
      normals[p + k] /= length;
      attributes[a + k] = Math.round(255 * attributes[a + k] / counts[i]);
    }
  }
  const faces: number[] = [], index = source.getIndex()!;
  for (let i = 0; i < index.count; i += 3) {
    const a = remap[index.getX(i)], b = remap[index.getX(i + 1)], c = remap[index.getX(i + 2)];
    if (a !== b && b !== c && a !== c) faces.push(a, b, c);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('aInfo', new THREE.Uint8BufferAttribute(attributes, 4, true));
  geometry.setIndex(faces);
  geometry.computeBoundingSphere();
  return geometry;
}

// Static phone-only copies for the tunnel's repeated arches, embankment masonry and background
// trees. Near copies still cast shadows. Both instance batches of a model reuse its reduced geometry.
const cellSize: Record<string, number> = {
  ashArch0: 0.53, ashArch1: 0.53, ashGhat0: 0.58, ashGhat1: 0.58, ashGhat2: 0.58,
  ashTree0: 0.34, ashTree1: 0.34, ashTree0Far: 0.52, ashTree1Far: 0.52, ashBanyan: 1.55,
  ashEarth: 0.29, ashBowl: 0.08, ashRubble: 0.25, ashPyre2: 0.22,
};
export function phoneRoadScenery(group: THREE.Group) {
  const copies = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  for (const child of group.children) {
    if (!(child instanceof THREE.InstancedMesh) || !cellSize[child.name]) continue;
    const source = child.geometry;
    let smaller = copies.get(source);
    if (!smaller) {
      smaller = clusterScenery(source, cellSize[child.name]);
      copies.set(source, smaller);
    }
    child.geometry = smaller;
  }
  return [...copies.values()];
}
