// Where the light comes from. The sun (or the moon) lies trees, pavilions and rocks down on the ground as soft ink
// shadows, long at dawn and dusk. They are drawn from the sun's side into one small picture, and only when the sun has
// moved a little or the walker has come some way: on all other frames the ground just looks them up, so they cost next
// to nothing, on phones too. People and animals, who move, each get a shadow of their own laid at their feet.
import * as THREE from 'three';
import { groundY, floorY } from './terrain';
import { tex } from './mats';
import { canvas, clamp, damp, smooth } from './util';

/** shared with the ground, the trees and the water */
export const LIT = {
  /** the shadow picture: r how dark, g how high above, b the darkness gathered at a foot */
  map: { value: null as THREE.Texture | null },
  /** its centre (x, z), half its width, how dark */
  at: { value: new THREE.Vector4(0, 0, 64, 0) },
  /** how far a shadow runs for each metre of height (x, z), and how dark it is right at a foot */
  run: { value: new THREE.Vector3(0, 0, .4) },
  /** towards the light */
  sun: { value: new THREE.Vector3(.5, .7, .4) },
  /** the colour of the side in the light, and of the side away from it */
  warm: { value: new THREE.Color(1, 1, 1) }, cool: { value: new THREE.Color(1, 1, 1) },
};
const side = { value: new THREE.Vector2(1, 0) };
const RT_VERT = 'uniform vec4 uAt; uniform vec3 uRun;';
const maxed = { blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, side: THREE.DoubleSide } as const;

/** a standing picture of the tree and, lying at its foot, a round stain */
const castGeo = (() => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0, -.5, -.5, 1, .5, -.5, 1, .5, .5, 1, -.5, .5, 1], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); return g;
})();
const castScene = new THREE.Scene(), castCam = new THREE.Camera(); castScene.matrixAutoUpdate = false;
let stale = true;
/** these trees (an instanced billboard mesh) throw shadows */
export function castTrees(mesh: THREE.InstancedMesh, map: THREE.Texture, foot = .55) {
  const mat = new THREE.ShaderMaterial({ ...maxed, uniforms: { uAt: LIT.at, uRun: LIT.run, uSide: side, uMap: { value: map }, uFoot: { value: foot } },
    vertexShader: `${RT_VERT} uniform vec2 uSide; uniform float uFoot; varying vec2 vU; varying vec2 vK;
      void main(){ vec3 c = (instanceMatrix * vec4(0., 0., 0., 1.)).xyz; float sx = length(instanceMatrix[0].xyz), sy = length(instanceMatrix[1].xyz); vec3 P = c;
        if (position.z < .5) { P.xz += uSide * position.x * sx; P.y += position.y * sy; } else P.xz += position.xy * sx * uFoot;
        vU = uv; vK = vec2(position.z, (P.y + 12.) / 64.); gl_Position = vec4((P.xz - uRun.xy * P.y - uAt.xy) / uAt.z, 0., 1.); }`,
    fragmentShader: `uniform sampler2D uMap; varying vec2 vU; varying vec2 vK;
      void main(){ if (vK.x > .5) { float d = length(vU - .5) * 2.; gl_FragColor = vec4(0., 0., (1. - d) * (1. - d) * 1.3, 0.); return; }
        float a = smoothstep(.15, .8, texture2D(uMap, vU).a); gl_FragColor = vec4(a * (1. - .42 * vU.y), a > .05 ? vK.y : 0., 0., 0.); }` });
  const m = new THREE.InstancedMesh(castGeo, mat, 1); m.instanceMatrix = mesh.instanceMatrix; m.count = mesh.count; m.frustumCulled = false; castScene.add(m); stale = true;
}
const solid = new THREE.ShaderMaterial({ ...maxed, uniforms: { uAt: LIT.at, uRun: LIT.run },
  vertexShader: `${RT_VERT} varying float vY; void main(){ vY = (position.y + 12.) / 64.; gl_Position = vec4((position.xz - uRun.xy * position.y - uAt.xy) / uAt.z, 0., 1.); }`,
  fragmentShader: 'varying float vY; void main(){ gl_FragColor = vec4(.92, vY, 0., 0.); }' });
/** and so do these buildings and rocks (already where they stand) */
export function castSolid(geo: THREE.BufferGeometry) { const m = new THREE.Mesh(geo, solid); m.frustumCulled = false; castScene.add(m); stale = true; }

/** the ground's share: looks the shadow up, with a ragged edge as of ink on paper. Needs vW (where it is) and two
 *  noises a, b between 0 and 1 */
export const SHADE_PARS = 'uniform sampler2D uSh; uniform vec4 uShAt; uniform vec3 uShRun;';
export const SHADE_GLSL = `{ vec2 q = (vW.xz - uShRun.xy * vW.y - uShAt.xy) / uShAt.z + (vec2(a, b) - .5) * .016; vec4 sh = texture2D(uSh, q * .5 + .5);
    float s = sh.r * smoothstep(-.3, .9, sh.g * 64. - 12. - vW.y) * uShAt.w; s = max(s, sh.b * uShRun.z); s *= 1. - smoothstep(.8, .98, max(abs(q.x), abs(q.y)));
    s = clamp(s * (.9 + (a - .5) * .5), 0., 1.); diffuseColor.rgb *= mix(vec3(1.), vec3(.40, .46, .60), s); }`;
export const shadeUniforms = { uSh: LIT.map, uShAt: LIT.at, uShRun: LIT.run };

export function buildLight(renderer: THREE.WebGLRenderer, scene: THREE.Scene, fine: boolean) {
  const S = fine ? 1024 : 512, half = fine ? 84 : 60; LIT.at.value.z = half;
  const rt = new THREE.WebGLRenderTarget(S, S, { depthBuffer: false, generateMipmaps: false }); LIT.map.value = rt.texture;
  const drawnFor = new THREE.Vector2(1e9, 0), here = new THREE.Vector3(1e9, 0, 0), keep = new THREE.Color(), run = new THREE.Vector2(), want = new THREE.Vector2(); let wait = 0, dark = 0, started = false;

  // ---- at people's feet
  const N = 28, footTex = tex(figureShade()), footMat = new THREE.MeshBasicMaterial({ map: footTex, color: 0x1d2030, transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide });
  const fg = new THREE.PlaneGeometry(1, 1); fg.rotateX(-Math.PI / 2); fg.translate(0, 0, -.5); fg.rotateY(Math.PI);      // from the feet (z = 0) away from the light (z = 1)
  const feet = new THREE.InstancedMesh(fg, footMat, N); feet.frustumCulled = false; feet.count = 0; feet.renderOrder = 1; scene.add(feet);
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), m4 = new THREE.Matrix4();
  return {
    /** sun: towards the light; strength: how clearly things are lit from one side (0 under a grey sky) */
    update(dt: number, sun: THREE.Vector3, strength: number, warm: THREE.Color, night: number, at: THREE.Vector3) {
      const y = Math.max(sun.y, .27); want.set(sun.x / y, sun.z / y);
      if (want.distanceTo(run) > .6) { dark = 0; run.copy(want); }        // the sun has set and the moon is up, or the hour was changed
      run.copy(want); dark = damp(dark, strength, 1.1, dt); LIT.sun.value.copy(sun);
      LIT.at.value.w = started ? dark : 0; LIT.run.value.z = started ? .34 + dark * .22 : 0;
      LIT.warm.value.setRGB(1, 1, 1).lerp(warm, .75).multiplyScalar(1 + .16 * dark); const c = .37 * dark; LIT.cool.value.setRGB(1 - c * 1.05, 1 - c * .92, 1 - c * .55);
      if (night > .6) { LIT.warm.value.setScalar(1 + .12 * dark); }
      wait -= dt;
      const gone = Math.hypot(at.x - here.x, at.z - here.z), turned = run.distanceTo(drawnFor);
      if (wait <= 0 && (stale || gone > half * .16 || turned > .035)) {
        // the trees of a wood first have to be there: one frame is enough for all of it
        wait = .22; stale = false; started = true; here.copy(at); drawnFor.copy(run); const px = half * 2 / S;
        LIT.at.value.x = Math.round((at.x - run.x * at.y) / px) * px; LIT.at.value.y = Math.round((at.z - run.y * at.y) / px) * px; LIT.run.value.x = run.x; LIT.run.value.y = run.y;
        const L = Math.hypot(run.x, run.y) || 1; side.value.set(-run.y / L, run.x / L); if (L < .05) side.value.set(1, 0);
        const old = renderer.getRenderTarget(), ca = renderer.getClearAlpha(), ac = renderer.autoClear; renderer.getClearColor(keep);
        renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.autoClear = true; renderer.render(castScene, castCam); renderer.setRenderTarget(old); renderer.setClearColor(keep, ca); renderer.autoClear = ac;
      }
    },
    /** who: everyone with feet on the ground: where, how tall, how wide */
    feet(who: { x: number; y: number; z: number; h: number; w: number }[], eye: THREE.Vector3) {
      let n = 0; const r = LIT.run.value, L = Math.hypot(run.x, run.y) || 1, k = clamp(LIT.at.value.w * 1.15, 0, .72);
      if (k > .03 && r.z > 0) for (const o of who) {
        if (n >= N || Math.hypot(o.x - eye.x, o.z - eye.z) > 55) continue;
        const len = Math.max(.5, o.h * L), dx = run.x / L * -1, dz = run.y / L * -1, e = .5;
        // lying on the slope, or flat on a floor
        const flat = o.y > groundY(o.x, o.z) + .25, ax = o.x + dx * e, az = o.z + dz * e, up = flat ? 0 : clamp((floorY(ax, az) - o.y) / e, -.8, .8), sl = flat ? 0 : clamp((floorY(o.x - dz * e, o.z + dx * e) - floorY(o.x + dz * e, o.z - dx * e)) / (2 * e), -.8, .8);
        Z.set(dx, up, dz).multiplyScalar(len); X.set(-dz, sl, dx).multiplyScalar(o.w); Y.set(0, 1, 0);
        m4.makeBasis(X, Y, Z); m4.setPosition(o.x - dx * .12, o.y + .035, o.z - dz * .12); feet.setMatrixAt(n++, m4);
      }
      feet.count = n; feet.visible = n > 0; footMat.opacity = k; if (n) feet.instanceMatrix.needsUpdate = true;
    },
  };
}
export type Light = ReturnType<typeof buildLight>;

/** someone in a wide robe and a brimmed hat, as a shadow: dark and clear at the feet, pale and soft at the head */
function figureShade() {
  // (softened by drawing only the blurred shadow of shapes that are themselves off the canvas: works in every browser)
  const [c, g] = canvas(128, 256, 1); g.shadowOffsetX = 1000;
  const part = (blur: number, a: number, f: () => void) => { g.shadowBlur = blur * 2; g.shadowColor = `rgba(255,255,255,${a})`; g.fillStyle = '#fff'; g.save(); g.translate(-1000, 0); g.beginPath(); f(); g.fill(); g.restore(); };
  part(7, .55, () => g.ellipse(64, 232, 44, 17, 0, 0, 7));
  part(4, .95, () => { g.moveTo(30, 240); g.quadraticCurveTo(38, 170, 48, 110); g.lineTo(80, 110); g.quadraticCurveTo(90, 170, 98, 240); g.closePath(); });
  part(6, .74, () => g.ellipse(64, 88, 19, 22, 0, 0, 7)); part(7, .68, () => g.ellipse(64, 62, 37, 8, 0, 0, 7)); part(8, .6, () => g.rect(50, 34, 28, 26));
  return c;
}
