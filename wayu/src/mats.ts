// Shared material tricks: textures from canvases, snow that settles on upward faces in winter,
// and GPU billboards for the thousands of trees and grass tufts.
import * as THREE from 'three';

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
    Object.assign(sh.uniforms, { uTime: U.time, uWind: U.wind, uSway: { value: sway }, uPS: U.pScreen, uPD: U.pDepth, uRes: U.res, uCull: small ? U.cullSmall : { value: 1e5 } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uWind, uSway, uCull;\nvarying float vDepth;')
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
        gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uPS, uRes; uniform float uPD;\nvarying float vDepth;')
      .replace('#include <alphatest_fragment>', `
        if (vDepth < 1.2) discard;
        // a round window (원창) opens in any foliage that stands between the eye and the walker
        if (vDepth < uPD - 1.5 && length(gl_FragCoord.xy - uPS) < uRes.y * .12) discard;
        #include <alphatest_fragment>`);
  };
  m.customProgramCacheKey = () => 'bb' + (small ? 's' : '');
  return m;
}
export const unitPlane = (() => { const g = new THREE.PlaneGeometry(1, 1); g.translate(0, .5, 0); return g; })();
