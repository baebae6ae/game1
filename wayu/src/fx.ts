// Things in the air, all moved on the GPU inside a box that follows the camera:
// rain, snow, cherry petals in spring, maple leaves in autumn, fireflies on summer nights, spray at the waterfall.
import * as THREE from 'three';
import { petalArt, leafArt, snowArt, rainArt, glowArt } from './paint';
import { tex, U } from './mats';
import { POOL, WATER_Y } from './terrain';
import { srand, rnd } from './util';

type Opt = { n: number; box: number; h: number; fall: number; sway: number; size: number; map: THREE.Texture; spin: number; additive?: boolean; stretch?: number; color?: number; alpha?: number };
function field(scene: THREE.Scene, o: Opt) {
  srand(o.n + o.box);
  const p = new Float32Array(o.n * 3), r = new Float32Array(o.n);
  for (let i = 0; i < o.n; i++) { p[i * 3] = rnd() * o.box; p[i * 3 + 1] = rnd() * o.h; p[i * 3 + 2] = rnd() * o.box; r[i] = rnd(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.BufferAttribute(r, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uTime: U.time, uWind: U.wind, uC: { value: new THREE.Vector3() }, uBox: { value: o.box }, uH: { value: o.h }, uFall: { value: o.fall }, uSway: { value: o.sway }, uSize: { value: o.size }, uMap: { value: o.map }, uSpin: { value: o.spin }, uAmt: { value: 0 }, uCol: { value: new THREE.Color(o.color ?? 0xffffff) }, uStretch: { value: o.stretch ?? 0 }, uFogC: { value: new THREE.Color() }, uFogF: { value: 120 }, uAlpha: { value: o.alpha ?? 1 } },
    vertexShader: `
      uniform float uTime, uWind, uBox, uH, uFall, uSway, uSize, uAmt, uSpin, uStretch; uniform vec3 uC; attribute float aR; varying float vR, vA, vD;
      void main() {
        vec3 p = position; float t = uTime * (.6 + aR * .8);
        p.y = mod(p.y - uTime * uFall * (.7 + aR * .6), uH);
        p.x += sin(t * .9 + aR * 40.) * uSway + uTime * uWind * 2.2; p.z += cos(t * .7 + aR * 23.) * uSway;
        vec3 w = uC + mod(p - uC + uBox * .5, uBox) - uBox * .5; w.y = uC.y - uH * .35 + p.y;
        vec4 mv = viewMatrix * vec4(w, 1.); gl_Position = projectionMatrix * mv;
        vR = aR; vD = -mv.z; vA = step(aR, uAmt) * smoothstep(0., uH * .12, p.y) * smoothstep(uH, uH * .85, p.y);
        gl_PointSize = min(uSize * (1. + uStretch) * (300. / max(vD, 1.)) * (.6 + aR * .7), 28. * (1. + uStretch));
      }`,
    fragmentShader: `
      uniform sampler2D uMap; uniform float uTime, uWind, uSpin, uStretch, uFogF, uAlpha; uniform vec3 uCol, uFogC; varying float vR, vA, vD;
      void main() {
        if (vA < .01) discard;
        vec2 c = gl_PointCoord - .5; float a = uStretch > 0. ? -.05 - uWind * .12 + (vR - .5) * .05 : uTime * uSpin * (vR - .5) * 4. + vR * 6.28;   // rain falls one way, leaning with the wind
        c = mat2(cos(a), -sin(a), sin(a), cos(a)) * c;
        if (uStretch > 0.) c = vec2(c.x * (1. + uStretch), c.y);
        vec4 t = texture2D(uMap, c + .5); if (t.a < .05) discard;
        float f = smoothstep(uFogF * .2, uFogF, vD);
        gl_FragColor = vec4(mix(t.rgb * uCol, uFogC, f), t.a * vA * uAlpha * (1. - f * .8));
      }`,
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 6; scene.add(pts);
  return mat;
}

export function buildFx(scene: THREE.Scene) {
  const rain = field(scene, { n: 9000, box: 60, h: 30, fall: 22, sway: .2, size: 1.3, map: tex(rainArt()), spin: 0, stretch: 2.5 });
  const snow = field(scene, { n: 6000, box: 60, h: 30, fall: 1.4, sway: 1.3, size: .35, map: tex(snowArt()), spin: 0 });
  const petals = field(scene, { n: 1600, box: 50, h: 18, fall: .8, sway: 1.8, size: .55, map: tex(petalArt()), spin: 1.2 });
  const leaves = field(scene, { n: 1200, box: 50, h: 18, fall: 1.1, sway: 1.5, size: .75, map: tex(leafArt()), spin: 1.5, color: 0xffffff });
  const flies = field(scene, { n: 500, box: 46, h: 5, fall: -.15, sway: 1.6, size: .5, map: tex(glowArt(220, 255, 140)), spin: 0, additive: true });
  // spray at the foot of the fall
  const spray = field(scene, { n: 1400, box: 8, h: 8, fall: -1.6, sway: .9, size: .55, map: tex(snowArt()), spin: 0, alpha: .35 });
  spray.uniforms.uC.value.set(POOL.x, WATER_Y + 3, -114.5); spray.uniforms.uAmt.value = .8;
  const all = [rain, snow, petals, leaves, flies];
  const target = { rain: 0, snow: 0, petals: 0, leaves: 0, flies: 0 };
  return {
    target,
    update(cam: THREE.Vector3, dt: number, fogC: THREE.Color, fogFar: number, light: number) {
      const k = 1 - Math.exp(-dt * .8);
      ([['rain', rain], ['snow', snow], ['petals', petals], ['leaves', leaves], ['flies', flies]] as const).forEach(([key, m]) => { m.uniforms.uAmt.value += (target[key] - m.uniforms.uAmt.value) * k; });
      for (const m of all) { m.uniforms.uC.value.copy(cam); m.uniforms.uFogC.value.copy(fogC); m.uniforms.uFogF.value = Math.min(fogFar, 80); if (m !== flies) m.uniforms.uCol.value.setScalar(Math.max(.35, light)); }
      flies.uniforms.uC.value.y = cam.y - 2.5;
      spray.uniforms.uFogC.value.copy(fogC); spray.uniforms.uCol.value.setScalar(Math.max(.4, light));
    },
  };
}
