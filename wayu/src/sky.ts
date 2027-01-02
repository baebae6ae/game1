// Sky, light and air through the day: a paper sky with a red sun (as in 일월오봉도) or a pale moon,
// three rings of far 청록 peaks fading into the haze, slow clouds, stars, and the fog that turns distance into paper.
import * as THREE from 'three';
import { peaksArt, mistArt, sunArt, moonArt, inkHillsArt } from './paint';
import { tex } from './mats';
import { lerp, clamp, smooth, TAU, srand, rnd } from './util';

export type Weather = 'clear' | 'cloudy' | 'rain' | 'snow' | 'mist';
type Pal = { top: number; hor: number; fog: number; sun: number; sunI: number; sky: number; gnd: number; hemiI: number; tint: number; ring: number };
const KEYS: [number, Pal][] = [
  [0, { top: 0x10162a, hor: 0x2a3350, fog: 0x2b3249, sun: 0x9fb0d8, sunI: .35, sky: 0x4a5878, gnd: 0x1a1e2a, hemiI: .5, tint: 0x5c657d, ring: .3 }],
  [4.6, { top: 0x2d3654, hor: 0x8a8596, fog: 0x9a95a0, sun: 0xc0a0a0, sunI: .15, sky: 0x8890a8, gnd: 0x3a3a44, hemiI: .65, tint: 0x9097a6, ring: .55 }],
  [6, { top: 0x8d9bb5, hor: 0xf0c9a0, fog: 0xe6d2bc, sun: 0xffb07a, sunI: .8, sky: 0xd8c8c0, gnd: 0x6a5a50, hemiI: .8, tint: 0xe0d2c6, ring: .85 }],
  [8, { top: 0xc4cfcf, hor: 0xefe7d6, fog: 0xe9e2d2, sun: 0xfff0d8, sunI: 1.1, sky: 0xe8e6dc, gnd: 0x8a8070, hemiI: .9, tint: 0xf4efe6, ring: 1 }],
  [12, { top: 0xc2cfd2, hor: 0xece6d6, fog: 0xebe3d1, sun: 0xfffaf0, sunI: 1.25, sky: 0xf0ede4, gnd: 0x8f8676, hemiI: .95, tint: 0xffffff, ring: 1 }],
  [16, { top: 0xc4cacd, hor: 0xefe2cc, fog: 0xe8dcc6, sun: 0xffe6c4, sunI: 1.1, sky: 0xece4d6, gnd: 0x8a7c6a, hemiI: .9, tint: 0xf8f0e4, ring: 1 }],
  [18.3, { top: 0x7d7f9e, hor: 0xeaa676, fog: 0xdcb594, sun: 0xff9a5a, sunI: .8, sky: 0xc8a8a0, gnd: 0x5a4a48, hemiI: .75, tint: 0xe2c4ae, ring: .85 }],
  [19.6, { top: 0x3a4060, hor: 0x9a7a86, fog: 0x7a7488, sun: 0xc08080, sunI: .2, sky: 0x7a80a0, gnd: 0x2a2a34, hemiI: .6, tint: 0x9a96a6, ring: .5 }],
  [21.2, { top: 0x10162a, hor: 0x2a3350, fog: 0x2b3249, sun: 0x9fb0d8, sunI: .35, sky: 0x4a5878, gnd: 0x1a1e2a, hemiI: .5, tint: 0x5c657d, ring: .3 }],
  [24, { top: 0x10162a, hor: 0x2a3350, fog: 0x2b3249, sun: 0x9fb0d8, sunI: .35, sky: 0x4a5878, gnd: 0x1a1e2a, hemiI: .5, tint: 0x5c657d, ring: .3 }],
];
const WEATHER: Record<Weather, { near: number; far: number; grey: number; dim: number; mist: number }> = {
  clear: { near: 40, far: 330, grey: 0, dim: 1, mist: .5 },
  cloudy: { near: 30, far: 260, grey: .35, dim: .8, mist: .7 },
  rain: { near: 14, far: 170, grey: .6, dim: .6, mist: 1 },
  snow: { near: 12, far: 160, grey: .45, dim: .85, mist: .9 },
  mist: { near: 4, far: 95, grey: .2, dim: .85, mist: 1.6 },
};
const ca = new THREE.Color(), cb = new THREE.Color();
function mixHex(a: number, b: number, k: number, out: THREE.Color) { return out.set(a).lerp(cb.set(b), k); }

export function buildSky(scene: THREE.Scene) {
  const fog = new THREE.Fog(0xebe3d1, 40, 330); scene.fog = fog;
  const skyU = { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color() } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform vec3 uTop, uHor, uSun, uSunC; varying vec3 vD;
      void main(){ float h = max(vD.y, 0.); vec3 c = mix(uHor, uTop, pow(h, .55)); c += uSunC * pow(max(dot(vD, uSun), 0.), 10.) * .35; gl_FragColor = vec4(c, 1.); }`,
  }));
  sky.renderOrder = 10; scene.add(sky);      // after everything solid, so that it is painted only where it shows
  const spr = (c: HTMLCanvasElement, s: number) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(c), fog: false, depthWrite: false, transparent: true })); m.scale.setScalar(s); m.renderOrder = -9; scene.add(m); return m; };
  const sun = spr(sunArt(), 70), moon = spr(moonArt(), 46);
  // stars
  srand(99); const sp: number[] = []; for (let i = 0; i < 900; i++) { const a = rnd() * TAU, y = .08 + rnd() * .92, r = Math.sqrt(1 - y * y); sp.push(Math.cos(a) * r * 800, y * 800, Math.sin(a) * r * 800); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const starM = new THREE.PointsMaterial({ color: 0xf4efe0, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const stars = new THREE.Points(sg, starM); stars.renderOrder = -9; scene.add(stars);
  // far rings of peaks
  const ringMat = (t: THREE.Texture) => new THREE.ShaderMaterial({
    uniforms: { uMap: { value: t }, uFog: { value: new THREE.Color() }, uHaze: { value: .3 }, uLight: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform sampler2D uMap; uniform vec3 uFog; uniform float uHaze, uLight; varying vec2 vUv; void main(){ vec4 t = texture2D(uMap, vUv); if (t.a < .01) discard; gl_FragColor = vec4(mix(t.rgb * uLight, uFog, uHaze), t.a); }',
  });
  const rings = ([[560, 230, -30, 7, 11, '#3f6c66', '#b8cbbf', .62], [460, 150, -22, 9, 14, '#4b7a70', '#c0d0c2', .42], [370, 95, -14, 11, 18, '#2f5650', '#a9bcb0', .22]] as [number, number, number, number, number, string, string, number][])
    .map(([r, h, y, sd, n, top, bot, haze]) => {
      const t = tex(peaksArt(sd, n, top, bot, false)); t.wrapS = THREE.RepeatWrapping;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 64, 1, true), ringMat(t)); m.position.y = y + h / 2; m.rotation.y = sd; m.renderOrder = -9 + (600 - r) / 1000; m.userData.haze = haze; m.userData.ring = [r, h, y, sd]; scene.add(m); return m;
    });
  const seen = [rings[0], rings[2]];      // the two that the water shows
  const pano = new THREE.WebGLRenderTarget(512, 64, { depthBuffer: false, type: THREE.HalfFloatType }); pano.texture.wrapS = THREE.RepeatWrapping; let lastPano = -9;
  const ringU = (i: number) => ({ t: (seen[i].material as THREE.ShaderMaterial).uniforms.uMap, q: { value: new THREE.Vector4().fromArray(seen[i].userData.ring) } });
  const panoM = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uTop: skyU.uTop, uHor: skyU.uHor, uR0: ringU(0).t, uQ0: ringU(0).q, uR1: ringU(1).t, uQ1: ringU(1).q, uFogC: { value: new THREE.Color() }, uRL: { value: new THREE.Vector3(1, .5, .5) } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform vec3 uTop, uHor, uFogC, uRL; uniform sampler2D uR0, uR1; uniform vec4 uQ0, uQ1; varying vec2 vU;
      // a ring; q: how far off, how tall, its foot, how it is turned
      vec4 ring(sampler2D t, vec4 q, float rise, float haze) { float v = (q.x * rise - q.z) / q.y; vec4 c = texture2D(t, vec2(vU.x - q.w / 6.28318, clamp(v, .002, .998))); return vec4(mix(c.rgb * uRL.x, uFogC, haze), c.a * step(v, 1.)); }
      void main(){ float y = vU.y * vU.y, rise = y / sqrt(max(1. - y * y, .001)); vec3 c = mix(uHor, uTop, pow(y, .55)); vec4 a = ring(uR0, uQ0, rise, uRL.y), b = ring(uR1, uQ1, rise, uRL.z); c = mix(c, a.rgb, a.a); c = mix(c, b.rgb, b.a); gl_FragColor = vec4(c, 1.); }` });
  const panoQ = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), panoM), panoS = new THREE.Scene(), panoC = new THREE.Camera(); panoQ.frustumCulled = false; panoS.add(panoQ);
  // and between them, a faint ring of ink-washed hills in the manner of 잔영's painted backdrops
  {
    const t = tex(inkHillsArt(4.2, .75)); t.wrapS = THREE.RepeatWrapping;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(415, 415, 90, 64, 1, true), ringMat(t)); m.position.y = -32 + 45; m.rotation.y = 2.3; m.renderOrder = -9 + (600 - 415) / 1000; m.userData.haze = .5; scene.add(m); rings.splice(1, 0, m);
  }
  const ct = tex(mistArt(31), true); ct.repeat.set(3, 1);
  const clouds = new THREE.Mesh(new THREE.CylinderGeometry(330, 330, 70, 48, 1, true), new THREE.MeshBasicMaterial({ map: ct, transparent: true, opacity: .7, side: THREE.BackSide, fog: false, depthWrite: false }));
  clouds.position.y = 40; clouds.renderOrder = -7; scene.add(clouds);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x888070, .9); scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 1.2);      // (its shadows: see light.ts)
  scene.add(dir); scene.add(dir.target);

  const st = { night: 0, fog: new THREE.Color(), tint: new THREE.Color(), light: 1, mist: .5, sunUp: 0, hour: 8, weather: 'clear' as Weather, /** towards the sun or the moon, and how much things are lit from that side alone */ to: new THREE.Vector3(0, 1, 0), lit: 0, warm: new THREE.Color(1, 1, 1) };
  let wNear = 40, wFar = 330, wGrey = 0, wDim = 1, wMist = .5;
  const sunDir = new THREE.Vector3(), moonDir = new THREE.Vector3();
  const pal = (h: number, key: keyof Pal, out: THREE.Color) => {
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++;
    const [h0, p0] = KEYS[i], [h1, p1] = KEYS[i + 1], k = smooth(0, 1, (h - h0) / (h1 - h0));
    return mixHex(p0[key] as number, p1[key] as number, k, out);
  };
  const num = (h: number, key: keyof Pal) => { let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++; const [h0, p0] = KEYS[i], [h1, p1] = KEYS[i + 1]; return lerp(p0[key] as number, p1[key] as number, smooth(0, 1, (h - h0) / (h1 - h0))); };
  const grey = new THREE.Color(0xb9bcbd);
  return {
    st, sun, dir, fog,
    /** what the water mirrors: the sky and its rings of peaks, all round, in one small picture (across: the direction; up:
     *  the square root of how high). Made again twice a second, so the water has only this one picture to look at */
    mirror: pano.texture, hor: skyU.uHor.value, glow: new THREE.Color(),
    reflect(r: THREE.WebGLRenderer, t: number) {
      this.glow.copy(skyU.uSunC.value).multiplyScalar(.55 * (1 - .4 * st.night)); if (t - lastPano < .5 && t >= lastPano) return; lastPano = t;
      const u = panoM.uniforms, M = (i: number) => (seen[i].material as THREE.ShaderMaterial).uniforms; u.uFogC.value.copy(st.fog); u.uRL.value.set(M(0).uLight.value, M(0).uHaze.value, M(1).uHaze.value);
      const old = r.getRenderTarget(); r.setRenderTarget(pano); r.render(panoS, panoC); r.setRenderTarget(old);
    },
    update(hour: number, weather: Weather, focus: THREE.Vector3, cam: THREE.Vector3, dt: number) {
      st.hour = hour; st.weather = weather;
      const W = WEATHER[weather], k = 1 - Math.exp(-dt * 1.2);
      wNear = lerp(wNear, W.near, k); wFar = lerp(wFar, W.far, k); wGrey = lerp(wGrey, W.grey, k); wDim = lerp(wDim, W.dim, k); wMist = lerp(wMist, W.mist, k);
      // sun from the east (+x) across the southern sky; moon on the other side
      const a = (hour - 6) / 12 * Math.PI;
      sunDir.set(Math.cos(a), Math.sin(a) * .85, .45).normalize(); moonDir.set(-Math.cos(a), -Math.sin(a) * .8 + .15, .35).normalize();
      st.sunUp = smooth(-.08, .12, sunDir.y); st.night = 1 - smooth(-.18, .1, sunDir.y);
      const top = pal(hour, 'top', skyU.uTop.value), hor = pal(hour, 'hor', skyU.uHor.value);
      const g2 = grey.clone().multiplyScalar(lerp(.25, 1, 1 - st.night));
      top.lerp(g2, wGrey); hor.lerp(g2, wGrey * .8);
      pal(hour, 'fog', st.fog).lerp(g2, wGrey * .7);
      fog.color.copy(st.fog); fog.near = wNear; fog.far = wFar;
      skyU.uSun.value.copy(st.sunUp > 0 ? sunDir : moonDir); pal(hour, 'sun', skyU.uSunC.value).multiplyScalar(1 - wGrey);
      sun.position.copy(cam).addScaledVector(sunDir, 700); moon.position.copy(cam).addScaledVector(moonDir, 700);
      (sun.material as THREE.SpriteMaterial).opacity = clamp(sunDir.y * 6 + .4, 0, 1) * (1 - wGrey * .9);
      (moon.material as THREE.SpriteMaterial).opacity = clamp(moonDir.y * 6, 0, 1) * (1 - wGrey * .8);
      sky.position.copy(cam); stars.position.copy(cam); starM.opacity = st.night * (1 - wGrey) * .9;
      for (const r of rings) { r.position.x = cam.x * .6; r.position.z = cam.z * .6; const m = r.material as THREE.ShaderMaterial; m.uniforms.uFog.value.copy(st.fog); m.uniforms.uHaze.value = clamp(r.userData.haze + wGrey * .4 + (weather === 'mist' ? .3 : 0), 0, .95); m.uniforms.uLight.value = num(hour, 'ring') * wDim; }
      clouds.position.x = cam.x; clouds.position.z = cam.z; clouds.rotation.y += dt * .004; (clouds.material as THREE.MeshBasicMaterial).color.copy(st.fog).lerp(ca.set(0xffffff), .5 * (1 - st.night)); (clouds.material as THREE.MeshBasicMaterial).opacity = .5 + wGrey * .4;
      // lights
      hemi.color.copy(pal(hour, 'sky', ca)); hemi.groundColor.copy(pal(hour, 'gnd', ca)); hemi.intensity = num(hour, 'hemiI') * lerp(1, .85, wGrey);
      const useSun = st.sunUp > .02; dir.color.copy(pal(hour, 'sun', ca)); const low = 1 - smooth(.15, .6, sunDir.y);
      // on a clear day the light comes more from one side than from all round, the more so the lower the sun
      const clear = Math.max(0, 1 - wGrey * 1.9) * (weather === 'mist' ? .35 : 1); hemi.intensity *= 1 - .20 * clear * (1 - st.night); dir.intensity = num(hour, 'sunI') * wDim * (useSun ? st.sunUp : .9 * (1 - wGrey)) * (1 + (useSun ? .30 + .35 * low : 0) * clear);
      st.to.copy(useSun ? sunDir : moonDir); st.lit = clear * (useSun ? smooth(-.06, .12, sunDir.y) * .80 : .46 * smooth(0, .2, moonDir.y)); st.warm.copy(dir.color); { const m = Math.max(st.warm.r, st.warm.g, st.warm.b, .01); st.warm.multiplyScalar(1 / m); }
      dir.position.copy(focus).addScaledVector(useSun ? sunDir : moonDir, 120); dir.target.position.copy(focus);
      pal(hour, 'tint', st.tint).lerp(g2, wGrey * .3).multiplyScalar(lerp(1, .9, wGrey));
      st.light = (st.tint.r + st.tint.g + st.tint.b) / 3; st.mist = wMist;
    },
  };
}
export type Sky = ReturnType<typeof buildSky>;
