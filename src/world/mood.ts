// The light of a region: the sun and sky, the fog, the exposure, the environment. The boss pages' night is what main.ts sets up; a region's mood
// ('ash': a grey ash dusk, a low pale amber horizon under heavy cloud, the banyan a dark shape against it; 'hub': the cremation ground at nightfall)
// changes those objects in place. The fog's glow slots (FOG.uGlowP) are the page's (src/explore.ts), set from the lights in the reach.
import * as THREE from 'three';
import type { Ctx } from '../core/boot.ts';
import { FOG } from '../render/surface.ts';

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
  burning: {
    moonDir: [-0.42, 0.34, -0.84], moon: [0xaec8e0, 2.2], hemi: [0xa4b5c8, 0x442a25, 0.94], kick: [0xff9555, 0.92],
    fogCol: [0.095, 0.12, 0.15], fogMoon: [0.24, 0.15, 0.11], fogP: [0.0024, 0.007, 0.42], exposure: 1.22, env: 0.58,
    dome: { zenith: [0.025, 0.043, 0.065], horizon: [0.22, 0.17, 0.16], glow: [0.72, 0.23, 0.055] },
  },
  ash: {
    moonDir: [0.1, 0.2, -0.97], moon: [0xffcfa8, 2.2], hemi: [0xc4bcb4, 0x3a3430, 1.0], kick: [0x9aa4b8, 0.8],
    fogCol: [0.3, 0.275, 0.26], fogMoon: [0.42, 0.24, 0.11], fogP: [0.00028, 0.0035, 0.5], exposure: 1.45, env: 0.7,
    dome: { zenith: [0.1, 0.095, 0.105], horizon: [0.46, 0.4, 0.35], glow: [0.55, 0.3, 0.14] },
  },
  river: {
    moonDir: [0.20, 0.115, -0.97], moon: [0xbadbf5, 2.15], hemi: [0xa5c5dd, 0x333549, 0.72], kick: [0xe19c68, 0.68],
    fogCol: [0.045, 0.095, 0.13], fogMoon: [0.12, 0.15, 0.18], fogP: [0.0045, 0.007, 0.43], exposure: 1.22, env: 0.55,
    dome: { zenith: [0.008, 0.025, 0.048], horizon: [0.054, 0.112, 0.16], glow: [0.09, 0.10, 0.12] },
  },
  hill: {
    moonDir: [-0.54, 0.37, -0.75], moon: [0xffbd87, 2.55], hemi: [0xb2c2c4, 0x79493a, 1.0], kick: [0xa7bcee, 0.91],
    fogCol: [0.15, 0.108, 0.115], fogMoon: [0.40, 0.20, 0.09], fogP: [0.0028, 0.009, 0.43], exposure: 1.24, env: 0.64,
    dome: { zenith: [0.029, 0.047, 0.081], horizon: [0.23, 0.141, 0.141], glow: [0.54, 0.26, 0.105] },
  },
  hub: {
    moonDir: [0.05, 0.12, -0.99], moon: [0xffb888, 1.5], hemi: [0x9a9088, 0x2a2420, 0.55], kick: [0x8a90a4, 0.55],
    fogCol: [0.13, 0.105, 0.1], fogMoon: [0.3, 0.15, 0.06], fogP: [0.0014, 0.006, 0.5], exposure: 1.7, env: 0.45,
    dome: { zenith: [0.035, 0.035, 0.045], horizon: [0.2, 0.15, 0.12], glow: [0.4, 0.2, 0.08] },
  },
};

export class Moods {
  private c: Ctx;
  private dome: THREE.Mesh | null = null;
  private envTex: THREE.Texture | null = null;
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
    if (!L) {
      c.moonDir.copy(this.base.moonDir); FOG.uMoonDir.value.copy(c.moonDir);
      c.moon.color.setHex(this.base.moon[0]); c.moon.intensity = this.base.moon[1];
      c.hemi.color.setHex(this.base.hemi[0]); c.hemi.groundColor.setHex(this.base.hemi[1]); c.hemi.intensity = this.base.hemi[2];
      c.kick.color.setHex(this.base.kick[0]); c.kick.intensity = this.base.kick[1];
      FOG.uFogCol.value.copy(this.base.fogCol); FOG.uFogMoon.value.copy(this.base.fogMoon); FOG.uFogP.value.copy(this.base.fogP);
      c.post.exposure.value = this.base.exposure; c.scene.environment = this.base.env; c.scene.environmentIntensity = this.base.envK; c.sky.visible = true;
      return;
    }
    c.moonDir.set(...L.moonDir).normalize(); FOG.uMoonDir.value.copy(c.moonDir);
    c.moon.color.setHex(L.moon[0]); c.moon.intensity = L.moon[1];
    c.hemi.color.setHex(L.hemi[0]); c.hemi.groundColor.setHex(L.hemi[1]); c.hemi.intensity = L.hemi[2];
    c.kick.color.setHex(L.kick[0]); c.kick.intensity = L.kick[1];
    FOG.uFogCol.value.setRGB(...L.fogCol); FOG.uFogMoon.value.setRGB(...L.fogMoon); FOG.uFogP.value.set(L.fogP[0], L.fogP[1], L.fogP[2], FOG.uFogP.value.w);
    c.post.exposure.value = L.exposure;
    c.sky.visible = false;
    this.dome = this.makeDome(L);
    c.scene.add(this.dome);
    // the environment (what the surfaces reflect) from the same dome
    this.envTex?.dispose();
    const s = new THREE.Scene(), d = this.makeDome(L); d.material.depthTest = false; s.add(d);
    const p = new THREE.PMREMGenerator(c.renderer); this.envTex = p.fromScene(s, 0.02, 0.1, 500).texture; p.dispose();
    c.scene.environment = this.envTex; c.scene.environmentIntensity = L.env;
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
  // heavy ash cloud: dark bands drifting over the glow
  vec2 q = r.xz / (r.y + .3); float cl = fbm(vec3(q * 1.3 + uT.w * .004, uT.w * .006));
  float cover = smoothstep(.35, .7, cl) * smoothstep(0., .25, r.y);
  c = mix(c, c * .45 + uZ * .5, cover * .75);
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
