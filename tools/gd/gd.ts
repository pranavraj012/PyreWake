// Viewer for the Gravedigger's model (forge/models/foes/gravedigger.ts): his body skinned on his frame and posed directly on the rig, the spade in his hands,
// the lantern on its bone with a light in it, on a grey ash ground under the dusk sky of tools/ash/ash.ts. Static poses only (the animation is a later pass).
// Query: pose=bind|stand|raise|drive ; light=dusk (default) | bright ; lod=lo ; hero=x,z (the hero's mesh beside him for scale) ; lamp=0 (no lantern light)
// dir=x,y,z camera direction, dist= metres, tgt=x,y,z, cam=x,y,z, fov= ; exp= exposure.
import * as THREE from 'three';
import { TIERS, type TierName } from '../../src/core/quality.ts';
import { loadGeo, loadTextures } from '../../src/render/assets.ts';
import { FOG, installFog, surface } from '../../src/render/surface.ts';
import { Rig } from '../../src/anim/rig.ts';
import { DIGGER, DIGGER_GRIP, SPADE, LANTERN_FLAME, diggerHand } from '../../src/foes/gravedigger/frame.ts';

const q = new URLSearchParams(location.search);
const tier = TIERS[(q.get('tier') as TierName) ?? 'high'] ?? TIERS.high;
const BRIGHT = q.get('light') === 'bright';
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = +(q.get('exp') ?? (BRIGHT ? 1.6 : 1.0));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);
installFog(tier);
for (const v of FOG.uGlowP.value) v.set(0, 0, 0, 0);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0, 0.01); // the surface shader takes its fog from FOG; this only switches the fog chunks on
const sunDir = BRIGHT ? new THREE.Vector3(-0.45, 0.75, 0.5).normalize() : new THREE.Vector3(-0.55, 0.22, -0.8).normalize();
FOG.uMoonDir.value.copy(sunDir);
const sun = new THREE.DirectionalLight(BRIGHT ? 0xdcd4cc : 0xffcfa8, BRIGHT ? 4 : 2.4);
sun.position.copy(sunDir).multiplyScalar(40); sun.castShadow = true;
sun.shadow.mapSize.setScalar(2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 120 });
scene.add(sun, sun.target);
scene.add(BRIGHT ? new THREE.HemisphereLight(0x9fb0cc, 0x2a2420, 1.6) : new THREE.HemisphereLight(0xc4bcb4, 0x3a3430, 1.6));
const kick = new THREE.DirectionalLight(BRIGHT ? 0xdcc8b8 : 0x9aa4b8, BRIGHT ? 1.2 : 0.6); kick.position.set(9, 7, 16); scene.add(kick, kick.target);
{
  const dome = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uSun: { value: sunDir } },
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 uSun;
void main(){ vec3 r = normalize(d); float y = max(r.y, 0.), s = max(dot(r, uSun), 0.);
  vec3 c = mix(vec3(.62,.56,.5), vec3(.2,.19,.21), pow(y, .5)) + vec3(.6,.34,.16) * pow(s, 8.) * exp(-y * 4.) + vec3(.12,.08,.05) * pow(s, 2.);
  if (r.y < 0.) c = mix(c, vec3(.16,.15,.14), smoothstep(0., -.08, r.y));
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  }));
  dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome);
  FOG.uFogCol.value.setRGB(0.4, 0.37, 0.35); FOG.uFogMoon.value.setRGB(0.4, 0.22, 0.1); FOG.uFogP.value.set(0.0011, 0.004, 0.5, 0);
  const s = new THREE.Scene(); s.add(dome.clone());
  const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromScene(s, 0.02, 0.1, 900).texture; scene.environmentIntensity = 0.6; p.dispose();
}

const tex = await loadTextures(tier, renderer.capabilities.getMaxAnisotropy());
const fx = () => ({ dis: { value: 0 }, flash: { value: new THREE.Vector4() }, at: { value: new THREE.Vector4(0, 0, 0, 1) }, ember: { value: 0.6 } });
const skinMat = surface(tex, tier, { ash: 0.12, fx: fx() }), heldMat = surface(tex, tier, { world: false, ash: 0.05 }), groundMat = surface(tex, tier, {});

{
  const g = new THREE.PlaneGeometry(200, 200, 1, 1); g.rotateX(-Math.PI / 2);
  const n = g.attributes.position.count, info = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { info[i * 4] = 255; info[i * 4 + 1] = 128; info[i * 4 + 3] = 21; }
  g.setAttribute('aInfo', new THREE.BufferAttribute(info, 4, true));
  const m = new THREE.Mesh(g, groundMat); m.receiveShadow = true; scene.add(m);
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const vec = (s: string | null, d: [number, number, number]) => s ? new THREE.Vector3(...(s.split(',').map(Number) as [number, number, number])) : new THREE.Vector3(...d);
const lod = q.get('lod') === 'lo' ? '.lo' : '';
const [body, spadeG, lampG] = await Promise.all([loadGeo('gravedigger', lod), loadGeo('gdSpade', ''), loadGeo('gdLantern', '')]);

// hl=<mat>: show one material as the red cloth, to find what is what
if (q.get("hl")) { const a = body.attributes.aInfo as THREE.BufferAttribute, arr = a.array as Uint8Array; for (let i = 3; i < arr.length; i += 4) if (arr[i] === +q.get("hl")!) arr[i] = 6; else if (arr[i] === 6) arr[i] = 57; a.needsUpdate = true; }
const rig = new Rig(DIGGER), man = new THREE.Group();
const mesh = new THREE.SkinnedMesh(body, skinMat); man.add(rig.bones[0], mesh); mesh.bind(rig.skeleton, new THREE.Matrix4());
mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(man);
const spade = new THREE.Mesh(spadeG, heldMat); spade.castShadow = spade.receiveShadow = true; scene.add(spade);
const lamp = new THREE.Mesh(lampG, heldMat); lamp.castShadow = true; rig.bones[rig.i('lantern')].add(lamp);
const light = new THREE.PointLight(0xff9a48, q.get("lamp") === "0" ? 0 : 1.1, 3, 2); light.position.set(...LANTERN_FLAME); lamp.add(light);

// ---- poses, set directly on the rig
const D = Math.PI / 180;
/** Hold the spade: its rear (right) grip at O, its haft along `dir` (toward the blade), the blade's face toward `face`; the left hand `front` metres up the haft. */
function hold(O: THREE.Vector3, dir: THREE.Vector3, face: THREE.Vector3, front: number, poles: [THREE.Vector3, THREE.Vector3]) {
  dir.normalize();
  const f = face.clone().addScaledVector(dir, -face.dot(dir)).normalize();
  spade.position.copy(O); spade.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(dir, f), dir, f));
  for (const [S, at, pole] of [['R', O.clone(), poles[0]], ['L', O.clone().addScaledVector(dir, front), poles[1]]] as const) {
    const h = diggerHand(S), d0 = V(...h.d), n0 = V(...h.n), z0 = V(...h.z);
    const sh = rig.pos[rig.i('upperArm.' + S)], side = at.clone().sub(sh); side.addScaledVector(dir, -side.dot(dir)).normalize();
    const Q = Rig.frame(z0, d0, dir, side, new THREE.Quaternion());
    const wrist = at.clone().sub(d0.clone().multiplyScalar(DIGGER_GRIP[0]).addScaledVector(n0, DIGGER_GRIP[1]).applyQuaternion(Q));
    rig.ik('upperArm.' + S, 'foreArm.' + S, 'hand.' + S, wrist, pole, V(0, 0, -1));
    const miss = rig.pos[rig.i('hand.' + S)].distanceTo(wrist); if (miss > 0.01) console.warn(`hand ${S} misses its grip by ${miss.toFixed(3)} m`);
    rig.setRot(rig.i('hand.' + S), Q);
  }
}
function pose(name: string) {
  rig.reset();
  const e = (n: string, x: number, y = 0, z = 0) => rig.euler(n, x * D, y * D, z * D);
  if (name === 'bind') {
    // the bind pose; the spade stands planted beside him, blade in the ground
    spade.position.set(-1.0, SPADE.tip - 0.02, 0.35); spade.quaternion.setFromEuler(new THREE.Euler(0, 0.4, Math.PI));
  } else if (name === 'stand') {
    // leaning on the spade: its blade in the ground in front of his right foot, both hands on the top of the haft
    e('spine2', 4); e('chest', 6, -8); e('neck', -6); e('head', -10, 8);
    rig.fk();
    const T = V(-0.32, -0.1, 0.95), dir = V(-0.04, -1, 0.22).normalize(), O = T.clone().addScaledVector(dir, -SPADE.tip);
    hold(O, dir, V(0, 0, -1), 0.24, [V(-1, -0.2, -0.4), V(1, -0.3, -0.3)]);
  } else if (name === 'raise') {
    // the Grave Cut's wind-up: straightened up, the spade high over his head, its blade up and back
    e('spine1', -4); e('spine2', -10); e('chest', -16); e('neck', -4); e('head', 6);
    e('thigh.L', -8, 0, 6); e('thigh.R', 10, 0, -6); e('shin.R', 12);
    rig.fk();
    const O = V(-0.08, 2.95, 0.42), dir = V(0.02, 0.62, -0.78);
    hold(O, dir, V(0, 1, 0.6), 0.42, [V(-1, -0.4, 0.2), V(1, -0.4, 0.2)]);
  } else if (name === 'drive') {
    // the Bury: bent hard over, the blade driven into the earth in front of him, heaving on the haft
    e('spine1', 14); e('spine2', 22, -10); e('chest', 22, -14); e('neck', -12); e('head', 4);
    e('thigh.L', -32, 0, 8); e('shin.L', 38); e('foot.L', -8); e('thigh.R', 18, 0, -8); e('shin.R', 20); e('foot.R', -22);
    rig.rootPos.set(0, 1.38, -0.06);
    rig.fk();
    const T = V(0.05, -0.26, 1.5), dir = V(0.12, -0.66, 0.6).normalize(), O = T.clone().addScaledVector(dir, -SPADE.tip);
    hold(O, dir, V(0, 0.4, -1), 0.3, [V(-1, 0.2, -0.6), V(1, 0.4, -0.3)]);
  }
  // eul=bone:x,y,z;bone:x,y,z (degrees) on top of the pose, to try a joint
  for (const s of (q.get('eul') ?? '').split(';').filter(Boolean)) { const [n, v] = s.split(':'), [x, y, z] = v.split(',').map(Number); e(n, x, y || 0, z || 0); }
  rig.fk();
  rig.apply();
  man.updateMatrixWorld(true);
}
pose(q.get('pose') ?? 'bind');

// the hero beside him, for scale: the bind-pose mesh is his rest pose
if (q.get('hero')) {
  const [x, z] = q.get('hero')!.split(',').map(Number), g = await loadGeo('player', ''), k = await loadGeo('khanda', '');
  const h = new THREE.Mesh(g, skinMat); h.position.set(x, 0, z); h.castShadow = true; scene.add(h); void k;
}

const cam = new THREE.PerspectiveCamera(+(q.get('fov') ?? 32), innerWidth / innerHeight, 0.05, 900);
const tgt = vec(q.get('tgt'), [0, 1.45, 0.2]);
if (q.get('cam')) cam.position.copy(vec(q.get('cam'), [0, 1.6, 15]));
else cam.position.copy(tgt).addScaledVector(vec(q.get('dir'), [0, 0.12, 1]).normalize(), +(q.get('dist') ?? 6.6));
cam.lookAt(tgt); cam.updateProjectionMatrix();
sun.position.copy(tgt).addScaledVector(sunDir, 40); sun.target.position.copy(tgt); sun.target.updateMatrixWorld(); sun.shadow.camera.updateProjectionMatrix();
renderer.render(scene, cam);
renderer.render(scene, cam);
(window as unknown as { __gdReady: boolean }).__gdReady = true;
