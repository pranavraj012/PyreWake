// Viewer for the Ashfields set dressing (module F). Pieces are the baked public/baked/<name>.bin files, shaded by the game's own surface shader on a grey ash ground.
// Query: lineup=1 (every piece in one frame) | name=<piece> (one piece, auto-framed) ; light=game (the game's sky, moon, environment: the real look) | light=bright (default; a stronger inspection light);
// dir=x,y,z camera direction, k= distance multiplier, dist= metres, fov=deg; cam=x,y,z and tgt=x,y,z set the camera exactly (walking-height shots); noground=1.
import * as THREE from 'three';
import { TIERS, type TierName } from '../../src/core/quality.ts';
import { loadGeo, loadTextures, type TexSet } from '../../src/render/assets.ts';
import { FOG, installFog, surface } from '../../src/render/surface.ts';
import { makeSky } from '../../src/render/sky.ts';

const q = new URLSearchParams(location.search);
const tier = TIERS[(q.get('tier') as TierName) ?? 'mid'] ?? TIERS.mid;
const GAME = q.get('light') === 'game';
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);
installFog(tier);
for (const v of FOG.uGlowP.value) v.set(0, 0, 0, 0); // Vector4() defaults to w = 1: no fire glows in this viewer

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0, 0.01);
// the game's own moon direction and sky (src/main.ts)
const moonDir = new THREE.Vector3(-0.42, 0.44, -0.79).normalize();
FOG.uMoonDir.value.copy(moonDir);
const moon = new THREE.DirectionalLight(0xa9c2ea, GAME ? 2.5 : +(q.get('moon') ?? 9));
moon.position.copy(moonDir).multiplyScalar(55); moon.castShadow = true;
moon.shadow.mapSize.setScalar(2048); moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.035; moon.shadow.radius = 2.2;
Object.assign(moon.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 220 });
scene.add(moon, moon.target);
const hemi = new THREE.HemisphereLight(0x8fa6cc, 0x2a2018, GAME ? 0.3 : 1.1); scene.add(hemi);
const kick = new THREE.DirectionalLight(0xdcc8b8, GAME ? 0.55 : 1.2); kick.position.set(9, 7, 16); scene.add(kick, kick.target);
if (GAME) {
  scene.add(makeSky(moonDir));
  const s = new THREE.Scene(), m = makeSky(moonDir); (m.material as THREE.ShaderMaterial).uniforms.uEnv.value = 1; m.material.depthTest = false; s.add(m);
  const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromScene(s, 0.02, 0.1, 500).texture; scene.environmentIntensity = 1.5; p.dispose();
} else {
  renderer.setClearColor(new THREE.Color(0x07090d));
}

const tex: TexSet = await loadTextures(tier, renderer.capabilities.getMaxAnisotropy());
const pieceMat = surface(tex, tier, {});

// the ground: grey ash (mat 21), so the surface shader lights it like the game's ash
function ground(size: number): THREE.Mesh {
  const g = new THREE.PlaneGeometry(size, size, 1, 1); g.rotateX(-Math.PI / 2);
  const n = g.attributes.position.count, info = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) info[i * 4 + 3] = 21;
  g.setAttribute('aInfo', new THREE.BufferAttribute(info, 4, true));
  const m = new THREE.Mesh(g, pieceMat); m.receiveShadow = true; return m;
}

function place(name: string, geo: THREE.BufferGeometry, at: [number, number, number], rotY = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, pieceMat); m.position.set(...at); m.rotation.y = rotY;
  m.castShadow = true; m.receiveShadow = true; m.name = name; scene.add(m); return m;
}

const cam = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 0.1, 900);

const LINEUP: [string, number, number, number][] = [
  // name, x, z, yaw
  ['ashArch0', 0, -15, 0], ['ashGateClosed', -15, -15, 0], ['ashGateOpen', 15, -15, 0],
  ['ashPyre0', -18, -4, 0], ['ashPyre1', -8, -4, 0], ['ashPyre2', 3, -4, 0], ['ashShrine', 15, -4, 0],
  ['ashGrave0', -16, 7, 0], ['ashGrave1', -6, 7, 0], ['ashEarth', 4, 7, 0], ['ashBowl', 14, 6, 0], ['ashPole', 22, 6, 0],
];
const NOGROUND = new Set(['ashGrave0', 'ashGrave1']);
const vec = (s: string | null, d: [number, number, number]) => s ? new THREE.Vector3(...(s.split(',').map(Number) as [number, number, number])) : new THREE.Vector3(...d);

async function run() {
  const want = q.get('name');
  if (q.get('lineup')) {
    scene.add(ground(160));
    cam.position.set(0, 13, 36); cam.lookAt(0, 1.2, -4);
    const geos = await Promise.all(LINEUP.map(l => loadGeo(l[0], '')));
    LINEUP.forEach(([n, x, z, yaw], i) => { place(n, geos[i], [x, 0, z], yaw); });
    const pole = scene.getObjectByName('ashPole')!;
    place('ashStrip', await loadGeo('ashStrip', ''), [pole.position.x, 2.52, pole.position.z]);
    place('ashBanyan', await loadGeo('ashBanyan', ''), [-6, 0, -120]); // the landmark on the horizon
    cam.far = 900; cam.updateProjectionMatrix();
  } else if (want) {
    const geo = await loadGeo(want, '');
    geo.computeBoundingBox();
    const b = geo.boundingBox!, c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
    if (!q.get('noground') && !NOGROUND.has(want)) scene.add(ground(Math.max(160, s.length() * 3)));
    place(want, geo, [0, 0, 0]);
    if (want === 'ashPole') place('ashStrip', await loadGeo('ashStrip', ''), [0, 2.52, 0]);
    const tgt = q.get('tgt') ? vec(q.get('tgt'), [0, 0, 0]) : new THREE.Vector3(c.x, b.min.y + s.y * 0.42, c.z);
    if (q.get('cam')) {
      cam.position.copy(vec(q.get('cam'), [0, 1.6, 40]));
    } else {
      const dir = vec(q.get('dir'), [0.6, 0.32, 1]).normalize();
      const dist = q.get('dist') ? +q.get('dist')! : Math.max(s.x, s.y, s.z) * (q.get('k') ? +q.get('k')! : 1.35) + 2;
      cam.position.copy(tgt).addScaledVector(dir, dist);
    }
    cam.lookAt(tgt);
    cam.fov = q.get('fov') ? +q.get('fov')! : 46; cam.far = 900; cam.updateProjectionMatrix();
    const ext = Math.max(s.x, s.y, s.z) * 1.2 + 4;
    Object.assign(moon.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext });
    moon.position.copy(tgt).addScaledVector(moonDir, 55); moon.target.position.copy(tgt); moon.target.updateMatrixWorld();
  }
  moon.shadow.camera.updateProjectionMatrix();
  renderer.render(scene, cam);
  renderer.render(scene, cam);
  (window as unknown as { __ashReady: boolean }).__ashReady = true;
}

run().catch(e => { (window as unknown as { __ashErr: string }).__ashErr = String(e && (e as Error).stack || e); console.error(e); });
