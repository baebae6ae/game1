// Shared material tricks: textures from canvases, snow that settles on upward faces in winter,
// and GPU billboards for the thousands of trees and grass tufts.
import * as THREE from 'three';
import { LIT } from './light';

export const U = {
  a2c: true,
  time: { value: 0 },
  wind: { value: .4 },
  snow: { value: 0 },
  /** where the walker is on screen (pixels) and how far from the camera, so foliage in front of them thins out */
  pScreen: { value: new THREE.Vector2(-999, -999) },
  pDepth: { value: 0 },
  res: { value: new THREE.Vector2(1, 1) },
  /** grass, flowers and reeds farther than this shrink away (lower in battery-saving mode) */
  cullSmall: { value: 170 },
};

/** once a painting has been sent to the graphics card, its canvas is no longer needed: shrink it to nothing so the
 *  same picture is not held twice (repainting a season sets a new canvas, which is sent and dropped in turn) */
const dropAfterUpload = (t: THREE.Texture) => { t.onUpdate = () => { const img = t.image as HTMLCanvasElement; if (img && img.width > 1 && 'getContext' in img) { img.width = 1; img.height = 1; } }; };
export function tex(c: HTMLCanvasElement, repeat = false) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; dropAfterUpload(t);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Lambert with snow: faces that look up turn white as U.snow rises. */
export function snowy<T extends THREE.Material>(m: T, k = 1): T {
  m.onBeforeCompile = sh => {
    sh.uniforms.uSnow = U.snow; sh.uniforms.uSnowK = { value: k };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvUp = normalize(mat3(modelMatrix) * objectNormal).y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp;\nuniform float uSnow, uSnowK;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n{ float s = smoothstep(.45, .8, vUp) * uSnow * uSnowK; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.97,.97,.96), s); }');
  };
  m.customProgramCacheKey = () => 'snowy' + k;
  return m;
}

/** Cylindrical billboards, one draw call per picture: every instance turns to face the camera around its own
 *  vertical axis and sways with the wind; tufts between the camera and the walker dissolve. */
export function billboardMat(t: THREE.Texture, sway = 1, small = false) {
  const m = new THREE.MeshBasicMaterial({ map: t, alphaTest: .45, side: THREE.DoubleSide });
  (m as any).alphaToCoverage = U.a2c;   // soft edges with enough samples; with few they break into dots, so then a clean cut
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uSun: LIT.sun, uWarm: LIT.warm, uCool: LIT.cool, uTime: U.time, uWind: U.wind, uSway: { value: sway }, uPS: U.pScreen, uPD: U.pDepth, uRes: U.res, uCull: small ? U.cullSmall : { value: 1e5 } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uWind, uSway, uCull; uniform vec3 uSun;\nvarying float vDepth; varying float vLit;')
      .replace('#include <project_vertex>', `
        vec3 c = (instanceMatrix * vec4(0., 0., 0., 1.)).xyz;
        float sx = length(instanceMatrix[0].xyz), sy = length(instanceMatrix[1].xyz);
        // small plants far away shrink to nothing (they would be a pixel or two, lost in the haze anyway)
        float keep = 1. - smoothstep(uCull * .7, uCull, distance(c.xz, cameraPosition.xz)); sx *= keep; sy *= keep;
        vec3 camR = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0]) + 1e-5);
        float h = max(position.y, 0.);
        float sw = (sin(uTime * 1.3 + c.x * .37 + c.z * .21) * .7 + sin(uTime * 2.9 + c.z * .5) * .3) * uWind * uSway * h * h * .6;
        vec3 wp = c + camR * (position.x * sx + sw * sx) + vec3(0., position.y * sy, 0.);
        vec4 mvPosition = viewMatrix * vec4(wp, 1.);
        vDepth = -mvPosition.z;
        // which side the light falls on: brighter towards the sun and on top; seen against the light, in its own shade
        vec2 away = normalize(c.xz - cameraPosition.xz); vLit = .56 + position.x * 1.7 * dot(camR, uSun) + (position.y - .5) * .9 * max(uSun.y, .25) - .34 * dot(away, uSun.xz);
        gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uPS, uRes; uniform float uPD; uniform vec3 uWarm, uCool;\nvarying float vDepth; varying float vLit;')
      .replace('#include <alphatest_fragment>', `
        if (vDepth < 1.2) discard;
        // a round window (원창) opens in any foliage that stands between the eye and the walker
        if (vDepth < uPD - 1.5 && length(gl_FragCoord.xy - uPS) < uRes.y * .12) discard;
        #include <alphatest_fragment>
        diffuseColor.rgb *= mix(uCool, uWarm, smoothstep(.1, .95, vLit))${small ? '' : ' * mix(.84, 1., smoothstep(.0, .22, vMapUv.y))'};`);
  };
  m.customProgramCacheKey = () => 'bb' + (small ? 's' : '');
  return m;
}
/** The same trees upside down in the water. They are drawn after it, only where there is water to see them in (uH, the map
 *  of its depth), and at the depth of its surface, so that banks, reeds and people stand in front of them as they should. */
const PLANE_VERT = `uniform float uWY; varying vec3 vF; vec4 onWater(vec3 F){ vec4 p = projectionMatrix * viewMatrix * vec4(F, 1.); vec3 C = cameraPosition; vec3 W = C + (F - C) * ((uWY - C.y) / min(F.y - C.y, -.001)); vec4 w = projectionMatrix * viewMatrix * vec4(W, 1.); p.z = (w.z / w.w - .00002) * p.w; return p; }`;
const PLANE_FRAG = `uniform float uWY, uTime, uWorld; uniform sampler2D uH, uRip; uniform vec3 uTint, uWash, uFogC; uniform vec2 uFogR; varying vec3 vF;
  vec3 W; float rip; float water(){ vec3 C = cameraPosition; W = C + (vF - C) * ((uWY - C.y) / min(vF.y - C.y, -.001)); vec4 h = texture2D(uH, (W.xz + uWorld) / (2. * uWorld)); float dep = uWY - (h.r * 6. - 4.5);
    if (h.b < .5 || dep < .03) discard; rip = texture2D(uRip, W.xz * vec2(.05, .11) + vec2(uTime * .008, -uTime * .02)).r - .5; return smoothstep(.03, .4, dep) * (1. - smoothstep(uFogR.x, uFogR.y * .8, distance(W, C))); }`;
export const mirrorU = { uWY: { value: 0 }, uTime: U.time, uWorld: { value: 1 }, uH: { value: null as THREE.Texture | null }, uRip: { value: null as THREE.Texture | null }, uTint: { value: new THREE.Color(1, 1, 1) }, uWash: { value: new THREE.Color(1, 1, 1) }, uFogC: { value: new THREE.Color() }, uFogR: { value: new THREE.Vector2(40, 330) } };
export function mirrorTreeMat(t: THREE.Texture) {
  return new THREE.ShaderMaterial({ uniforms: { ...mirrorU, uMap: { value: t } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `${PLANE_VERT} varying vec2 vU; void main(){ vec3 c = (instanceMatrix * vec4(0., 0., 0., 1.)).xyz; float sx = length(instanceMatrix[0].xyz), sy = length(instanceMatrix[1].xyz); vec3 R = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0]) + 1e-5);
      vF = c + R * position.x * sx; vF.y = 2. * uWY - (c.y + position.y * sy); vU = uv; gl_Position = onWater(vF); }`,
    fragmentShader: `${PLANE_FRAG} uniform sampler2D uMap; varying vec2 vU; void main(){ float k = water(); vec4 t = texture2D(uMap, vU + vec2(rip * .10, rip * .05)); float a = smoothstep(.2, .7, t.a) * k * .70; if (a < .01) discard; gl_FragColor = vec4(mix(t.rgb * uTint * .86, uWash, .22), a * (1. - .35 * vU.y)); }` });
}
export function mirrorSolidMat() {
  return new THREE.ShaderMaterial({ uniforms: mirrorU, transparent: true, depthWrite: false, side: THREE.BackSide, vertexColors: true,
    vertexShader: `${PLANE_VERT} varying vec3 vC; void main(){ vF = position; vF.y = 2. * uWY - position.y; vF.xz += 0.; vC = color * (.72 + .28 * normal.y); gl_Position = onWater(vF); }`,
    fragmentShader: `${PLANE_FRAG} varying vec3 vC; void main(){ float k = water(); gl_FragColor = vec4(mix(vC * uTint, uWash, .22 + rip * .5), k * .74); }` });
}
export const unitPlane = (() => { const g = new THREE.PlaneGeometry(1, 1); g.translate(0, .5, 0); return g; })();
