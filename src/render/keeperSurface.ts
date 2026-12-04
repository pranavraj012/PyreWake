// Rest-space pigments stay registered to the sculpt when the head turns or the skin changes LOD.
export const keeperSkin = /* glsl */ `
  vec2 mm = (vRest.xy - vec2(0., 1.676)) * 1000.;
  float ax = abs(mm.x), eyeY = mm.x > 0. ? 1.2 : 0.;
  float grain = clamp(dot(rel,vec3(.30,.59,.11)) * .5, .10, .95);
  float front = smoothstep(.042,.079,vRest.z);
  alb = vA.rgb * (.47 + .56 * clamp(rel, .44, 1.8));
  // Cooler orbital skin and an irregular warm flush over the cheekbone.
  vec2 malarAt = vec2((ax - 40. + mm.y * .1) / 22., (mm.y + 29. + ax * .11) / 14.);
  vec2 orbitAt = vec2((ax - 29.) / 17., (mm.y - eyeY + 9.) / 5.5);
  float cheek = exp(-dot(malarAt,malarAt)) * front * (.61 + .39 * grain);
  float orbitTint = exp(-dot(orbitAt,orbitAt)) * front;
  alb = mix(alb, alb * vec3(1.15,.88,.82), cheek * .62);
  alb = mix(alb, alb * vec3(.65,.82,.94), orbitTint * .43);
  float stubble = (1. - smoothstep(.10,.49,mk)) * smoothstep(.009,.066,vRest.z);
  float moustache = exp(-pow(abs(mm.y + 53.5 + ax * .31) / 4.8, 2.))
    * smoothstep(1.,6.,ax) * (1. - smoothstep(14.,26.,ax));
  stubble = max(stubble, .69 * moustache * front);
  // Small, irregularly spaced follicles pick up cool ash against the warm jaw.
  vec2 follicles = vec2(mm.x * .84 + mm.y * .16, mm.y * .72);
  vec2 cell = floor(follicles);
  vec2 jitter = fract(sin(vec2(dot(cell,vec2(42.31,19.17)),dot(cell,vec2(17.91,81.27)))) * 4375.3);
  vec2 hair = (fract(follicles) - (.24 + .52 * jitter)) * vec2(1.25,.78);
  float footprint = max(fwidth(follicles.x), fwidth(follicles.y));
  float fleck = (1. - smoothstep(.03, .24, length(hair))) * (1. - smoothstep(.56, 1.1, footprint));
  float scruff = smoothstep(.20,.82,texture(uNrm,vec3(mm * .047,8.)).x);
  alb = mix(alb, vec3(.061,.043,.032) * (.70 + grain * .74), stubble * (.69 + .12 * scruff));
  alb *= 1. - fleck * stubble * .59;
  float seamY = -67.4 - .62 * exp(-pow(abs(ax - 8.) / 6.25, 2.)) - 2.9 * smoothstep(13., 29., ax) - mm.x * .032;
  float fromLine = mm.y - seamY;
  float mouthWidth = max(0., 1. - pow(ax / 29., 2.));
  float cupid = 1.45 * exp(-pow(abs(ax - 7.8) / 4.9, 2.)) - .71 * exp(-pow(ax / 3.25, 2.));
  float upperLip = (3.1 + cupid) * mouthWidth, lowerLip = (5.6 - ax * .03) * mouthWidth;
  float vermilion = smoothstep(-lowerLip - .9, -lowerLip * .56, fromLine)
    * (1. - smoothstep(upperLip * .55, upperLip + 1.3, fromLine)) * smoothstep(.03,.29,mouthWidth) * front;
  float lower = 1. - smoothstep(-.65,.25,fromLine);
  vec3 lipTint = mix(vec3(.083,.035,.031), vec3(.137,.064,.054), lower);
  alb = mix(alb, lipTint * (.71 + .55 * grain) + alb * .23, vermilion * .77);
  float lowerLight = exp(-pow(ax / 17.5, 4.) - pow(abs(fromLine + 2.55) / 1.65, 2.));
  alb *= 1. + lowerLight * vermilion * (.13 + .11 * grain);
  float corners = exp(-pow(abs(ax - 25.3) / 4.2, 2.) - pow(abs(fromLine + .23) / 2.5, 2.)) * front;
  float seam = (1. - smoothstep(.14, 1.2, abs(fromLine))) * smoothstep(.02,.34,mouthWidth) * front;
  alb *= 1. - seam * (.59 + .12 * grain) - corners * .26;
  rgh = mix(rgh, mix(.88,.73,lower), max(vermilion * .74, seam));
  vec2 nostril = vec2((ax - 10.) / 4.9, (mm.y + 42.5 + (ax - 10.) * .23) / 2.2);
  alb *= 1. - .62 * exp(-dot(nostril,nostril)) * front;
  // Pigment thins at the brow ends and breaks across a small healed notch.
  float browT = clamp((ax - 8.) / 49., 0., 1.);
  float browY = eyeY + 9.2 + 4.8 * sin(browT * 3.3) - browT + (grain - .5) * 4.1;
  float browWidth = 2.4 * (1. - .65 * browT) + 1.6 * sin(browT * 3.14);
  float brow = (1. - smoothstep(browWidth * .25, browWidth + 1.7, abs(mm.y - browY)))
    * smoothstep(6.,14.,ax) * (1. - smoothstep(45.,58.,ax)) * front;
  if (mm.x > 0.) brow *= .48 + .52 * smoothstep(.5,2.4,abs(mm.x - 47. - (mm.y - 15.) * .3));
  float hairAngle = 1.8 + 2.4 * browT + .28 * sin(ax * .31);
  float hairPhase = ax * 4.1 - mm.y * hairAngle + (grain - .5) * 3.5 + 1.17 * sin(ax * 1.42);
  float browHair = .5 + .5 * cos(hairPhase);
  browHair = mix(browHair, .5, smoothstep(.44,2.1,fwidth(hairPhase)));
  alb = mix(alb, vec3(.028,.020,.015), brow * (.28 + .14 * browHair + .22 * grain));
  // Soot gathers under the lower lid. The thin lash line follows the edge that covers the cornea.
  float eyeU = (ax - 30.) / 14.2, opening = max(0., 1. - eyeU * eyeU);
  vec2 socket = vec2((ax - 30.) / 21., (mm.y - eyeY + 2.) / 10.5);
  float orbit = exp(-dot(socket,socket));
  float lash = (1. - smoothstep(.35,1.65,abs(mm.y - eyeY - eyeU * 1.25 - (mm.x > 0. ? 2.85 : 4.28) * opening)))
    * smoothstep(0.,.29,opening);
  alb *= 1. - front * (.24 * orbit + .46 * lash);
  float fireSide = step(0.,mm.x);
  vec2 burn = vec2((ax - 34. - (mm.y + 3.) * .2) / 19., (mm.y + 1.) / 17.);
  float smoke = exp(-dot(burn,burn)) * fireSide * front;
  alb = mix(alb, vec3(.065,.025,.016) * (.65 + .7 * grain), smoke * .58);
  vec2 heat = vec2((mm.x - 29.2) / 11., (mm.y - 1.9) / 6.3);
  eyeFire = exp(-dot(heat,heat)) * .15 * front * (.93 + .07 * sin(uTime * 9.1));
  float scarX = 44. + mm.y * .28 + sin(mm.y * .14);
  float oldScar = (1. - smoothstep(.45, 1.75, abs(mm.x - scarX))) * smoothstep(-43., -29., mm.y)
    * (1. - smoothstep(27., 35., mm.y)) * (1. - orbit) * front;
  alb = mix(alb, vec3(.19,.084,.054), oldScar * (.39 + grain * .30));
  // A thumb of pale ash rubbed across the brow. Creases and the skin grain show through it.
  float swipeY = (mm.y - 29. + mm.x * .13 + 2.3 * sin(mm.x * .063) + (grain - .5) * 8.) / 3.4;
  float ash = exp(-swipeY * swipeY - pow(abs(mm.x + 5.) / 29., 4.)) * front * smoothstep(.29,.67,grain);
  alb = mix(alb, vec3(.35,.31,.27), ash * .38);
  alb *= 1. - .34 * smoothstep(17.,52.,mm.y) * front;
  rgh = mix(rgh, .83, max(stubble * .7, ash));
  rgh += cheek * .09 + orbitTint * .05;
`;

// Signed pigment variations are centered on neutral gray. Lids, nostrils and lips use the sculpt.
export const keeperComplexion = /* glsl */ `
  vec2 complexionUv = vec2((vRest.x + .077) / .154, (1.753 - vRest.y) / .204);
  vec4 complexion = texture(uKeeperComplexion, complexionUv);
  float pigmentCoverage = complexion.a * smoothstep(.10,.62,rn.z) * front;
  vec3 pigment = complexion.rgb * 2. - 1.;
  alb *= 1. + pigment * (.91 * pigmentCoverage);
  keeperRelief = dot(pigment, vec3(.30,.58,.12)) * (.00016 * pigmentCoverage);
`;

export const keeperWool = /* glsl */ `
  // Sparse fibres and faded patches stay on the cloth as the hood follows the rig.
  vec3 yarn = vRest * vec3(275., 342., 281.);
  float crossThread = sin(yarn.y + sin(yarn.x - yarn.z) * .51) * sin(yarn.x + yarn.z);
  float coverage = 1. - smoothstep(.35, 1.5, length(fwidth(yarn)));
  float twillPhase = dot(vRest,vec3(281.,-437.,149.));
  float twill = cos(twillPhase + .40 * sin(yarn.x + yarn.z)) * (1. - smoothstep(.54,2.65,fwidth(twillPhase)));
  vec2 wearAt = vRest.xy * 6.5 + vRest.z * vec2(-5.7, 4.3);
  float wear = smoothstep(.34, .67, texture(uNrm, vec3(wearAt, 5.)).x * .54 + mv * .46);
  float nap = smoothstep(.45,.70, dot(tc,vec3(.34,.5,.16)) / max(.035,dot(vD.xyz,vec3(.34,.5,.16))) * .53);
  alb *= .68 + .50 * wear + .14 * crossThread * coverage + .10 * twill;
  alb = mix(alb, alb * vec3(1.29,1.20,1.04) + vec3(.010,.0072,.0050), wear * (.26 + nap * .28));
  if (vId == 74. || vId == 75.) {
    float turn = vId == 75. ? 1. : smoothstep(.49,.60,mk);
    float course = vId == 75. ? .24 : clamp((mk - .55) / .45, 0., 1.);
    vec2 opening = vec2(vRest.x * 12., (vRest.y - 1.641) * 11.);
    float stride = atan(opening.x, opening.y) * 14.5 + course * .22;
    float stitch = smoothstep(.63,.83,cos(stride * 6.2832)) * smoothstep(.15,.35,course)
      * (1. - smoothstep(.64,.84,course)) * (1. - smoothstep(.28,.86,fwidth(stride)));
    alb = mix(alb, max(alb * .86, vec3(.059,.039,.026) * (.70 + .38 * wear)), turn * .71);
    alb = mix(alb, vec3(.137,.092,.059) * (.82 + wear * .24), stitch * turn * .76);
  }
  if (vId == 74.) {
    float stride = (vRest.y - vRest.z) * 128.;
    float stitch = smoothstep(.53,.84,cos(stride * 6.2832)) * (1. - smoothstep(.23,.86,fwidth(stride)));
    float seamMask = mk / .48 * (1. - smoothstep(.48,.54,mk));
    float track = smoothstep(.37,.76,seamMask) * (1. - smoothstep(.87,1.,seamMask));
    alb *= 1. - smoothstep(.77,.99,seamMask) * .27;
    alb = mix(alb, vec3(.115,.075,.043), track * (.18 + stitch * .49));
  }
  if (vId == 76.) {
    float washed = smoothstep(.12,.62,mk) * (1. - smoothstep(.56,.94,mk));
    alb *= .83 + .28 * washed + .19 * twill;
  }
`;
