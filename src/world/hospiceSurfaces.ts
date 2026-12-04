import * as THREE from 'three';
import { HOSPICE_STAIRS } from './regions/hillRoad.ts';

/** A curtain hung on two loops. The top sags between the loops and the folds widen below the rail. */
export function wardCurtain(simple: boolean) {
  const columns = simple ? 10 : 18;
  const rows = simple ? 7 : 12;
  const geo = new THREE.PlaneGeometry(1, 1, columns, rows);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      u = x + 0.5,
      v = 0.5 - pos.getY(i);
    const hang = Math.sin(Math.PI * u);
    const fold = Math.sin(u * 6.4 * Math.PI + 0.67 * v);
    const hem = Math.max(0, (v - 0.83) / 0.17);
    pos.setXYZ(
      i,
      x * (0.89 + 0.17 * v) + 0.033 * v * v,
      -v - 0.072 * hang * (1 - 0.5 * v) + hem * (0.027 * fold + 0.019 * x),
      (0.015 + 0.072 * v + 0.025 * hang) * fold + 0.039 * v * v
    );
  }
  geo.computeVertexNormals();
  // One material ID per triangle. Keep the narrow woven borders distinct after the wind deforms the panel.
  const sheet = geo.toNonIndexed();
  geo.dispose();
  const uv = sheet.getAttribute('uv'),
    info = new Uint8Array(uv.count * 4);
  for (let i = 0; i < uv.count; i += 3) {
    const v = (uv.getY(i) + uv.getY(i + 1) + uv.getY(i + 2)) / 3;
    const mat = v < 1 / rows ? 53 : v < 2 / rows ? 6 : 52;
    for (let j = 0; j < 3; j++) info.set([224, 126, 0, mat], (i + j) * 4);
  }
  sheet.setAttribute('aInfo', new THREE.Uint8BufferAttribute(info, 4, true));
  return sheet;
}

/** World-space wear ties the procession of steps to the landing and the wash stand to the beds. */
export function hospiceStone(mat: THREE.MeshStandardMaterial, shore: boolean) {
  const compile = mat.onBeforeCompile,
    key = mat.customProgramCacheKey();
  const stairs = shore ? HOSPICE_STAIRS.landing : HOSPICE_STAIRS.ward;
  const { tread, riser } = HOSPICE_STAIRS;
  mat.onBeforeCompile = (s, renderer) => {
    compile.call(mat, s, renderer);
    s.fragmentShader = s.fragmentShader.replace(
      'diffuseColor.rgb = alb;',
      `
      float tread = ${stairs.level.toFixed(2)} + clamp(ceil((${stairs.foot.toFixed(2)} - cityP.z) / ${tread.toFixed(2)}), 0., ${stairs.count.toFixed(1)}) * ${riser.toFixed(2)};
      if (cityUp > .7 && abs(cityP.y-tread) < .07 && (vId == 67. || vId == 16.)) {
        // The crown of a slab is rubbed pale and smooth. Dust survives in its hollows and along the edges.
        float grain = clamp(.5 + (veil-.5)*2.8 + (streak-.5)*1.1,0.,1.);
        float track = ${
          shore
            ? 'mix(3.6,-.28,smoothstep(-1.5,7.,-cityP.z)) + .28*sin(cityP.z*.49)'
            : '.53*sin(cityP.z*.36) + .55*smoothstep(0.,7.,cityP.z)'
        };
        float busy = 1.-smoothstep(.73,2.63,abs(cityP.x-track) + grain*.72);
        float polish = busy * (.57+.43*grain);
        alb = mix(alb, alb * vec3(1.18,1.13,1.05) + vec3(.013,.010,.006), polish*.82);
        rgh = mix(rgh,.52,polish*.57);
        g *= 1.-.26*polish;
        float edgeDust = smoothstep(.32,.78,grain)*(1.-busy);
        alb = mix(alb,vec3(.146,.123,.106)*(.69+.40*tc.g),.28*edgeDust);
        ${
          shore
            ? 'float damp = smoothstep(1.,9.,cityP.z) * (.25 + .75 * grain);'
            : 'float damp = (1.-smoothstep(.42,1.36,length((cityP.xz-vec2(-6.45,-11.01))*vec2(.86,1.35))+grain*.32)) * (.42+.58*grain);'
        }
        alb *= 1.-damp*.47;
        rgh = mix(rgh,.31,damp*.7);
      }
      diffuseColor.rgb = alb;`
    );
  };
  mat.customProgramCacheKey = () => key + '-hospice-treads-' + Number(shore);
  return mat;
}
