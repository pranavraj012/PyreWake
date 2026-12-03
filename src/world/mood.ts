// The light of a region: the sun and sky, the fog, the exposure, the environment. The boss pages' night is what main.ts sets up; a region's mood
// ('ash': a grey ash dusk, a low pale amber horizon under heavy cloud, the banyan a dark shape against it; 'hub': the cremation ground at nightfall)
// changes those objects in place. The fog's glow slots (FOG.uGlowP) are the page's (src/explore.ts), set from the lights in the reach.
import * as THREE from 'three';
import type { Ctx } from '../core/boot.ts';
import { FOG, RIM } from '../render/surface.ts';

interface Look {
  moonDir: [number, number, number];
  moon: [number, number];
  hemi: [number, number, number];
  kick: [number, number];
  fogCol: [number, number, number];
  fogMoon: [number, number, number];
  fogP: [number, number, number];
  exposure: number;
  env: number;
  /** The dome: its colour at the zenith, at the horizon, and the glow where the sun went down. */
  dome: { zenith: [number, number, number]; horizon: [number, number, number]; glow: [number, number, number] };
}

const LOOKS: Record<string, Look> = {
  ember: {
    moonDir: [-0.64, 0.51, -0.56], moon: [0xcdc3dc, 2.1], hemi: [0xabaac2, 0x4a352d, 0.79], kick: [0xffab68, 1.15],
    fogCol: [0.056, 0.045, 0.070], fogMoon: [0.22, 0.13, 0.08], fogP: [0.0027, 0.006, 0.50], exposure: 1.18, env: 0.5,
    dome: { zenith: [0.013, 0.014, 0.031], horizon: [0.109, 0.069, 0.078], glow: [0.44, 0.17, 0.042] },
  },
  dawn: {
    moonDir: [0.69, 0.24, -0.68], moon: [0xffd5a6, 2.9], hemi: [0xc9d9ed, 0x6c5844, 1.07], kick: [0xedc9a2, 0.62],
    fogCol: [0.22, 0.245, 0.27], fogMoon: [0.34, 0.24, 0.15], fogP: [0.0017, 0.0039, 0.56], exposure: 1.26, env: 0.65,
    dome: { zenith: [0.104, 0.18, 0.27], horizon: [0.39, 0.365, 0.32], glow: [0.85, 0.49, 0.19] },
  },
  burning: {
    moonDir: [0.58, 0.52, -0.63], moon: [0xb4cadb, 2.45], hemi: [0xb0bfd0, 0x4a3934, 0.85], kick: [0xffbb84, 0.75],
    fogCol: [0.071, 0.09, 0.108], fogMoon: [0.20, 0.14, 0.10], fogP: [0.0026, 0.005, 0.48], exposure: 1.18, env: 0.54,
    dome: { zenith: [0.028, 0.048, 0.085], horizon: [0.16, 0.156, 0.169], glow: [0.55, 0.20, 0.065] },
  },
  ash: {
    moonDir: [-0.52, 0.29, -0.80], moon: [0xffce9c, 2.45], hemi: [0xabbacb, 0x4b443d, 0.84], kick: [0xa3b4c9, 0.68],
    fogCol: [0.142, 0.155, 0.167], fogMoon: [0.31, 0.222, 0.141], fogP: [0.00046, 0.0028, 0.54], exposure: 1.26, env: 0.56,
    dome: { zenith: [0.048, 0.068, 0.094], horizon: [0.254, 0.24, 0.224], glow: [0.48, 0.27, 0.13] },
  },
  river: {
    moonDir: [0.20, 0.115, -0.97], moon: [0xbadbf5, 2.15], hemi: [0xa5c5dd, 0x333549, 0.72], kick: [0xe19c68, 0.68],
    fogCol: [0.045, 0.095, 0.13], fogMoon: [0.12, 0.15, 0.18], fogP: [0.0045, 0.007, 0.43], exposure: 1.22, env: 0.55,
    dome: { zenith: [0.008, 0.025, 0.048], horizon: [0.054, 0.112, 0.16], glow: [0.09, 0.10, 0.12] },
  },
  hill: {
    moonDir: [-0.60, 0.46, -0.65], moon: [0xffcda5, 2.45], hemi: [0xb4c6d4, 0x53473e, 0.86], kick: [0xa7bcee, 0.74],
    fogCol: [0.15, 0.108, 0.115], fogMoon: [0.40, 0.20, 0.09], fogP: [0.0028, 0.009, 0.43], exposure: 1.24, env: 0.64,
    dome: { zenith: [0.029, 0.047, 0.081], horizon: [0.23, 0.141, 0.141], glow: [0.54, 0.26, 0.105] },
  },
  hub: {
    moonDir: [-0.54, 0.34, -0.76], moon: [0xffcb9b, 2.22], hemi: [0xaebdcc, 0x483c32, 0.84], kick: [0xb3bac8, 0.68],
    fogCol: [0.112, 0.12, 0.138], fogMoon: [0.26, 0.161, 0.088], fogP: [0.0011, 0.0038, 0.55], exposure: 1.25, env: 0.51,
    dome: { zenith: [0.034, 0.052, 0.087], horizon: [0.183, 0.15, 0.142], glow: [0.49, 0.22, 0.09] },
  },
};

export class Moods {
  private c: Ctx;
  private dome: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> | null = null;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private baseRim = RIM.value.clone();
  private now = '';
  /** The night the boss pages use, kept so a region can give it back. */
  private base: { moonDir: THREE.Vector3; moon: [number, number]; hemi: [number, number, number]; kick: [number, number]; fogCol: THREE.Color; fogMoon: THREE.Color; fogP: THREE.Vector4; exposure: number; env: THREE.Texture | null; envK: number };

  constructor(c: Ctx) {
    this.c = c;
    this.base = {
      moonDir: c.moonDir.clone(), moon: [c.moon.color.getHex(), c.moon.intensity], hemi: [c.hemi.color.getHex(), c.hemi.groundColor.getHex(), c.hemi.intensity],
      kick: [c.kick.color.getHex(), c.kick.intensity], fogCol: FOG.uFogCol.value.clone(), fogMoon: FOG.uFogMoon.value.clone(), fogP: FOG.uFogP.value.clone(),
      exposure: c.post.exposure.value, env: c.scene.environment, envK: c.scene.environmentIntensity,
    };
  }

  /** Sets the light for a mood name ('night' or unknown: the boss pages' own). */
  apply(name: string): void {
    if (name === this.now) return;
    this.now = name;
    const { c } = this, L = LOOKS[name];
    this.dome?.removeFromParent();
    this.dome?.geometry.dispose(); this.dome?.material.dispose(); this.dome = null;
    this.envTarget?.dispose(); this.envTarget = null;
    if (!L) {
      RIM.value.copy(this.baseRim);
      c.moonDir.copy(this.base.moonDir); FOG.uMoonDir.value.copy(c.moonDir);
      c.moon.color.setHex(this.base.moon[0]); c.moon.intensity = this.base.moon[1];
      c.hemi.color.setHex(this.base.hemi[0]); c.hemi.groundColor.setHex(this.base.hemi[1]); c.hemi.intensity = this.base.hemi[2];
      c.kick.color.setHex(this.base.kick[0]); c.kick.intensity = this.base.kick[1];
      FOG.uFogCol.value.copy(this.base.fogCol); FOG.uFogMoon.value.copy(this.base.fogMoon); FOG.uFogP.value.copy(this.base.fogP);
      c.post.exposure.value = this.base.exposure; c.scene.environment = this.base.env; c.scene.environmentIntensity = this.base.envK; c.sky.visible = true;
      return;
    }
    c.moonDir.set(...L.moonDir).normalize(); FOG.uMoonDir.value.copy(c.moonDir);
    RIM.value.set(0.29, 0.35, 0.43, 0.27);
    c.moon.color.setHex(L.moon[0]); c.moon.intensity = L.moon[1];
    c.hemi.color.setHex(L.hemi[0]); c.hemi.groundColor.setHex(L.hemi[1]); c.hemi.intensity = L.hemi[2];
    c.kick.color.setHex(L.kick[0]); c.kick.intensity = L.kick[1];
    FOG.uFogCol.value.setRGB(...L.fogCol); FOG.uFogMoon.value.setRGB(...L.fogMoon); FOG.uFogP.value.set(L.fogP[0], L.fogP[1], L.fogP[2], FOG.uFogP.value.w);
    c.post.exposure.value = L.exposure;
    c.sky.visible = false;
    this.dome = this.makeDome(L);
    c.scene.add(this.dome);
    // the environment (what the surfaces reflect) from the same dome
    const s = new THREE.Scene(), d = this.makeDome(L); d.material.depthTest = false; s.add(d);
    const p = new THREE.PMREMGenerator(c.renderer); this.envTarget = p.fromScene(s, 0.02, 0.1, 500); p.dispose();
    d.geometry.dispose(); d.material.dispose();
    c.scene.environment = this.envTarget.texture; c.scene.environmentIntensity = L.env;
  }

  private makeDome(L: Look): THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      defines: L === LOOKS.river ? { RIVER_MOON: 1 } : {},
      uniforms: { uSun: { value: this.c.moonDir }, uZ: { value: new THREE.Color(...L.dome.zenith) }, uH: { value: new THREE.Color(...L.dome.horizon) }, uG: { value: new THREE.Color(...L.dome.glow) }, uT: FOG.uFogP },
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 uSun, uZ, uH, uG; uniform vec4 uT;
float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
float n(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+vec3(7.1,3.3,1.7); a*=.5; } return s; }
void main(){ vec3 r = normalize(d); float y = max(r.y, 0.), s = max(dot(r, uSun), 0.);
  vec3 c = mix(uH, uZ, pow(y, .5)) + uG * pow(s, 8.) * exp(-y * 4.) + uG * .2 * pow(s, 2.);
  // A low sheet of smoke in front of a higher streaked cloud deck. A displaced sample picks out
  // the sunward edge. The horizon stays pale through the gaps between roofs and broken arches.
  vec2 q = r.xz / (max(r.y,0.) + .13);
  vec3 p = vec3(q.x*.62 + uT.w*.0015, q.y*1.56, 1.37);
  float high = fbm(p * .61 + vec3(2.,-.2,1.));
  float cl = fbm(p + high*.74);
  float nearSun = pow(s, 5.);
  float cover = smoothstep(.37, .70, cl) * smoothstep(-.018, .092, r.y);
  float silver = max(0.,cl-fbm(p + high*.74 + vec3(uSun.x*.24, uSun.z*.24,.04))) * 4.8;
  c = mix(c,c*.71 + uZ*.16,high*.60);
  c = mix(c, mix(uZ*.57,uH*.30,pow(1.-y,3.)) + (uH*.4+uG*nearSun)*silver, cover*.87);
  c += uG * pow(s, 100.) * (1.-cover) *.25;
#ifdef RIVER_MOON
  float disc = length(r - uSun);
  float cloud = fbm(vec3(r.xz * 8.0, r.y * 32.0 + uT.w * 0.009));
  c += vec3(.67,.78,.82) * (.26 * exp(-disc * 22.) + 1.4 * (1. - smoothstep(.021,.023,disc))) * (.48 + .52 * cloud);
#endif
  if (r.y < 0.) c = mix(c, uH * .35, smoothstep(0., -.08, r.y));
  gl_FragColor = vec4(c, 1.); }`,
    });
    const m = new THREE.Mesh(new THREE.SphereGeometry(450, 40, 24), mat);
    m.frustumCulled = false; m.renderOrder = -10;
    return m;
  }

  /** Keeps the dome round the lens. */
  update(camPos: THREE.Vector3): void { this.dome?.position.copy(camPos); }
}
