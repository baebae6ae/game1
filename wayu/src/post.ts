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
      uNear: { value: .1 }, uFar: { value: 2000 }, uInk: { value: new THREE.Color(0x1b1820) }, uLine: { value: 1 }, uWash: { value: .45 }, uNight: { value: 0 }, uFade: { value: 0 }, uInkNear: { value: .4 }, uInkFar: { value: .85 }, uPaint: { value: .8 },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
      uniform sampler2D tCol, tDep, tPaper; uniform vec2 uRes; uniform float uNear, uFar, uLine, uWash, uNight, uFade, uInkNear, uInkFar, uPaint; uniform vec3 uInk; varying vec2 vUv;
      float lin(vec2 uv) { float d = texture2D(tDep, uv).r; return uNear * uFar / (uFar - d * (uFar - uNear)); }
      vec3 toS(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
      void main() {
        vec2 px = 1. / uRes;
        vec3 pap = texture2D(tPaper, vUv * uRes / 640.).rgb;
        // the brush wobbles: sample through a small paper-driven offset
        vec2 wob = (texture2D(tPaper, vUv * uRes / 900. + .3).rg - .5) * px * 1.4;
        vec2 uv = vUv + wob;
        float d = lin(uv);
        float farK0 = smoothstep(30., 240., d);
        // the brush's pressure changes along a stroke: lines are thicker near, thinner and broken far off
        float pres = texture2D(tPaper, vUv * uRes / 260. + .61).b;
        float w0 = mix(1.3, 1., farK0) * (.85 + .3 * pres);
        // where the depth is busy at the scale of a stroke (grass, reeds, twigs) the brush stays fine, so a field does
        // not fill up with ink; a single big shape (a rock, a body, a roof) gets the full, pressed line
        // busy means shapes on both sides (a field of stalks), not one outline: the lesser of the two sides counts
        float S0 = uRes.y / 900. * 5.;
        float b1 = lin(uv + vec2(px.x * S0, 0.)), b2 = lin(uv - vec2(px.x * S0, 0.)), b3 = lin(uv + vec2(0., px.y * S0)), b4 = lin(uv - vec2(0., px.y * S0));
        float busy = smoothstep(.05, .3, max(min(abs(b1 - d), abs(b2 - d)), min(abs(b3 - d), abs(b4 - d))) / max(d, .5));
        float w = mix(w0, 1., busy);
        float dl = lin(uv - vec2(px.x * w, 0.)), dr = lin(uv + vec2(px.x * w, 0.)), du = lin(uv + vec2(0., px.y * w)), dd = lin(uv - vec2(0., px.y * w));
        float g = (abs(dl - d) + abs(dr - d) + abs(du - d) + abs(dd - d)) / max(d, .5);
        // crease lines (second difference) catch folds as well as silhouettes
        float cr = abs(dl + dr - 2. * d) / max(d, .5) + abs(du + dd - 2. * d) / max(d, .5);
        float edge = smoothstep(.06, .22, g * .7 + cr * .5 * (1. - busy)) * (1. - smoothstep(40., 260., d)) * step(d, uFar * .4) * (1. - busy * .45);
        edge *= .55 + .45 * smoothstep(.35, .75, pap.r + (pap.g - .5) * 2.);   // dry-brush breaks
        // the brush outline: one pressed stroke around each shape, laid outside its silhouette only. A pixel takes ink
        // when something clearly nearer lies within the brush's reach, so a thin thing is ringed once, never twice.
        // The reach swells and thins along the stroke like a brush's pressure, is broad near and fine far off, and
        // stays fine where the depth is busy (grass, reeds) so a field does not fill up with ink.
        float S = uRes.y / 900.;
        float rMax = 6.5 * S * mix(.55, 1.15, uPaint) * (.75 + .5 * pres);
        float outl = 0., nd = 1e5;
        for (int i = 0; i < 8; i++) {
          float a = float(i) * .7854 + pres * 1.7;
          vec2 o = vec2(cos(a), sin(a)) * px;
          for (int k = 1; k <= 2; k++) {
            float r = rMax * float(k) * .5;
            float dn = lin(uv + o * r);
            // how far the brush reaches is set by the nearer shape's own distance: broad near, fine far off
            float reachN = rMax * mix(1., .3, smoothstep(25., 220., dn)) * (1. - busy * .8);
            float hit = smoothstep(.025, .09, (d - dn) / max(dn, .5)) * step(dn, uFar * .4) * (1. - smoothstep(reachN * .75, reachN * 1.05, r)) * (1. - float(k - 1) * .15);
            if (hit > outl) { outl = hit; nd = dn; }
          }
        }
        outl *= (1. - smoothstep(60., 300., nd)) * (.7 + .3 * smoothstep(.3, .7, pap.g + (pres - .5))) * (1. - busy * .55);
        // the scene redrawn in ink on hanji: darker places take more ink, the paper's fibres break the wash, and the
        // farther away the less colour survives (near things keep a little 담채 tint, far ones are ink alone).
        float farK = smoothstep(30., 240., d) * step(d, uFar * .4);
        vec3 c = toS(texture2D(tCol, uv + wob * farK * 1.5).rgb);
        float l = dot(c, vec3(.299, .587, .114));
        // painted, not rendered: the smooth 3D shading is laid down as a few washes, each put on with a brush.
        // strokes run along a slowly turning direction (a sweep of the brush), dry-brush breaks show the paper.
        float ang = (texture2D(tPaper, vUv * .9 + .17).r - .5) * 2.4 + .55;
        mat2 R = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
        vec2 su = R * (vUv * uRes / 1100.);
        float stroke = texture2D(tPaper, su * vec2(1., .09) + .4).r - .5 + (texture2D(tPaper, su * vec2(1., .05) * 2.3 + .8).g - .5) * .6;
        float sky = step(uFar * .4, d);
        float pk = uPaint * (1. - sky * .7) * (1. - farK * .45);
        float ls = l + stroke * .16 * pk;
        float band = floor(ls * 5. + .5) / 5.;                                       // a few washes of ink
        float washed = mix(ls, band + (ls - band) * .35, .55 * pk);
        // 여백: a painter leaves the open ground as bare paper; mid tones lift toward the paper, darks stay ink
        washed = mix(washed, 1. - pow(clamp(1. - washed, 0., 1.), 1.7), .55 * pk * (1. - sky) * (1. - busy * .5));
        // a watercolour's wet edge: pigment pools a little darker just inside a shape's outline
        c *= (washed + .02) / (l + .02);
        l = washed;
        vec3 paperC = pap / vec3(.94, .915, .855) * vec3(.93, .9, .83);
        float ink = pow(clamp(1. - l, 0., 1.), 1.2) * (.82 + (pap.r - .5) * .7 + (pap.g - .5) * .3);
        vec3 inkC = mix(paperC, vec3(.1, .09, .11), clamp(ink * 1.08, 0., 1.));
        float k = mix(uInkNear, uInkFar, farK);
        c = mix(vec3(l), c, 1. - uWash * (1. - uNight * .4));          // wash the colour toward ink tones
        c = mix(c, c * c * (3. - 2. * c), .25);                           // a little more contrast, like ink on damp paper
        c *= mix(vec3(1.), pap / vec3(.94, .915, .855), .9);             // the paper shows through
        c = mix(c, inkC, k);
        c = mix(c, uInk * mix(1., 2.2, uNight), max(edge * .55, outl * .92) * uLine);
        // night in an ink painting is a darker wash on the same paper, never black
        c = mix(c, paperC * vec3(.42, .43, .5), uNight * .22 * uPaint);
        vec2 q = vUv - .5; c *= 1. - dot(q, q) * .55;
        // the painting does not quite reach the edges of the paper: an uneven, brushed-out margin
        float m = min(min(vUv.x, 1. - vUv.x) * uRes.x / uRes.y, min(vUv.y, 1. - vUv.y));
        float edgeM = smoothstep(.0, .045, m + (pap.r - .5) * .05 + (stroke) * .02);
        c = mix(paperC * .98, c, mix(1., edgeM, uPaint));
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
