// The brush pass: the scene is drawn to a texture, then laid down again as light colour (담채) on hanji.
// Pigment is treated as what it is, something thin over bright paper: pale things are bare paper, dark things are more
// pigment, far things are thinner. A fine soft line, in a deeper tone of the shape's own colour, goes round what is near
// and fades out with distance; nothing far away is outlined.
import * as THREE from 'three';
import { paperArt } from './paint';
import { tex } from './mats';
import { drawFigures } from './sumi';

export function buildPost(renderer: THREE.WebGLRenderer, samples = 4) {
  const depthTexture = new THREE.DepthTexture(1, 1); depthTexture.type = THREE.UnsignedIntType;
  const rt = new THREE.WebGLRenderTarget(1, 1, { samples, depthTexture, type: THREE.HalfFloatType });
  rt.texture.colorSpace = THREE.LinearSRGBColorSpace;
  const paper = tex(paperArt(512, '#f0e9da'), true); paper.colorSpace = THREE.NoColorSpace;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tCol: { value: rt.texture }, tDep: { value: depthTexture }, tPaper: { value: paper }, uRes: { value: new THREE.Vector2(1, 1) },
      uNear: { value: .1 }, uFar: { value: 2000 }, uLine: { value: 1 }, uNight: { value: 0 }, uFade: { value: 0 }, uLift: { value: .3 }, uPg: { value: .78 }, uSt: { value: 1.15 }, uPap: { value: new THREE.Vector3(.985, .972, .935) },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
      uniform sampler2D tCol, tDep, tPaper; uniform vec2 uRes; uniform float uNear, uFar, uLine, uNight, uFade, uLift, uPg, uSt; uniform vec3 uPap; varying vec2 vUv;
      float lin(vec2 uv) { float d = texture2D(tDep, uv).r; return uNear * uFar / (uFar - d * (uFar - uNear)); }
      vec3 toS(vec3 c) { c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
      void main() {
        vec2 px = 1. / uRes; float S = uRes.y / 900.;
        vec3 pap = texture2D(tPaper, vUv * uRes / (760. * S)).rgb;
        vec3 slow = texture2D(tPaper, vUv * vec2(uRes.x / uRes.y, 1.) * .55 + .3).rgb;      // broad unevenness, as of water on paper
        vec2 uv = vUv + (slow.rg - .5) * px * S * 1.2;
        float d = lin(uv), sky = step(uFar * .4, d), farK = smoothstep(25., 210., d) * (1. - sky);
        // ---- the line
        float pres = .7 + .6 * smoothstep(.3, .7, slow.b), R = S * mix(1.7, 1., smoothstep(8., 60., d)) * pres, sum = 0., nd = d, both = 0.; vec2 no = vec2(0.);
        // nothing far off is outlined: where neither this spot nor any beside it is near (the sky, the far hills: half the
        // picture) there is no line to look for
        vec2 q1 = px * R * .72, q2 = vec2(q1.x, -q1.y); float line = 0.;
        if (min(min(d, lin(uv + q1)), min(min(lin(uv - q1), lin(uv + q2)), lin(uv - q2))) < 75.) { for (int i = 0; i < 8; i++) {
          float a = float(i) * .7854 + .39; vec2 o = vec2(cos(a), sin(a)) * px;
          float dn = lin(uv + o * R), d2 = lin(uv - o * R * 2.5), d3 = lin(uv + o * R * 2.5);
          float h = smoothstep(.025, .11, (d - dn) / max(dn, .5)); sum += h; if (dn < nd) { nd = dn; no = o * R; }
          both += smoothstep(.02, .1, (d - d2) / max(d2, .5)) * smoothstep(.02, .1, (d - d3) / max(d3, .5));
        }
        // gaps between stalks and leaves are not drawn round: only an edge with open space on its other side is
        line = smoothstep(.06, .5, sum / 8.) * (1. - smoothstep(.5, 2.5, both)) * (1. - smoothstep(14., 75., nd)); }
        // ---- the colour
        vec3 c = toS(texture2D(tCol, uv).rgb);
        vec3 soft = toS((texture2D(tCol, uv + vec2(2.5, 1.) * px * S).rgb + texture2D(tCol, uv - vec2(1., 2.5) * px * S).rgb + texture2D(tCol, uv + vec2(-2.5, 2.) * px * S).rgb) / 3.);
        c = mix(c, soft, .25 + .45 * farK);                                                 // the brush does not draw every leaf of a far tree
        vec3 paperC = mix(uPap, vec3(.70, .73, .86), uNight * .5) * (1. + (pap - vec3(.94, .915, .855)) * .38);
        vec3 D = -log(max(c, .02));                                                         // how much pigment would give this colour
        float Dl = dot(D, vec3(.333)), lift = Dl / (Dl + uLift); D *= lift; Dl *= lift;         // light things come up to the paper; dark ones keep their depth
        D = Dl + (D - Dl) * uSt;                                                            // clean colour rather than grey
        D *= max(Dl - .03, 0.) / max(Dl, .001);                                             // the palest washes are left as paper
        D *= uPg * mix(1., .72, farK) * (1. - sky * .3) * mix(1., .78, uNight);
        D *= 1. + (slow.r - .5) * .5 + (pap.r - .5) * .22;                                  // pigment pools and thins
        c = paperC * exp(-D);
        vec3 lineC = paperC * exp(-(-log(max(toS(texture2D(tCol, uv + no).rgb), .03)) * .7 + vec3(1.05, 1.12, 1.1)));
        c = mix(c, lineC, line * uLine * .82 * (1. - uNight * .35));
        vec2 q = vUv - .5; c *= 1. - dot(q, q) * .16;
        c = mix(c, vec3(.94, .915, .855), uFade);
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
      // the people are painted on last, each on a sheet of their own
      const u = mat.uniforms, z = u.uRes.value; drawFigures(renderer, cam, depthTexture, z.x, z.y, { night: u.uNight.value, line: u.uLine.value, fade: u.uFade.value, fog: scene.fog as THREE.Fog | null, samples: rt.samples });
    },
  };
}
