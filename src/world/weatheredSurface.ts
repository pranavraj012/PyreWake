import * as THREE from 'three';
import type { Tier } from '../core/quality.ts';
import type { TexSet } from '../render/assets.ts';
import { surface, type SurfOpt } from '../render/surface.ts';
import type { Prop } from './reach.ts';

/** Ash and charcoal settle around the actual pyres in each reach. Bake their footprint once rather
 * than walking through a light or decal list in the fragment shader. */
export function pyreScorch(props: Prop[]) {
  const pyres = props.filter(p => p.model.startsWith('ashPyre'));
  if (!pyres.length) return undefined;
  const x0 = Math.min(...pyres.map(p => p.x)) - 10, z0 = Math.min(...pyres.map(p => p.z)) - 10;
  const w = Math.max(...pyres.map(p => p.x)) + 10 - x0, h = Math.max(...pyres.map(p => p.z)) + 10 - z0;
  const size = 96, mask = new Uint8Array(size * size * 2);
  for (let iz = 0; iz < size; iz++) for (let ix = 0; ix < size; ix++) {
    const x = x0 + w * (ix + .5) / size, z = z0 + h * (iz + .5) / size;
    let coal = 0, plume = 0;
    for (const p of pyres) {
      const s = p.s ?? 1, dx = (x - p.x) / s, dz = (z - p.z) / s;
      coal = Math.max(coal, Math.exp(-(dx * dx * .131 + dz * dz * .105)));
      plume = Math.max(plume, Math.exp(-((dx - 2.1) ** 2 * .093 + (dz + 1.1) ** 2 * .32)));
    }
    mask[(iz * size + ix) * 2] = Math.round(255 * coal);
    mask[(iz * size + ix) * 2 + 1] = Math.round(255 * plume);
  }
  const texture = new THREE.DataTexture(mask, size, size, THREE.RGFormat);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return { texture, space: new THREE.Vector4(x0, z0, 1 / w, 1 / h) };
}

/** Apply the world treatment to the reach's own material instance. Both the small-scale normal detail
 * and the broad deposits use the same scanned stone and ash layers as the combat spaces. */
export function weatherMaterial(mat: THREE.MeshStandardMaterial, stoneJoints: boolean, scorch?: ReturnType<typeof pyreScorch>) {
  const compile = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (s, renderer) => {
    compile.call(mat, s, renderer);
    if (scorch) {
      s.uniforms.uPyreScorch = { value: scorch.texture };
      s.uniforms.uPyreSpace = { value: scorch.space };
      s.fragmentShader = 'uniform sampler2D uPyreScorch; uniform vec4 uPyreSpace;\n' + s.fragmentShader;
    }
    s.fragmentShader = s.fragmentShader.replace('diffuseColor.rgb = alb;', `
      vec3 cityP = vFogW;
      vec3 cityNormal = normalize(vWN);
      float cityUp = smoothstep(.45,.80,cityNormal.y);
      float veil = texture(uNrm, vec3(cityP.xz * .086 + cityP.y*.013,1.)).r;
      float streak = texture(uNrm, vec3(cityP.xz * vec2(.18,.035) + cityP.y*.017,0.)).g;
      float ashMask = smoothstep(.43,.62,veil*.63+streak*.37);
      float charPatch = smoothstep(.47,.61,texture(uNrm,vec3(cityP.xz*.11-.43,3.)).g);
      if (cityUp>.01 && (vId==21. || vId==70. || vId==65. || vId==69. || vId==71. || vId==16. || vId==36. || vId==67.)) {
        float lay = ashMask*cityUp;
        alb *= 1.-.24*charPatch*cityUp;
        alb = mix(alb,vec3(.17,.157,.134)*(.65+.4*tc.g),lay*.55);
        rgh = mix(rgh,.94,lay*.62);
        ${scorch ? `
        vec2 deposit=texture(uPyreScorch,(cityP.xz-uPyreSpace.xy+(vec2(veil,streak)-.5)*.9)*uPyreSpace.zw).rg;
        alb=mix(alb,vec3(.14,.136,.13)*(.64+.44*tc.r),smoothstep(.22,.72,deposit.g)*.68);
        alb=mix(alb,vec3(.024,.022,.021)*(.54+.72*tc.r),smoothstep(.11,.73,deposit.r)*(.84+.16*charPatch));
        ` : ''}
      }
      ${stoneJoints ? `
      if (cityUp<.7 && vId>=65. && vId<=67.) {
        vec2 plane = abs(cityNormal.x)>abs(cityNormal.z) ? cityP.zy : cityP.xy;
        float scale = vId==66. ? .81 : 1.;
        vec2 course = plane*vec2(.88,2.02)*scale;
        course += vec2(veil-.5,streak-.5)*.07;
        course.x += mod(floor(course.y),2.)*.47 + .14*sin(floor(course.y)*17.2);
        vec2 joint = min(fract(course),1.-fract(course));
        vec2 aa = max(fwidth(course)*.85,vec2(.004));
        vec2 cut = 1.-smoothstep(vec2(.004),aa+vec2(.021),joint);
        float mortar = max(cut.x,cut.y)*(1.-smoothstep(.32,.75,max(aa.x,aa.y)));
        float lime = vId==66. ? smoothstep(.44,.56,veil)*.84 : 0.;
        float seam = mortar*(1.-lime)*(1.-cityUp);
        float rubble = fract(sin(dot(floor(course),vec2(18.93,71.17)))*13758.5);
        alb *= (1.-.46*seam) * mix(.86+ .20*rubble,1.,lime);
        alb *= 1.-.26*smoothstep(.47,.61,streak)*(1.-cityUp);
        rgh=mix(rgh,.97,seam);
      }` : ''}
      diffuseColor.rgb = alb;`);
  };
  mat.customProgramCacheKey = () => key + '-city-weather-' + Number(stoneJoints) + Number(!!scorch);
  mat.needsUpdate = true;
  return mat;
}

export function weatheredSurface(tex: TexSet, tier: Tier, opts: SurfOpt, stoneJoints = true) {
  return weatherMaterial(surface(tex, tier, opts), stoneJoints);
}
