// The look of the Ashfields (module F art): material variants of the surface shader for the world's set dressing, and the ambient life.
// - silhouette(): far things (the Great Banyan, the far ruins) keep their value against the pale horizon: the fog takes them toward a dark ash
//   tone instead of the pale fog colour, so the banyan reads as a dark shape under the cloud (the owner's grey ash dusk).
// - windCloth(): the shroud strips on the poles move in the wind (in the vertex shader; each strip its own phase).
// - makeCrows(): crows wheeling over the banyan and the far groves, black, a few flapping, most gliding.
// Every material here is surface() (src/render/surface.ts) with a little more shader, never MeshStandardMaterial on its own.
import * as THREE from 'three';
import { FOG, SHARED } from '../render/surface.ts';

type Mat = THREE.MeshStandardMaterial;
function extend<T extends Mat | THREE.MeshDepthMaterial>(m: T, key: string, f: (s: THREE.WebGLProgramParametersWithUniforms) => void): T {
  const base = m.onBeforeCompile, k0 = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (s, r) => { base.call(m, s, r); f(s); };
  m.customProgramCacheKey = () => k0() + key;
  return m;
}

/** The fog takes this material toward a dark ash tone with distance (k: how far, 0-1), not toward the pale fog. */
export function silhouette(m: Mat, k: number, near = 40, far = 280): Mat {
  return extend(m, 'sil' + k + near + far, s => {
    s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG
{ vec3 fo = applyFog(gl_FragColor.rgb, vFogW, cameraPosition); float L = length(vFogW - cameraPosition);
  // the darker the higher: the crown is a shape against the sky, its foot lost in the ground haze
  float h = smoothstep(2., 30., vFogW.y);
  vec3 dark = uFogCol * mix(.62, .34, h) + uFogMoon * .05;
  gl_FragColor.rgb = mix(fo, dark, smoothstep(${near.toFixed(1)}, ${far.toFixed(1)}, L) * ${k.toFixed(2)} * mix(.55, 1., h)); }
#endif`);
  });
}

/** Cloth that hangs from its origin (down -y) and moves in the wind; instanced (each instance its own phase). */
export function windCloth<T extends Mat | THREE.MeshDepthMaterial>(m: T, gust = 1): T {
  return extend<T>(m, 'wind' + gust, s => {
    s.uniforms.uTime = SHARED.uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <project_vertex>', `{
  float hang = clamp(-position.y, 0., 1.4);
#ifdef USE_INSTANCING
  vec2 ip = instanceMatrix[3].xz;
#else
  vec2 ip = vec2(0.);
#endif
  float ph = uTime * 1.7 + ip.x * .37 + ip.y * .23, g = .6 + .4 * sin(uTime * .31 + ip.x * .05);
  float w = hang * hang * ${gust.toFixed(2)} * g;
  transformed.x += w * (.16 * sin(ph) + .05 * sin(ph * 2.9 + position.y * 5.));
  transformed.z += w * (.1 + .1 * sin(ph * 1.3 + 1.) + .04 * sin(ph * 3.7 + position.y * 7. + position.x * 20.));
  transformed.y += w * .03 * sin(ph * 2.1);
}
#include <project_vertex>`);
  });
}

/** Crows: `n` black birds wheeling on rings round `centres` (each [x, y, z, radius]), at their own speeds and heights; most glide, a few flap. */
export function makeCrows(centres: [number, number, number, number][], n: number): THREE.Mesh {
  // one bird: a body, a tail, two wings of two panels each (the inner panel and the hand), in its own space (+z forward, +x left wing)
  const pos: number[] = [], wing: number[] = [];
  const tri = (a: number[], b: number[], c: number[], w: number) => { pos.push(...a, ...b, ...c); wing.push(w, w, w); };
  const body = [[0, 0, 0.22], [0.05, 0, 0], [0, 0.04, 0], [-0.05, 0, 0], [0, -0.03, 0], [0, 0, -0.16]];
  const [nose, l, up, rr, dn, back] = body;
  for (const [a, b] of [[l, up], [up, rr], [rr, dn], [dn, l]]) { tri(nose, a, b, 0); tri(back, b, a, 0); }
  tri([0, 0.01, -0.12], [0.07, 0, -0.3], [-0.07, 0, -0.3], 0); // tail
  for (const s of [1, -1]) {
    // inner panel (w = s * 1), hand (w = s * 2: moves more), ragged trailing edge
    tri([0.03 * s, 0.01, 0.08], [0.3 * s, 0.02, 0.02], [0.03 * s, 0.01, -0.06], s * 1);
    tri([0.3 * s, 0.02, 0.02], [0.28 * s, 0.01, -0.1], [0.03 * s, 0.01, -0.06], s * 1);
    tri([0.3 * s, 0.02, 0.02], [0.55 * s, 0.0, -0.04], [0.28 * s, 0.01, -0.1], s * 2);
    tri([0.55 * s, 0.0, -0.04], [0.46 * s, 0.0, -0.13], [0.28 * s, 0.01, -0.1], s * 2);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aWing', new THREE.Float32BufferAttribute(wing, 1));
  const aC = new Float32Array(n * 4), aR = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const c = centres[i % centres.length];
    aC.set([c[0], c[1] + (Math.random() - 0.5) * 8, c[2], c[3] * (0.6 + Math.random() * 0.6)], i * 4);
    aR.set([Math.random() * 6.28, (0.12 + Math.random() * 0.1) * (Math.random() < 0.5 ? -1 : 1), Math.random(), 0.9 + Math.random() * 0.5], i * 4);
  }
  g.setAttribute('aC', new THREE.InstancedBufferAttribute(aC, 4));
  g.setAttribute('aR', new THREE.InstancedBufferAttribute(aR, 4));
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uT: FOG.uFogP, uFog: FOG.uFogCol },
    vertexShader: `attribute float aWing; attribute vec4 aC, aR; uniform vec4 uT; varying float vD;
void main(){
  float t = uT.w, a = aR.x + t * aR.y, sp = sign(aR.y);
  // flaps in bouts: most of the time gliding with the wings held a little up
  float bout = smoothstep(.55, .75, sin(t * .5 + aR.z * 20.)), flap = sin(t * 9. * aR.w + aR.z * 30.) * bout;
  vec3 p = position * 1.6;
  float lift = (abs(aWing) > 0. ? (.12 + .55 * flap) : 0.) * abs(aWing) * .5;
  p.y += abs(p.x) * lift * 1.6;
  vec3 c = vec3(aC.x + cos(a) * aC.w, aC.y + sin(t * .3 + aR.z * 9.) * 2.5, aC.z + sin(a) * aC.w);
  vec3 fw = normalize(vec3(-sin(a), 0., cos(a)) * sp), side = normalize(cross(vec3(0., 1., 0.), fw));
  float bank = .35 * sp;
  vec3 upv = normalize(vec3(0., 1., 0.) * cos(bank) + side * sin(bank));
  side = normalize(cross(upv, fw));
  vec3 w = c + side * p.x + upv * p.y + fw * p.z;
  vec4 mv = viewMatrix * vec4(w, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uFog; varying float vD; void main(){ gl_FragColor = vec4(mix(vec3(.012,.011,.012), uFog * .7, smoothstep(30., 260., vD) * .7), 1.); }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false;
  return mesh;
}

/** A beacon over a thing to take, so it reads from 15 m: a soft column of light standing up from it (turned to the lens about the vertical),
 *  motes rising in it, and a glint on the thing that comes and goes. `col` is its colour (HDR), `h` the column's height. */
export function makeBeacon(at: THREE.Vector3, col: THREE.Color, h = 3.2): THREE.Mesh {
  const n = 14, g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  // instance 0: the column; 1: the glint; the rest: motes
  const k = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) k.set([i === 0 ? 0 : i === 1 ? 1 : 2, Math.random(), (Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.35], i * 4);
  g.setAttribute('aK', new THREE.InstancedBufferAttribute(k, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: FOG.uFogP, uC: { value: col }, uP: { value: at.clone() }, uH: { value: h } },
    vertexShader: `attribute vec4 aK; uniform vec4 uT; uniform vec3 uP; uniform float uH; varying vec2 u; varying float kind, a;
void main(){ u = position.xy + vec2(.5, 0.); kind = aK.x; vec3 r = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0]));
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vec3 w;
  if (kind < .5) { w = uP + r * position.x * .7 + vec3(0., position.y * uH, 0.); a = 1.; }
  else if (kind < 1.5) { float s = .35 + .25 * sin(uT.w * 2.3); w = uP + vec3(0., .08, 0.) + (r * position.x + up * (position.y - .5)) * s; a = pow(max(0., sin(uT.w * 1.7 + 1.3)), 6.) * .9 + .25; }
  else { float t = fract(uT.w * (.12 + .1 * aK.y) + aK.y); w = uP + vec3(aK.z * (1. + t), t * uH * .8, aK.w * (1. + t)) + (r * position.x + up * (position.y - .5)) * .05; a = smoothstep(0., .1, t) * (1. - t); }
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: `uniform vec3 uC; varying vec2 u; varying float kind, a;
void main(){ float b;
  if (kind < .5) { float x = abs(u.x - .5) * 2.; b = pow(max(0., 1. - x), 2.2) * pow(max(0., 1. - u.y), 1.6) * smoothstep(0., .06, u.y) * (.55 + 1.4 * exp(-u.y * 9.)); }
  else { float d = length(u - .5) * 2.; b = (kind < 1.5 ? exp(-d * d * 9.) + .5 * max(0., 1. - abs(u.x - .5) * 40.) * (1. - d) + .5 * max(0., 1. - abs(u.y - .5) * 40.) * (1. - d) : exp(-d * d * 6.) * 1.6) * a * 1.8; }
  gl_FragColor = vec4(uC * b, 1.); }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6;
  return mesh;
}
