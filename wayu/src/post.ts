// The brush pass: the scene is drawn to a texture, then redrawn as ink on hanji.
// Depth edges become wobbling ink lines that thin out with distance, colour is washed toward 담채 (light tint),
// and the paper's own grain and a soft vignette sit over everything.
import * as THREE from 'three';
import { paperArt } from './paint';
import { tex } from './mats';

export function buildPost(renderer: THREE.WebGLRenderer, samples = 4) {
  const depthTexture = new THREE.DepthTexture(1, 1); depthTexture.type = THREE.UnsignedIntType;
  const rt = new THREE.WebGLRenderTarget(1, 1, { samples, depthTexture, type: THREE.HalfFloatType });
  rt.texture.colorSpace = THREE.LinearSRGBColorSpace;
  const paper = tex(paperArt(512, '#f0e9da'), true); paper.colorSpace = THREE.NoColorSpace;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tCol: { value: rt.texture }, tDep: { value: depthTexture }, tPaper: { value: paper }, uRes: { value: new THREE.Vector2(1, 1) },
      uNear: { value: .1 }, uFar: { value: 2000 }, uInk: { value: new THREE.Color(0x1b1820) }, uLine: { value: 1 }, uWash: { value: .45 }, uNight: { value: 0 }, uFade: { value: 0 }, uFarInk: { value: .45 },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
      uniform sampler2D tCol, tDep, tPaper; uniform vec2 uRes; uniform float uNear, uFar, uLine, uWash, uNight, uFade, uFarInk; uniform vec3 uInk; varying vec2 vUv;
      float lin(vec2 uv) { float d = texture2D(tDep, uv).r; return uNear * uFar / (uFar - d * (uFar - uNear)); }
      vec3 toS(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
      void main() {
        vec2 px = 1. / uRes;
        vec3 pap = texture2D(tPaper, vUv * uRes / 640.).rgb;
        // the brush wobbles: sample through a small paper-driven offset
        vec2 wob = (texture2D(tPaper, vUv * uRes / 900. + .3).rg - .5) * px * 3.;
        vec2 uv = vUv + wob;
        float d = lin(uv);
        float w = 1.15;
        float dl = lin(uv - vec2(px.x * w, 0.)), dr = lin(uv + vec2(px.x * w, 0.)), du = lin(uv + vec2(0., px.y * w)), dd = lin(uv - vec2(0., px.y * w));
        float g = (abs(dl - d) + abs(dr - d) + abs(du - d) + abs(dd - d)) / max(d, .5);
        // crease lines (second difference) catch folds as well as silhouettes
        float cr = abs(dl + dr - 2. * d) / max(d, .5) + abs(du + dd - 2. * d) / max(d, .5);
        float edge = smoothstep(.06, .22, g * .7 + cr * .5) * (1. - smoothstep(40., 260., d)) * step(d, uFar * .4);
        edge *= .55 + .45 * smoothstep(.35, .75, pap.r + (pap.g - .5) * 2.);   // dry-brush breaks
        // far away the scene turns into ink wash, as in a painting: colour drains, tones settle into a few soft
        // shades of ink, and the wet edges bleed a little into the paper. Near things keep their colour.
        float farK = smoothstep(90., 280., d) * step(d, uFar * .4) * uFarInk;
        vec3 c = toS(texture2D(tCol, uv + wob * 2.5 * farK).rgb);
        if (farK > .001) {
          float fl = dot(c, vec3(.299, .587, .114)), grain = (pap.r - .5) * .35;
          float f = fl * 4. + grain, tone = (floor(f) + smoothstep(.25, .75, fract(f))) / 4.;   // a few soft ink tones
          vec3 ink = mix(vec3(.16, .15, .17), vec3(.95, .93, .88), clamp(mix(fl, tone, .4), 0., 1.));
          c = mix(c, ink, farK);
        }
        float l = dot(c, vec3(.299, .587, .114));
        c = mix(vec3(l), c, 1. - uWash * (1. - uNight * .4));          // wash the colour toward ink tones
        c = mix(c, c * c * (3. - 2. * c), .25);                           // a little more contrast, like ink on damp paper
        c *= mix(vec3(1.), pap / vec3(.94, .915, .855), .9);             // the paper shows through
        c = mix(c, uInk * mix(1., 2.2, uNight), edge * .78 * uLine);
        vec2 q = vUv - .5; c *= 1. - dot(q, q) * .55;
        c = mix(c, vec3(.92, .89, .82), uFade);
        gl_FragColor = vec4(c, 1.);
      }`,
    depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false;
  const pscene = new THREE.Scene(); pscene.add(quad);
  const ocam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return {
    mat,
    /** fewer samples cost less (battery-saving mode) */
    setSamples(n: number) { if (rt.samples !== n) { rt.samples = n; rt.dispose(); } },
    setSize(w: number, h: number, dpr: number) { rt.setSize(Math.floor(w * dpr), Math.floor(h * dpr)); mat.uniforms.uRes.value.set(Math.floor(w * dpr), Math.floor(h * dpr)); },
    render(scene: THREE.Scene, cam: THREE.PerspectiveCamera) {
      mat.uniforms.uNear.value = cam.near; mat.uniforms.uFar.value = cam.far;
      renderer.setRenderTarget(rt); renderer.render(scene, cam);
      renderer.setRenderTarget(null); renderer.render(pscene, ocam);
    },
  };
}
