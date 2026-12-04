import * as THREE from 'three';
import { tagMat } from '../foes/ashfields/foeView.ts';
import type { Tier } from '../core/quality.ts';
import type { TexSet } from '../render/assets.ts';
import { DEPTH, FOG, surface } from '../render/surface.ts';
import { makeFires, makeSmoke } from '../render/ambient.ts';
import { sound } from '../audio/sound.ts';
import { RISE_TIME, type Drowned } from '../foes/ghats/drowned.ts';
import { LEVEL, Water } from '../render/water.ts';
import type { ReachView } from './reachView.ts';
import { rng } from './regions/build.ts';
import { DROWNED_MARK, RISER, STAIR_COUNT, TREAD } from './regions/ghats.ts';
import { GHAT_HULLS, hullPoint } from './ghatWorksites.ts';

/** The architecture is built in batches. Collision treads use the same rise and run as the masonry. */
export function dressLanding(view: ReachView, tex: TexSet, tier: Tier, pieces: Map<string, THREE.BufferGeometry>, drowned: () => Drowned | null) {
  const group = view.group, random = rng(1482);
  const water = new Water(tier, FOG.uMoonDir.value);
  water.u.uT = FOG.uFogP;
  water.line.value = 0.12;
  group.add(water.mesh);
  const material = surface(tex, tier, { world: true, wet: 0.47, ash: 0.03 });
  const owned: THREE.BufferGeometry[] = [];
  const geometry = (geo: THREE.BufferGeometry, id: number) => { owned.push(geo); return tagMat(geo, id); };
  const stone = geometry(new THREE.BoxGeometry(), 69);
  const trim = geometry(new THREE.BoxGeometry(), 71);
  const wood = geometry(new THREE.BoxGeometry(), 24);
  const bamboo = geometry(new THREE.CylinderGeometry(0.5, 0.52, 1, 10), 61);
  const copper = geometry(new THREE.CylinderGeometry(0.5, 0.28, 1, 12), 38);
  const bowl = geometry(new THREE.SphereGeometry(0.5, 12, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 38);
  const cord = geometry(new THREE.CylinderGeometry(1, 1, 1, 6), 11);
  const blossom = geometry(new THREE.IcosahedronGeometry(1, 0), 60);
  const batches = new Map<THREE.BufferGeometry, THREE.Matrix4[]>();
  const transform = new THREE.Object3D();
  function place(g: THREE.BufferGeometry, x: number, y: number, z: number, w = 1, h = w, d = w, yaw = 0, roll = 0) {
    transform.position.set(x, y, z); transform.scale.set(w, h, d); transform.rotation.set(0, yaw, roll, 'YXZ');
    transform.updateMatrix();
    let batch = batches.get(g);
    if (!batch) { batch = []; batches.set(g, batch); }
    batch.push(transform.matrix.clone());
  }
  const thread = (a: THREE.Vector3, b: THREE.Vector3, radius: number) => {
    const axis = b.clone().sub(a);
    transform.position.copy(a).lerp(b, 0.5);
    transform.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), axis.clone().normalize());
    transform.scale.set(radius, axis.length(), radius);
    transform.updateMatrix();
    const batch = batches.get(cord) ?? [];
    batch.push(transform.matrix.clone());
    batches.set(cord, batch);
  };
  // Broken joints and projecting nosings catch raking light on the way down.
  for (let i = 0; i < STAIR_COUNT; i++) {
    const top = (i + 1) * RISER, z = (i + 0.5) * TREAD;
    for (let left = -10; left < 10;) {
      const width = Math.min(10 - left, 1.6 + random() * 2.9);
      place(i % 6 === 0 ? trim : stone, left + width / 2, (top - 0.38) / 2, z, Math.max(0.01, width - 0.019), top + 0.38, TREAD - 0.012);
      left += width;
    }
    // A worn limestone lip picks out each change in height when viewed down the flight.
    place(trim, 0, top - 0.012, i * TREAD + 0.06, 17.8, 0.036, 0.09);
    for (const side of [-1, 1]) place(trim, side * 9.2, top + 0.29, z, 1.5, 0.6, TREAD - 0.02);
  }
  place(stone, 0, 3.0, 35, 21, 7.44, 10);
  place(stone, 0, -0.52, -6, 22, 1.04, 12.08);
  for (let i = 0; i < 17; i++) place(wood, 3, 0.23, -12.15 - i * 0.36, 4.2 + 0.12 * random(), 0.22, 0.34);
  const fires: THREE.Vector3[] = [], smoke: THREE.Vector3[] = [];
  function lamp(x: number, y: number, z: number, size: number) {
    place(copper, x, y + size * 0.10, z, size * 0.7, size * 0.21);
    fires.push(new THREE.Vector3(x, y + size * 0.22, z));
  }
  for (const i of [2, 8, 14, 20, 23]) for (const side of [-1, 1]) {
    const y = (i + 1) * RISER + 0.6, z = (i + 0.5) * TREAD;
    place(stone, side * 9.2, y + 0.55, z, 0.7, 1.1);
    place(trim, side * 9.2, y + 1.1, z, 1.0, 0.16);
    lamp(side * 9.2, y + 1.19, z, 1.25);
  }

  // Offerings are tied in swags between the western lamp posts. Leave the centre of the view open.
  for (const [from,to] of [[2,8],[8,14],[14,20],[20,23]]) {
    let last: THREE.Vector3 | null = null;
    for (let j=0;j<=16;j++) {
      const u=j/16, step=from+(to-from)*u;
      const p = new THREE.Vector3(-9.05,(step+1)*RISER+1.59-0.68*Math.sin(Math.PI*u),(step+0.5)*TREAD);
      if (last) thread(last,p,0.025);
      if (j%3 !== 0) place(blossom,p.x,p.y-0.045,p.z,0.11,0.12+random()*0.04,0.10);
      last=p;
    }
  }

  // A fluted chhatri dome, eaves and finial repeat at different scales across the flooded bank.
  const profile = [[0.02,0],[1,0],[1.12,0.14],[1.05,0.25],[0.92,0.36],[0.83,0.66],[0.56,0.96],[0.22,1.16],[0.15,1.33],[0.21,1.39],[0.08,1.52],[0.02,1.76]];
  const archShape = new THREE.Shape();
  archShape.moveTo(-1.5, 0); archShape.lineTo(-1.5, 1.52); archShape.lineTo(1.5, 1.52); archShape.lineTo(1.5, 0);
  archShape.lineTo(1.27, 0); archShape.quadraticCurveTo(1.24, 0.47, 0.91, 0.53);
  archShape.quadraticCurveTo(0.84, 0.89, 0.44, 0.94); archShape.quadraticCurveTo(0.19, 1.0, 0, 1.29);
  archShape.quadraticCurveTo(-0.19, 1.0, -0.44, 0.94); archShape.quadraticCurveTo(-0.84, 0.89, -0.91, 0.53);
  archShape.quadraticCurveTo(-1.24, 0.47, -1.27, 0); archShape.closePath();
  const arch = geometry(new THREE.ExtrudeGeometry(archShape, { depth: 0.28, bevelEnabled: false, curveSegments: 8 }), 16);
  const dome = geometry(new THREE.LatheGeometry(profile.map(([r,y]) => new THREE.Vector2(r,y)), 24), 16);
  function pavilion(x: number, y: number, z: number, s: number) {
    place(stone, x, y, z, 4.4*s, 0.8*s, 4.4*s);
    for (const dx of [-1.5, 1.5]) for (const dz of [-1.5, 1.5]) {
      place(trim, x+dx*s, y+1.8*s, z+dz*s, 0.36*s, 3.2*s);
      place(stone, x+dx*s, y+3.22*s, z+dz*s, 0.7*s, 0.4*s);
    }
    for (const side of [-1,1]) {
      place(arch,x,y+2.0*s,z+side*1.5*s,s,s,s);
      place(arch,x+side*1.5*s,y+2.0*s,z,s,s,s,Math.PI/2);
    }
    place(trim,x,y+3.57*s,z,4.6*s,0.32*s,4.6*s);
    place(stone,x,y+3.86*s,z,3.9*s,0.32*s,3.9*s);
    place(dome,x,y+4.0*s,z,2.24*s,2.15*s,2.24*s);
  }
  pavilion(12, -1.05, -19, 1.75);
  pavilion(-14.7, 0.7, 4, 1.32);
  pavilion(-11.9, 5.1, 31.5, 1.6);
  const shrine = pieces.get('ashFarShrineFar')!, tree = pieces.get('ashTree0Far')!;
  for (const [x,z,s] of [[-74,-87,1.45],[62,-89,1.2]]) {
    place(shrine,x,-2,z,s,s,s,0.3);
  }
  // A continuous opposite bank, broken by courtyards and rooflines. The tallest tower is off the ferry axis.
  for (let i=0; i<31; i++) {
    const x=-115+i*7.8, z=-74-random()*13, h=2.5+random()*5;
    place(stone,x,h/2-1,z,8+random()*6,h,7);
    place(trim,x,h-0.8,z,11,0.4,8);
    if (i%3 === 0) pavilion(x,h-0.7,z,0.75+random()*0.9);
  }
  for (let i=0;i<22;i++) {
    const x = -95+i*9+random()*5, z = -95-random()*16, s=1.5+random()*1.8;
    place(tree,x,-1.7,z,s,s,s,random()*6);
    place(stone,x,-0.4,z,13,2.8+random()*3,9,random()*0.3);
  }
  for (const [x,z,s] of [[-30,14,1.5],[28,22,2.1],[-23,-5,1.2],[35,-17,1.7]]) {
    place(pieces.get('ashGhat0')!,x,-0.65,z,s,s,s,0.3);
    smoke.push(new THREE.Vector3(x,1,z));
  }
  // The ferry has a high saffron awning and a single bow lamp. The jetty meets its near gunwale.
  const ferry = GHAT_HULLS.steps;
  place(pieces.get('boat')!, ferry.x, ferry.y, ferry.z, ferry.width, ferry.height, ferry.length, ferry.yaw);
  const canopyBase = 2.65;
  const canopyRise = (x: number, z: number) => .9 * Math.cos(z * 1.13) - .24 * Math.cos(x * .65) + .045 * Math.sin(x * 6.5);
  const awningShape = new THREE.PlaneGeometry(6.7, 3.0, 16, 12).rotateX(-Math.PI/2);
  const clothPos = awningShape.getAttribute('position');
  for (let i=0;i<clothPos.count;i++) clothPos.setY(i, canopyRise(clothPos.getX(i), clothPos.getZ(i)));
  awningShape.computeVertexNormals();
  const awning = geometry(awningShape.toNonIndexed(), 60);
  awningShape.dispose();
  const canopyIds = awning.getAttribute('aInfo') as THREE.BufferAttribute;
  const canopyVertices = awning.getAttribute('position');
  // Woven oxblood bands cross the roof at the ribs and wrap over both eaves.
  for (let i = 0; i < canopyVertices.count; i += 3) {
    const x = (canopyVertices.getX(i) + canopyVertices.getX(i + 1) + canopyVertices.getX(i + 2)) / 3;
    if (Math.abs(x) > 2.91 || Math.abs(x) < 0.28) {
      for (let j = i; j < i + 3; j++) canopyIds.setW(j, 6 / 255);
    }
  }
  place(awning, ferry.x, canopyBase, ferry.z, 1, 1, 1, ferry.yaw - Math.PI / 2);
  for (const side of [-.50, .50]) for (const fore of [-1.38, 1.32]) {
    const [x, y, z] = hullPoint(ferry, [side, .48, fore]);
    const top = canopyBase + canopyRise(fore * ferry.length, -side * ferry.width) - .012;
    place(bamboo, x, (y + top) / 2, z, .13, top - y);
  }
  // A leaning ferrypole and its forked pennant mark the bow above the floating votives.
  place(bamboo,8.6,2.9,-16.4,0.13,6.4,0.13,0,-0.09);
  const bannerShape = new THREE.Shape();
  bannerShape.moveTo(0,0); bannerShape.lineTo(0,1.05); bannerShape.lineTo(2.75,0.72);
  bannerShape.lineTo(1.87,0.35); bannerShape.lineTo(2.47,-0.03); bannerShape.closePath();
  const banner = geometry(new THREE.ShapeGeometry(bannerShape),6);
  place(banner,8.86,5.05,-16.4,1,1,1,0.13);
  place(wood, 8.8, 1.35, -16.15, .72, .12, .55, ferry.yaw);
  lamp(8.8,1.4,-16.15,1.3);
  for (let i=0;i<45;i++) {
    const x = -31+random()*62, z = -13-random()*35;
    place(bowl,x,LEVEL+0.09,z,0.34,0.2,0.34);
    fires.push(new THREE.Vector3(x,LEVEL+0.12,z));
  }
  const linen = surface(tex, tier, { world: true, side: THREE.DoubleSide, ash: 0 });
  linen.emissive.setRGB(0.094, 0.018, 0.003);
  for (const [g, matrices] of batches) {
    const o = new THREE.InstancedMesh(g, g === awning || g === banner ? linen : material, matrices.length);
    matrices.forEach((m,i) => o.setMatrixAt(i,m));
    o.castShadow = g !== tree && g !== shrine; o.receiveShadow = true; o.customDepthMaterial = DEPTH.inst;
    group.add(o);
  }
  // Small pools of lamplight give the ferry and stair edges a warm face in the blue ambient light.
  for (const [x,y,z,power] of [[5.3,2.8,-17.7,38],[-9.2,7.7,25.6,18]].slice(0,tier.name === 'phone' ? 1 : 2)) {
    const light = new THREE.PointLight(0xffa04e,power,15,2);
    light.position.set(x,y,z); group.add(light);
  }
  const flames = makeFires(fires,2,0.32,0.04), mist = makeSmoke(smoke);
  const stray = makeFires([new THREE.Vector3(DROWNED_MARK.x,LEVEL+0.12,DROWNED_MARK.z)],2,0.30,0.02);
  const offering = new THREE.Mesh(bowl, material);
  offering.scale.set(0.46,0.24,0.46);
  const wick = stray.geometry.getAttribute('aP') as THREE.InstancedBufferAttribute;
  group.add(flames,mist,stray,offering);
  view.glows.push({x:12,y:2,z:-19,w:0.009},{x:8.8,y:1.8,z:-16.15,w:0.012});
  const update = view.update, dispose = view.dispose;
  let surfaced = false;
  let nextRipple = 0, lastX = Infinity, lastZ = Infinity;
  view.update = (dt,t,focus) => {
    update(dt,t,focus);
    // The loose lamp travels upstream at the Drowned's hiding place.
    const x = DROWNED_MARK.x + 0.62*Math.sin(t*0.68), z = DROWNED_MARK.z + 0.16*Math.sin(t*0.44);
    const foe = drowned();
    if (foe && foe.risen > RISE_TIME * 0.42 && !surfaced) {
      water.ripple(foe.x, foe.z, 2, t);
      sound.play('waterDive', { x: foe.x, z: foe.z, gain: 0.55, wet: 0.5 });
      surfaced = true;
    }
    if (!foe?.risen) surfaced = false;
    stray.visible = offering.visible = !!foe && !surfaced;
    offering.position.set(x,LEVEL+0.07+0.025*Math.sin(t*2),z);
    for(let i=0;i<wick.count;i++) wick.setXYZ(i,x,offering.position.y+0.06,z);
    wick.needsUpdate=true;
    if (t > nextRipple) {
      if (stray.visible) water.ripple(x,z,0.46,t);
      if (focus && focus.z <= 0 && focus.z >= -12 && Math.hypot(focus.x-lastX,focus.z-lastZ)>0.42) {
        water.ripple(focus.x,focus.z,0.8,t); lastX=focus.x; lastZ=focus.z;
      }
      nextRipple=t+0.7;
    }
  };
  view.dispose = () => {
    for(const o of [flames,mist,stray,water.mesh]) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
    for(const g of owned) g.dispose();
    linen.dispose(); material.dispose(); dispose();
  };
}
