// The painted highland: ground with footpaths, water, 기암 peaks rising out of the sea of clouds, boulders,
// the waterfall off the knoll, a footbridge, ford stones, a thatched hut by the lake and the pavilions.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { groundY, rx, rw, fbm, WATER_Y, LAKE, POOL, KNOLL, HUT, BRIDGE, FORD, WORLD, CLOUD_Y, PAVS, OLD_PAVS, Pav, SPOT, MIRROR, TOWERS, bridgeY, lakeE, mirrorE, wet, pathD, edgeR, coreR } from './terrain';
import { groundArt, rockArt, stoneArt, woodArt, tileArt, thatchArt, fallArt, waterArt, mistArt, Season } from './paint';
import { tex, snowy, U, mirrorU, mirrorSolidMat } from './mats';
import { SHADE_GLSL, SHADE_PARS, shadeUniforms, castSolid } from './light';
import { grow, still } from './grow';
import { srand, rnd, rr, TAU, clamp, smooth, canvas } from './util';

export type Blocker = { x: number; z: number; r: number };
export const blockers: Blocker[] = [];
/** tops of peaks and ledges where pines can cling */
export const ledges: { x: number; y: number; z: number; s: number }[] = [];

const lam = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(o);
function add(scene: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, shadow = true) {
  const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; scene.add(still(m)); return m;
}
/** collects transformed pieces per material and merges them into one mesh each */
class Batch {
  parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  put(geo: THREE.BufferGeometry, mat: THREE.Material, pos: THREE.Vector3Like, rot: THREE.Euler | null = null, scale: THREE.Vector3Like | number = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    const m = new THREE.Matrix4().compose(new THREE.Vector3(pos.x, pos.y, pos.z), new THREE.Quaternion().setFromEuler(rot || new THREE.Euler()), typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(scale.x, scale.y, scale.z));
    g.applyMatrix4(m); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!this.parts.has(mat)) this.parts.set(mat, []); this.parts.get(mat)!.push(g);
  }
  build(scene: THREE.Object3D, shadow = true) {
    const out = new Map<THREE.Material, THREE.Mesh>(); for (const [mat, gs] of this.parts) out.set(mat, add(scene, mergeGeometries(gs), mat, shadow));
    this.parts.clear(); return out;
  }
}

// ------------------------------------------------------------ ground
const GRASS = [0, 1, 2, 3].map(() => new THREE.Color());
/** the greens of the meadow: two broad washes, a deeper one and a pale one; straw in autumn, hidden under the snow in winter */
const GREENS = { green: ['#ccdba6', '#dfe5bb', '#b5cf98', '#efedc6'], straw: ['#dcc692', '#e6d5a6', '#cfae78', '#edddb0'] };
const GROUND_COL: Record<Season, [number, number, number]> = {
  spring: [.95, .96, .88], summer: [.86, .91, .8], autumn: [.98, .91, .78], winter: [1.06, 1.06, 1.06],
};
// The land is laid in tiles, each either rough (seen from afar) or fine (where one walks). Everything is there roughly from
// the start; the tiles round the walker are made fine at once and the others little by little. Tiles behind one's back
// are not drawn at all.
const TILE = 64, FINE = 40, ROUGH = 8;
type Tile = { x: number; z: number; seg: number; mesh: THREE.Mesh; y: Float32Array; info: Float32Array; asked: boolean };
const tileIndex = new Map<number, THREE.BufferAttribute>();
/** the triangles of a tile, and a short curtain round its edge that hides the cracks where fine meets rough */
function indexFor(s: number) {
  let b = tileIndex.get(s); if (b) return b; const W = s + 1, ix: number[] = [], q = (a: number, b: number, c: number, d: number) => ix.push(a, b, c, b, d, c);
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const a = j * W + i; ix.push(a, a + W, a + 1, a + W, a + W + 1, a + 1); }
  const K = W * W; for (let i = 0; i < s; i++) { q(i, i + 1, K + i, K + i + 1); q(s * W + i + 1, s * W + i, K + W + i + 1, K + W + i); q((i + 1) * W, i * W, K + 2 * W + i + 1, K + 2 * W + i); q(i * W + s, (i + 1) * W + s, K + 3 * W + i, K + 3 * W + i + 1); }
  b = new THREE.BufferAttribute(new Uint16Array(ix), 1); tileIndex.set(s, b); return b;
}
/** random numbers on a grid, smoothed by the graphics card itself: one look-up instead of working out four */
function noiseTex() {
  const d = new Uint8Array(65536 * 4); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s >> 11; }
  const t = new THREE.DataTexture(d, 256, 256); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
function buildGround(scene: THREE.Scene) {
  const t = tex(groundArt(), true);
  const mat = lam({ map: t, vertexColors: true }); mat.color.setScalar(1.28);
  // 풀밭: flat patches of two or three greens with ragged edges, as laid down by a wide brush, one over the other
  mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, shadeUniforms); sh.uniforms.uG = { value: GRASS }; sh.uniforms.uNz = { value: noiseTex() };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float gr; varying float vG; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = gr; vW = (modelMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying float vG; varying vec3 vW; uniform vec3 uG[4]; ${SHADE_PARS}
      uniform sampler2D uNz; float gn(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*(3.-2.*f); return texture2D(uNz, (i+f+.5)/256.).r; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 w = vW.xz; float rag = (gn(w*vec2(9.,3.))-.5)*.16 + (gn(w*vec2(23.,7.))-.5)*.1, fw = fwidth(w.x+w.y), ed = .012+fw*.05;
        float a = gn(w*.11+3.)*.65+gn(w*.37)*.35+rag, b = gn(w*.17+21.)*.6+gn(w*.6+5.)*.4+rag, c = gn(w*.4+40.)*.6+gn(w*1.3)*.4+rag;
        vec3 g = mix(uG[0], uG[1], smoothstep(.5-ed,.5+ed,a)); g = mix(g, uG[2], smoothstep(.6-ed,.6+ed,b)*.85); g = mix(g, uG[3], smoothstep(.68-ed,.68+ed,c)*.8);
        float k = smoothstep(.42-ed*3.,.42+ed*3., vG + rag*1.1); vec3 e = diffuseColor.rgb; e *= mix(1., .93, smoothstep(.55-ed,.55+ed,c)); diffuseColor.rgb = mix(e, g*(.9+.1*diffuseColor.r), k); ${SHADE_GLSL} }`); };
  const tiles: Tile[] = [], group = new THREE.Group(); scene.add(group); let season: Season | null = null;
  function* shape(T: Tile, s: number): Generator<void, void, void> {
    const W = s + 1, d = TILE / s, E = s + 3, H = new Float32Array(E * E), n = W * W + 4 * W;
    for (let j = 0; j < E; j++) { for (let i = 0; i < E; i++) H[j * E + i] = groundY(T.x + (i - 1) * d, T.z + (j - 1) * d); if (s > 20 && j % 6 === 5) yield; }
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), info = new Float32Array(W * W * 4); let lo = 1e9, hi = -1e9;
    const set = (k: number, x: number, y: number, z: number, from: number) => { pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; if (from >= 0) { nor[k * 3] = nor[from * 3]; nor[k * 3 + 1] = nor[from * 3 + 1]; nor[k * 3 + 2] = nor[from * 3 + 2]; } uv[k * 2] = (x + WORLD) / 14; uv[k * 2 + 1] = (WORLD - z) / 14; };
    for (let j = 0; j < W; j++) {
      for (let i = 0; i < W; i++) {
        const h = (j + 1) * E + i + 1, y = H[h], x = T.x + i * d, z = T.z + j * d, k = j * W + i; lo = Math.min(lo, y); hi = Math.max(hi, y);
        const nx = H[h - 1] - H[h + 1], nz = H[h - E] - H[h + E], ny = 2 * d, L = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz); nor[k * 3] = nx * L; nor[k * 3 + 1] = ny * L; nor[k * 3 + 2] = nz * L; set(k, x, y, z, -1);
        info[k * 4] = y; info[k * 4 + 1] = y > -3 ? pathD(x, z) : 99; info[k * 4 + 2] = fbm(x * .08 + 9, z * .08); info[k * 4 + 3] = ny * L;
      }
      if (s > 20 && j % 8 === 7) yield;
    }
    const K = W * W, drop = d * .35 + .3; for (let i = 0; i < W; i++) for (const [e, k] of [[0, i], [1, s * W + i], [2, i * W], [3, i * W + s]]) set(K + e * W + i, pos[k * 3], pos[k * 3 + 1] - drop, pos[k * 3 + 2], k);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('gr', new THREE.BufferAttribute(new Float32Array(n), 1)); geo.setIndex(indexFor(s));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(T.x + TILE / 2, (lo + hi) / 2, T.z + TILE / 2), Math.hypot(TILE * .71, (hi - lo) / 2 + 1));
    const old = T.mesh.geometry; T.info = info; T.seg = s; T.mesh.geometry = geo; if (season) paintTile(T, season); old.dispose();
  }
  const now = (g: Generator<void, void, void>) => { while (!g.next().done); };
  for (let j = 0; j < WORLD * 2 / TILE; j++) for (let i = 0; i < WORLD * 2 / TILE; i++) {
    const x = i * TILE - WORLD, z = j * TILE - WORLD; let any = false;
    for (let b = 0; b <= 4 && !any; b++) for (let a = 0; a <= 4; a++) { const X = x + a * 16, Z = z + b * 16; if (Math.hypot(X, Z) < edgeR(Math.atan2(Z, X)) + 24) { any = true; break; } }
    if (!any) continue;      // nothing but cloud
    const mesh = still(new THREE.Mesh(new THREE.BufferGeometry(), mat)); group.add(mesh); const T = { x, z, seg: 0, mesh, y: null!, info: null!, asked: false } as unknown as Tile; tiles.push(T);
  }
  function paintTile(T: Tile, season: Season) {
    const base = GROUND_COL[season], info = T.info, g = T.mesh.geometry, col = g.attributes.color as THREE.BufferAttribute, gr = g.attributes.gr as THREE.BufferAttribute, W = T.seg + 1, K = W * W, s = T.seg;
    for (let i = 0; i < K; i++) {
      const y = info[i * 4], pd = info[i * 4 + 1], nz = info[i * 4 + 2], up = info[i * 4 + 3];
      let r = base[0], g = base[1], b = base[2];
      // dry-brush: patches of darker growth, pale on steep or high rock
      const k = .9 + nz * .14; r *= k; g *= k; b *= k;
      const rock = smooth(.86, .62, up) * (season === 'winter' ? .4 : 1), high = smooth(18, 40, y) + smooth(-2, -20, y);
      // footpaths: trodden earth, a little darker at the edges like a brush lifted off the paper
      const path = 1 - smooth(.9, 1.7, pd), rim = (1 - smooth(1.5, 2.1, pd)) * smooth(1.1, 1.6, pd);
      const pc = season === 'winter' ? [.93, .92, .9] : [.97, .9, .78];
      r += (pc[0] - r) * path; g += (pc[1] - g) * path; b += (pc[2] - b) * path; r -= rim * .07; g -= rim * .07; b -= rim * .06;
      r += (.74 - r) * Math.max(rock, high * .7); g += (.72 - g) * Math.max(rock, high * .7); b += (.68 - b) * Math.max(rock, high * .7);
      // sand and pebbles at the water's edge, dark wet bed below it
      const wet = smooth(WATER_Y + .7, WATER_Y + .05, y); r += (.86 - r) * wet * .8; g += (.83 - g) * wet * .8; b += (.76 - b) * wet * .8;
      const bed = smooth(WATER_Y, WATER_Y - 1, y); r *= 1 - bed * .5; g *= 1 - bed * .45; b *= 1 - bed * .4;
      col.setXYZ(i, r, g, b); gr.setX(i, clamp(1 - path * 1.2 - rim * .35 - Math.max(rock, high * .7) * .9 - wet, 0, 1) * (season === 'winter' ? 0 : 1));
    }
    for (let i = 0; i < W; i++) for (const [e, k] of [[0, i], [1, s * W + i], [2, i * W], [3, i * W + s]]) { const q = K + e * W + i; col.setXYZ(q, col.getX(k), col.getY(k), col.getZ(k)); gr.setX(q, gr.getX(k)); }
    col.needsUpdate = gr.needsUpdate = true;
  }
  const far = (T: Tile, x: number, z: number) => Math.hypot(Math.max(T.x - x, 0, x - T.x - TILE), Math.max(T.z - z, 0, z - T.z - TILE));
  let px = 0, pz = 0, tick = 0;
  return {
    paint(s: Season) { GRASS.forEach((c, i) => c.set((s === 'autumn' ? GREENS.straw : GREENS.green)[i])); if (s === season) return; season = s; for (const T of tiles) if (T.seg) paintTile(T, s); },
    /** the walker is here: what lies within `at once` metres is made fine now, what lies within `soon` as time allows */
    around(x: number, z: number, atOnce: number, soon: number) {
      px = x; pz = z;
      for (const T of tiles) { const d = far(T, x, z); if (T.seg === FINE) continue; if (d < atOnce) { T.asked = true; now(shape(T, FINE)); } else if (d < soon && !T.asked) { T.asked = true; if (!T.seg) now(shape(T, ROUGH)); grow(shape(T, FINE), () => far(T, px, pz)); } else if (!T.seg) now(shape(T, ROUGH)); }
    },
    follow(x: number, z: number, atOnce: number, soon: number) { if (tick++ % 20 === 0) this.around(x, z, atOnce, soon); },
  };
}

// ------------------------------------------------------------ water (one sheet at the river's level; the ground hides it where it is dry)
function heightTex() {
  const N = WORLD * 2, data = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + .5) / N * WORLD * 2 - WORLD, z = (j + .5) / N * WORLD * 2 - WORLD;
    const k = (j * N + i) * 4; data[k] = data[k + 3] = 255; if (!wet(x, z)) continue;      // (most of the land is dry: nothing to work out there)
    data[k] = clamp((groundY(x, z) + 4.5) / 6, 0, 1) * 255; data[k + 1] = clamp(1 - Math.min(lakeE(x, z), mirrorE(x, z)), 0, 1) * 255; data[k + 2] = 255;
  }
  const t = new THREE.DataTexture(data, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
function buildWater(scene: THREE.Scene) {
  const rip = tex(waterArt(), true); rip.colorSpace = THREE.NoColorSpace;
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: U.time, uH: { value: heightTex() }, uRip: { value: rip }, uWorld: { value: WORLD },
    uDeep: { value: new THREE.Color(0x9dbfc0) }, uShal: { value: new THREE.Color(0xcfdfd6) }, uSky: { value: new THREE.Color(0xebe3d1) }, uInk: { value: new THREE.Color(0x2a2a30) },
    uLight: { value: 1 }, uGlow: { value: new THREE.Color(0, 0, 0) },
  }]);
  uniforms.uTime = U.time; mirrorU.uH.value = uniforms.uH.value; mirrorU.uRip.value = rip; mirrorU.uWorld.value = WORLD; mirrorU.uWY.value = WATER_Y;
  // the sky it mirrors, as one picture (see sky.ts)
  Object.assign(uniforms, { uSun: { value: new THREE.Vector3(0, 1, 0) }, uPan: { value: null } });
  const mat = new THREE.ShaderMaterial({
    uniforms, fog: true, transparent: true, depthWrite: false,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 vW;
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float uTime, uWorld, uLight; uniform sampler2D uH, uRip; uniform vec3 uDeep, uShal, uSky, uInk, uSun, uGlow; uniform sampler2D uPan;
      varying vec3 vW;
      float turn(vec2 p) { vec2 a = abs(p); float k = min(a.x, a.y) / max(max(a.x, a.y), .0001), s = k * k, r = ((-.0464964749 * s + .15931422) * s - .327622764) * s * k + k; if (a.x > a.y) r = 1.57079637 - r; if (p.y < 0.) r = 3.14159274 - r; return p.x < 0. ? -r : r; }   // atan(x, z), near enough
      void main() {
        vec2 huv = (vW.xz + uWorld) / (2. * uWorld);
        vec4 h = texture2D(uH, huv);
        float g = h.r * 6. - 4.5, dep = ${WATER_Y.toFixed(2)} - g, lake = h.g;
        if (dep < -.05 || h.b < .5) discard;
        float flow = 1. - smoothstep(0., .3, lake);
        vec2 uv = vW.xz * .045; uv.y -= uTime * .09 * flow; uv.x += uTime * .004;
        float r1 = texture2D(uRip, uv).r, r2 = texture2D(uRip, vW.xz * .021 + vec2(uTime * .006, -uTime * .04 * flow)).r;
        vec3 col = mix(uShal, uDeep, smoothstep(.0, 1.4, dep));
        col *= mix(.78, 1.04, r1 * r2);
        vec3 V = normalize(cameraPosition - vW); float fres = 1. - clamp(V.y, 0., 1.); fres *= fres * fres;
        col *= uLight;
        // the sky, the far peaks and the light lie on it, shaken a little by the ripples; the flatter one looks, the clearer
        vec3 R = vec3(-V.x + (r1 - .5) * .07, max(V.y + (r2 - .5) * .10 + (r1 - .5) * .05, .004), -V.z + (r2 - .5) * .07);
        vec3 sk = textureLod(uPan, vec2(turn(R.xz) * .1591549, sqrt(R.y)), 0.).rgb; float calm = smoothstep(.05, .7, dep); col = mix(col, sk * vec3(.80, .93, .95) * mix(.88, 1.06, r1), (.16 + .74 * fres) * calm);
        float up = dot(normalize(vec3(R.x, R.y * .35, R.z)), uSun); col += uGlow * exp2(130. * (up - 1.)) * smoothstep(.50, .74, r1 * .6 + r2 * .5) * calm;
        // an ink stroke along the shore, with a pale band just inside it
        float shore = 1. - smoothstep(.0, .09, dep), foam = smoothstep(.06, .12, dep) * (1. - smoothstep(.12, .3, dep));
        col = mix(col, vec3(.96, .95, .92) * uLight, foam * .35 * (.6 + r1 * .4));
        col = mix(col, uInk, shore * .45);
        gl_FragColor = vec4(col, mix(.82, .94, smoothstep(0., 1.5, dep)));
        #include <fog_fragment>
      }`,
  });
  // laid only where there is water, in squares of 16 m
  const C = 16, n = WORLD * 2 / C, px = (uniforms.uH.value as THREE.DataTexture).image.data as Uint8Array, v: number[] = [], ix: number[] = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let any = false; for (let b = -1; b <= C && !any; b += 2) for (let a = -1; a <= C; a += 2) { const X = clamp(i * C + a, 0, WORLD * 2 - 1), Z = clamp(j * C + b, 0, WORLD * 2 - 1); if (px[(Z * WORLD * 2 + X) * 4 + 2]) { any = true; break; } }
    if (!any) continue; const x = i * C - WORLD, z = j * C - WORLD, k = v.length / 3; v.push(x, 0, z, x + C, 0, z, x, 0, z + C, x + C, 0, z + C); ix.push(k, k + 2, k + 1, k + 2, k + 3, k + 1);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setIndex(ix);
  const m = new THREE.Mesh(geo, mat); m.position.y = WATER_Y; m.renderOrder = 2; scene.add(m);
  return mat;
}

// ------------------------------------------------------------ 기암: tall rock pillars in the manner of a 산수화
function peakGeo(R: number, H: number, seed: number) {
  const pts: THREE.Vector2[] = [], N = 30;
  for (let i = 0; i <= N; i++) {
    const t = i / N; let r = R * (1 - .5 * t) * (1 + .22 * Math.sin(Math.PI * t * 1.2));
    if (t > .84) r *= Math.sqrt(Math.max(0, 1 - Math.pow((t - .84) / .16, 2)));
    pts.push(new THREE.Vector2(Math.max(r, .001), H * t + (t > .84 ? R * .25 * (t - .84) / .16 : 0)));
  }
  const g = new THREE.LatheGeometry(pts, 26);
  const p = g.attributes.position as THREE.BufferAttribute, lean = rr(-.25, .25), lean2 = rr(-.25, .25);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), t = y / H;
    let f = 1 + .3 * fbm(Math.cos(a) * 1.3 + seed, Math.sin(a) * 1.3 + t * 3.5) + .14 * fbm(a * 4 + seed, t * 14);
    f *= 1 - .07 * Math.max(0, Math.sin(t * 26 + seed));     // ledges
    p.setXYZ(i, x * f + lean * t * t * H * .2, y, z * f + lean2 * t * t * H * .2);
  }
  g.computeVertexNormals(); return g;
}
function boulderGeo(seed: number) {
  const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); const f = 1 + .3 * fbm(v.x * 1.4 + seed, v.y * 1.4 + v.z * 1.1); v.multiplyScalar(f); if (v.y < -.2) v.y = -.2 + (v.y + .2) * .3; p.setXYZ(i, v.x, v.y * .75, v.z); }
  g.computeVertexNormals(); return g;
}
/** the three rocks' paints, and the islets in the lake as they were made (to draw them again in the water) */
let peakMats: THREE.Material[] = []; const lakeRocks: { g: THREE.BufferGeometry; at: THREE.Vector3; turn: number }[] = [];
function buildPeaks(b: Batch) {
  const mats = peakMats = [0, 1, 2].map(i => { const t = tex(rockArt(i * 31 + 5)); return snowy(lam({ map: t })); });
  srand(77);
  // rocks crowning the knoll the stream falls from, a couple of islets in the lake
  const list: [number, number, number, number, number][] = [
    [KNOLL.x - 16, KNOLL.z - 4, 26, 6, 0], [KNOLL.x + 15, KNOLL.z - 2, 22, 5, 0], [KNOLL.x + 2, KNOLL.z - 18, 34, 8, 0], [KNOLL.x - 6, KNOLL.z + 6, 14, 4, 0],
    [LAKE.x + 16, LAKE.z + 9, 11, 3.2, 0], [LAKE.x - 6, LAKE.z + 15, 15, 3.4, 0],
  ];
  // and out beyond the edges, peaks standing in the sea of clouds: low islets near, taller ones far off in the haze
  const top = (lo: number, hi: number) => rr(lo, hi) - (CLOUD_Y - 30);
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + rr(-.1, .1), r = edgeR(a) + rr(28, 70), h = top(CLOUD_Y + 2, CLOUD_Y + 16); list.push([Math.cos(a) * r, Math.sin(a) * r, h, rr(5, 9), 1]); }
  for (let i = 0; i < 22; i++) { const a = i / 22 * TAU + rr(-.1, .1), r = edgeR(a) + rr(130, 260), h = top(15, 60); list.push([Math.cos(a) * r, Math.sin(a) * r, h, h * rr(.12, .2), 1]); }
  for (let i = 0; i < 18; i++) { const a = i / 18 * TAU + rr(-.12, .12), r = rr(380, 560), h = top(50, 130); list.push([Math.cos(a) * r, Math.sin(a) * r, h, h * rr(.12, .18), 1]); }
  list.forEach(([x, z, h, r, far], i) => {
    const y = far ? CLOUD_Y - 30 : groundY(x, z) - 2, H = h, g = peakGeo(r, H, i * 3.1);
    const turn = rnd() * TAU; b.put(g, mats[i % 3], { x, y, z }, new THREE.Euler(0, turn, 0)); if (i === 4 || i === 5) lakeRocks.push({ g, at: new THREE.Vector3(x, y, z), turn });
    ledges.push({ x, y: y + H * .97 + r * .2, z, s: clamp(H / 30, .5, 1.8) });
    for (let k = 0; k < (far ? 2 : 3); k++) { const a = rnd() * TAU, t = .5 + rnd() * .35; ledges.push({ x: x + Math.cos(a) * r * (1 - .5 * t) * .95, y: y + H * t, z: z + Math.sin(a) * r * (1 - .5 * t) * .95, s: .5 + rnd() * .5 }); }
    if (!far) blockers.push({ x, z, r: r * 1.05 });
  });
  // boulders along the stream and at the foot of the fall
  const smat = snowy(lam({ map: tex(stoneArt(176)) }));
  const bg = [0, 1, 2, 3].map(i => boulderGeo(i * 7.7));
  for (let i = 0; i < 80; i++) {
    const z = rr(-84, 56), side = rnd() < .5 ? -1 : 1, d = rw(z) * rr(.7, 2.2), x = rx(z) + side * d, s = rr(.5, 1.8);
    if (Math.abs(z - BRIDGE.z) < 4 || Math.abs(z - FORD.z) < 3) continue;
    b.put(bg[i % 4], smat, { x, y: groundY(x, z) - s * .2, z }, new THREE.Euler(0, rnd() * TAU, 0), { x: s * rr(.8, 1.4), y: s, z: s * rr(.8, 1.3) });
    if (s > .9 && groundY(x, z) > WATER_Y) blockers.push({ x, z, r: s * .9 });
  }
  for (let i = 0; i < 22; i++) { const a = rr(-.9, .9) + Math.PI * 1.5, r = POOL.r * rr(.8, 1.3), x = POOL.x + Math.cos(a) * r * 1.3, z = POOL.z + Math.sin(a) * r * .7 - 2, s = rr(1, 2.6); b.put(bg[i % 4], smat, { x, y: groundY(x, z) - .4, z }, new THREE.Euler(0, rnd() * TAU, 0), s); }
  // flat sitting stones scattered in the meadows
  for (let i = 0; i < 40; i++) { const a = rr(0, TAU), r = rr(20, 140), x = Math.cos(a) * r, z = Math.sin(a) * r; if (wet(x, z) || pathD(x, z, true) < 3 || r > coreR(a) - 6) continue; const s = rr(.5, 1.2), turn = rnd() * TAU; if (pathD(x, z) < 2.2) continue; b.put(bg[i % 4], smat, { x, y: groundY(x, z) - .25, z }, new THREE.Euler(0, turn, 0), { x: s * 1.4, y: s * .6, z: s * 1.2 }); blockers.push({ x, z, r: s * 1.1 }); }
  b.put(bg[1], smat, { x: SPOT.turtle.x, y: WATER_Y - .6, z: SPOT.turtle.z }, null, { x: 2.2, y: 1.1, z: 1.6 });
  b.put(bg[2], smat, { x: SPOT.pine.x, y: groundY(SPOT.pine.x, SPOT.pine.z) - .6, z: SPOT.pine.z }, null, { x: 3, y: 1.6, z: 2.6 });
  // the outer lands: stones in the grass, along the pond, and the stone towers (돌탑) passers-by have piled up
  srand(311);
  for (let i = 0; i < 70; i++) { const a = rr(0, TAU), r = rr(150, 290), x = Math.cos(a) * r, z = Math.sin(a) * r; if (r > edgeR(a) - 7 || wet(x, z) || pathD(x, z) < 3) continue; const s = rr(.5, 1.5); b.put(bg[i % 4], smat, { x, y: groundY(x, z) - .25, z }, new THREE.Euler(0, rnd() * TAU, 0), { x: s * 1.4, y: s * .7, z: s * 1.2 }); blockers.push({ x, z, r: s * 1.1 }); }
  for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + rr(-.1, .1), x = MIRROR.x + Math.cos(a) * MIRROR.rx * rr(1.0, 1.12), z = MIRROR.z + Math.sin(a) * MIRROR.rz * rr(1.0, 1.12), s = rr(.4, 1.5); if (x < MIRROR.x - 20 && rnd() < .7) continue; b.put(bg[i % 4], smat, { x, y: groundY(x, z) - s * .25, z }, new THREE.Euler(0, rnd() * TAU, 0), { x: s * 1.3, y: s * .8, z: s }); blockers.push({ x, z, r: s }); }
  for (let i = 0; i < 17; i++) {
    const a = i * 2.4, r = 3 + Math.sqrt(i / 17) * (TOWERS.r - 3), x = TOWERS.x + Math.cos(a) * r, z = TOWERS.z + Math.sin(a) * r; if (pathD(x, z) < 2) continue; const H = i % 5 === 0 ? 3.4 : rr(1, 2.3); let y = groundY(x, z) - .15, w = H * .34;
    const n = Math.round(H / .3); for (let k = 0; k < n; k++) { const h = H / n * rr(.85, 1.25); b.put(bg[(i + k) % 4], smat, { x: x + rr(-.07, .07) * w, y, z: z + rr(-.07, .07) * w }, new THREE.Euler(0, rnd() * TAU, 0), { x: w * rr(.9, 1.1), y: h * .78, z: w * rr(.85, 1.1) }); y += h * .78; w *= .87; }
    blockers.push({ x, z, r: H * .36 });
  }
  return smat;
}
/** 괴석: a tall rock worn through with holes, like a scholar's stone */
function holeyRock(b: Batch, mat: THREE.Material) {
  const { x, z } = SPOT.rock, y = groundY(x, z);
  const parts: THREE.BufferGeometry[] = [];
  srand(5);
  for (let i = 0; i < 5; i++) {
    const g = new THREE.TorusGeometry(rr(.7, 1.1), rr(.35, .55), 10, 18), p = g.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < p.count; k++) { const v = new THREE.Vector3().fromBufferAttribute(p, k); v.multiplyScalar(1 + .25 * fbm(v.x * 2 + i, v.y * 2 + v.z)); p.setXYZ(k, v.x, v.y, v.z); }
    g.computeVertexNormals();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(rr(-.5, .5), .9 + i * .85, rr(-.3, .3)), new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(-.6, .6), rr(0, TAU), rr(-.6, .6) + Math.PI / 2 * (i % 2))), new THREE.Vector3(1, 1.3, 1)));
    parts.push(g.toNonIndexed());
  }
  const base = boulderGeo(3).toNonIndexed(); base.scale(1.5, 1.2, 1.3); parts.push(base);
  for (const p of parts) for (const k of Object.keys(p.attributes)) if (!['position', 'normal', 'uv'].includes(k)) p.deleteAttribute(k);
  b.put(mergeGeometries(parts), mat, { x, y, z }, new THREE.Euler(0, .6, 0));
  blockers.push({ x, z, r: 1.6 });
}

// ------------------------------------------------------------ waterfall
function buildFall(scene: THREE.Scene) {
  const t = tex(fallArt(), true); t.colorSpace = THREE.NoColorSpace;
  const x0 = POOL.x, W = 4.5, rows = 24, geo = new THREE.BufferGeometry(), pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const s = j / rows, z = -101 + s * 12, y = Math.max(WATER_Y, groundY(x0, z) + .6 * (1 - s)) + .45;
    for (const u of [-1, 1]) { pos.push(x0 + u * W / 2 * (1 + s * .5), y, z + 1); uv.push(u * .5 + .5, s * 3); }
    if (j) { const a = (j - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uMap: { value: t }, uLight: { value: 1 } }]), fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `#include <fog_pars_vertex>
      varying vec2 vUv; void main() { vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `#include <fog_pars_fragment>
      uniform sampler2D uMap; uniform float uTime, uLight; varying vec2 vUv;
      void main() { float a = texture2D(uMap, vec2(vUv.x, vUv.y * .6 - uTime * 1.1)).r * .7 + texture2D(uMap, vec2(vUv.x * 1.7 + .3, vUv.y * .9 - uTime * 1.6)).r * .5;
        float edge = smoothstep(0., .18, vUv.x) * smoothstep(1., .82, vUv.x);
        gl_FragColor = vec4(vec3(.95, .96, .96) * uLight, clamp(a, 0., 1.) * edge * .92);
        #include <fog_fragment>
      }`,
  });
  mat.uniforms.uTime = U.time;
  const m = new THREE.Mesh(geo, mat); m.renderOrder = 3; scene.add(m);
  return mat;
}

// ------------------------------------------------------------ bridge, ford, hut, pavilion
function buildBridge(b: Batch, wood: THREE.Material, dark: THREE.Material) {
  const bx = rx(BRIDGE.z), plank = new THREE.BoxGeometry(.36, .1, BRIDGE.w * 2), post = new THREE.CylinderGeometry(.07, .08, 1, 6);
  for (let u = -BRIDGE.half; u <= BRIDGE.half; u += .4) {
    const y = bridgeY(u), s = (bridgeY(u + .1) - bridgeY(u - .1)) / .2;
    b.put(plank, wood, { x: bx + u, y: y - .05, z: BRIDGE.z }, new THREE.Euler(0, 0, Math.atan(s)));
  }
  for (const side of [-1, 1]) {
    const pts: THREE.Vector3[] = [];
    for (let u = -BRIDGE.half; u <= BRIDGE.half + .01; u += .5) pts.push(new THREE.Vector3(bx + u, bridgeY(u) + .85, BRIDGE.z + side * (BRIDGE.w - .05)));
    b.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .05, 5), dark, { x: 0, y: 0, z: 0 });
    for (let u = -BRIDGE.half + .3; u <= BRIDGE.half; u += 1.6) b.put(post, dark, { x: bx + u, y: bridgeY(u) + .4, z: BRIDGE.z + side * (BRIDGE.w - .05) }, null, { x: 1, y: .9, z: 1 });
  }
  const pier = new THREE.CylinderGeometry(.16, .18, 3, 7);
  for (const u of [-2.6, 2.6]) for (const side of [-1, 1]) b.put(pier, dark, { x: bx + u, y: bridgeY(u) - 1.5, z: BRIDGE.z + side * .8 });
}
function buildFord(b: Batch, mat: THREE.Material) {
  const fx = rx(FORD.z), w = rw(FORD.z) * 1.3, g = new THREE.CylinderGeometry(.55, .62, .5, 9);
  srand(3); for (let u = -w; u <= w; u += 1.05) b.put(g, mat, { x: fx + u + rr(-.1, .1), y: WATER_Y - .02, z: FORD.z + rr(-.2, .2) }, new THREE.Euler(0, rnd() * 3, 0), { x: rr(.9, 1.2), y: 1, z: rr(.85, 1.1) });
}
/** a hexagonal pavilion roof: six eaves that sweep up at each corner */
function hexRoofGeo(R: number, H: number, lift: number) {
  const nr = 14, na = 72, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) {
    const t = j / nr, a = i / na * TAU, sect = ((a % (TAU / 6)) + TAU / 6) % (TAU / 6) - TAU / 12, hexR = R * Math.cos(TAU / 12) / Math.cos(sect);
    const r = hexR * (1 - t), corner = Math.pow(Math.abs(Math.cos(3 * a)), 10);
    pos.push(Math.cos(a) * r, H * Math.pow(t, 1.8) + lift * corner * Math.pow(1 - t, 2.2), Math.sin(a) * r); uv.push(a * R / 1.4, (1 - t) * R / 1.4);
    if (i && j) { const p = (j - 1) * (na + 1) + i - 1, c = p + na + 1; idx.push(p, p + 1, c, p + 1, c + 1, c); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function bandArt() {
  const [c, g] = canvas(512, 64);
  g.fillStyle = '#2e7a63'; g.fillRect(0, 0, 512, 64); g.fillStyle = '#284b78'; g.fillRect(0, 0, 512, 8); g.fillRect(0, 56, 512, 8);
  for (let x = 32; x < 512; x += 64) { g.fillStyle = '#b23a2e'; g.beginPath(); g.arc(x, 32, 16, 0, TAU); g.fill(); g.fillStyle = '#f2ead6'; g.beginPath(); g.arc(x, 32, 7, 0, TAU); g.fill(); }
  return c;
}
function buildPavilion(b: Batch, wood: THREE.Material, stone: THREE.Material, roofM: THREE.Material, band: THREE.Material, floor: THREE.Material, P: Pav) {
  const { x, z, y } = P, R = 2.9;
  b.put(new THREE.CylinderGeometry(R + .5, R + .7, 1.3, 6), stone, { x, y: y - .7, z }, new THREE.Euler(0, Math.PI / 6, 0));
  b.put(new THREE.CylinderGeometry(R, R, .18, 6), floor, { x, y: y - .08, z }, new THREE.Euler(0, Math.PI / 6, 0));
  const pillar = new THREE.CylinderGeometry(.13, .15, 2.7, 8);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, px = x + Math.cos(a) * (R - .25), pz = z + Math.sin(a) * (R - .25); b.put(pillar, wood, { x: px, y: y + 1.35, z: pz }); blockers.push({ x: px, z: pz, r: .3 }); }
  b.put(new THREE.CylinderGeometry(R - .1, R - .1, .35, 6, 1, true), band, { x, y: y + 2.75, z }, new THREE.Euler(0, Math.PI / 6, 0));
  b.put(hexRoofGeo(R + 1.4, 1.9, .75), roofM, { x, y: y + 2.85, z }, new THREE.Euler(0, Math.PI / 6, 0));
  b.put(new THREE.SphereGeometry(.22, 10, 8), wood, { x, y: y + 4.85, z });
  b.put(new THREE.CylinderGeometry(.04, .12, .7, 6), wood, { x, y: y + 5.2, z });
  // a low rail between the posts, open on the side toward the valley
  for (let i = 0; i < 6; i++) { if (i === (P.rot | 0)) continue; const a0 = i / 6 * TAU, a1 = (i + 1) / 6 * TAU; const p0 = new THREE.Vector3(x + Math.cos(a0) * (R - .25), y + .55, z + Math.sin(a0) * (R - .25)), p1 = new THREE.Vector3(x + Math.cos(a1) * (R - .25), y + .55, z + Math.sin(a1) * (R - .25)); b.put(new THREE.TubeGeometry(new THREE.LineCurve3(p0, p1), 1, .05, 5), wood, { x: 0, y: 0, z: 0 }); }
}
function buildHut(b: Batch, wood: THREE.Material, stone: THREE.Material) {
  const { x, z, rot } = HUT, y = groundY(x, z), e = new THREE.Euler(0, rot, 0), q = new THREE.Quaternion().setFromEuler(e);
  const at = (lx: number, ly: number, lz: number) => { const v = new THREE.Vector3(lx, ly, lz).applyQuaternion(q); return { x: x + v.x, y: y + ly, z: z + v.z }; };
  const mud = lam({ color: 0xd9ccb0 }), paper = lam({ color: 0xf2ecdf }), thatch = snowy(lam({ map: tex(thatchArt(), true) }), 1.3);
  b.put(new THREE.BoxGeometry(7.2, .5, 4.6), stone, at(0, .1, 0), e);
  b.put(new THREE.BoxGeometry(6.4, 2.2, 3.6), mud, at(0, 1.45, -.2), e);
  for (const lx of [-2.2, 0, 2.2]) b.put(new THREE.BoxGeometry(1.1, 1.5, .06), paper, at(lx, 1.45, 1.62), e);
  for (const lx of [-3.1, -1.1, 1.1, 3.1]) b.put(new THREE.BoxGeometry(.18, 2.4, .18), wood, at(lx, 1.5, 1.6), e);
  b.put(new THREE.BoxGeometry(6.6, .16, .2), wood, at(0, 2.6, 1.6), e);
  b.put(new THREE.BoxGeometry(6.2, .14, 1.1), lam({ map: tex(woodArt('#8a6446')) }), at(0, .75, 2.1), e);   // 툇마루
  const roof = new THREE.SphereGeometry(1, 24, 12, 0, TAU, 0, Math.PI / 2);
  b.put(roof, thatch, at(0, 2.5, -.15), e, { x: 4.7, y: 1.35, z: 3.35 });
  b.put(new THREE.TorusGeometry(1, .07, 4, 32), wood, at(0, 2.6, -.15), new THREE.Euler(Math.PI / 2, 0, -rot), { x: 4.65, y: 3.3, z: 1 });
  // 장독: three onggi jars beside the hut
  const jar = new THREE.LatheGeometry([[.001, 0], [.32, .02], [.5, .35], [.52, .55], [.4, .85], [.28, .92], [.3, .98], [.001, 1]].map(([a, c]) => new THREE.Vector2(a, c)), 16);
  const onggi = lam({ color: 0x4a3024 });
  [[-4.6, .9, 1], [-5.4, .2, .8], [-4.8, -.7, .65]].forEach(([lx, lz, s]) => b.put(jar, onggi, at(lx, .02, lz), null, { x: s * 1.1, y: s * 1.1, z: s * 1.1 }));
  // a woven twig fence (사립) on the lake side
  const stick = new THREE.CylinderGeometry(.03, .04, 1.1, 5);
  for (let u = -6; u <= 6; u += .25) { if (Math.abs(u) < .9) continue; b.put(stick, wood, at(u, .5, 5.4 + Math.sin(u * .4) * .3), new THREE.Euler(rr(-.06, .06), 0, rr(-.06, .06))); }
  for (const [lx, lz] of [[0, -.2], [-2.4, -.2], [2.4, -.2]]) { const p = at(lx, 0, lz); blockers.push({ x: p.x, z: p.z, r: 2.1 }); }
  for (const [lx, lz] of [[-4.8, .2]]) { const p = at(lx, 0, lz); blockers.push({ x: p.x, z: p.z, r: 1 }); }
}
/** the sea of clouds below the edges: two drifting layers that hide the long fall */
function buildClouds(scene: THREE.Scene) {
  const t = tex(mistArt(41), true);
  const layers: THREE.Mesh[] = [];
  [[CLOUD_Y, 1, 8], [CLOUD_Y + 7, .55, 5]].forEach(([y, op, rep], i) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: t }, uOp: { value: op }, uCol: { value: new THREE.Color(1, 1, 1) }, uShade: { value: new THREE.Color(.8, .8, .82) }, uTime: U.time, uRep: { value: rep }, uK: { value: i } }, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vUv; varying float vD; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: `uniform sampler2D uMap; uniform float uOp, uTime, uRep, uK; uniform vec3 uCol, uShade; varying vec2 vUv; varying float vD;
        void main(){ vec2 uv = vUv * uRep; float a = texture2D(uMap, uv * vec2(1., 3.) + vec2(uTime * .004, uTime * .002)).a, b = texture2D(uMap, uv * vec2(1.7, 5.) - vec2(uTime * .003, -uTime * .001)).a;
          float c = clamp(a * 1.4 + b * 1.1, 0., 1.); float base = uK < .5 ? .82 : 0.;
          float alpha = clamp(base + c * .9, 0., 1.) * uOp * smoothstep(1500., 600., vD);
          gl_FragColor = vec4(mix(uShade, uCol, .55 + c * .45), alpha); }`,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3200, 3200), mat); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = 1; scene.add(m); layers.push(m);
  });
  return layers;
}
/** the boat moored at the lake's north shore */
export function boatMesh() {
  const g = new THREE.Group();
  const shape = new THREE.Shape(); shape.moveTo(-2.1, 0); shape.quadraticCurveTo(-1.4, -.62, 0, -.66); shape.quadraticCurveTo(1.4, -.62, 2.2, 0); shape.quadraticCurveTo(1.4, .62, 0, .66); shape.quadraticCurveTo(-1.4, .62, -2.1, 0);
  const hull = new THREE.ExtrudeGeometry(shape, { depth: .45, bevelEnabled: false }); hull.rotateX(Math.PI / 2); hull.translate(0, .2, 0);
  const wood = lam({ map: tex(woodArt('#5a3e2a')) });
  const h = new THREE.Mesh(hull, wood); h.castShadow = true; g.add(h);
  const inner = new THREE.Mesh(new THREE.BoxGeometry(2.6, .06, .8), lam({ color: 0x7a5a40 })); inner.position.y = -.05; g.add(inner);
  const oar = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 3.2, 5), lam({ color: 0x3a2a20 })); oar.rotation.z = 1.35; oar.rotation.y = .3; oar.position.set(-1.7, .3, .3); g.add(oar);
  return g;
}

// ------------------------------------------------------------ mist bands that drift between the peaks (thin near the eye, thick far off)
function buildMist(scene: THREE.Scene) {
  const layers: THREE.Mesh[] = [];
  [[5.5, .5, 2], [12, .35, 3], [32, .3, 5]].forEach(([h, op, sd]) => {
    const t = tex(mistArt(sd), true); t.repeat.set(3, 9);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: t }, uOp: { value: op }, uCol: { value: new THREE.Color(1, 1, 1) }, uOff: { value: new THREE.Vector2() } }, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vUv; varying float vD; varying vec2 vW; void main(){ vUv = uv; vW = (modelMatrix * vec4(position, 1.)).xz; vec4 mv = modelViewMatrix * vec4(position, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
      // the bands stay over the highland: out beyond the cliffs they would slice the far peaks into stripes
      fragmentShader: 'uniform sampler2D uMap; uniform float uOp; uniform vec3 uCol; uniform vec2 uOff; varying vec2 vUv; varying float vD; varying vec2 vW; void main(){ float a = uOp * smoothstep(18., 70., vD) * (1. - smoothstep(140., 235., length(vW))); if (a < .004) discard; a *= texture2D(uMap, vUv * vec2(3., 9.) + uOff).a; if (a < .004) discard; gl_FragColor = vec4(uCol, a); }',
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(WORLD * 2.4, WORLD * 2.4), mat);
    m.rotation.x = -Math.PI / 2; m.position.y = h; m.renderOrder = 5; m.userData.base = op; scene.add(m); layers.push(m);
  });
  return layers;
}

export function buildWorld(scene: THREE.Scene) {
  const b = new Batch();
  const ground = buildGround(scene);
  const water = buildWater(scene);
  const smat = buildPeaks(b);
  holeyRock(b, snowy(lam({ map: tex(stoneArt(160)) })));
  const fall = buildFall(scene);
  const wood = lam({ map: tex(woodArt('#5c3b27')) }), dark = lam({ color: 0x3a2a22 }), planks = lam({ map: tex(woodArt('#7a5638')) });
  buildBridge(b, planks, dark);
  buildFord(b, smat);
  const roofM = snowy(lam({ map: tex(tileArt(), true), side: THREE.DoubleSide, emissive: 0x2c2a2a }), 1.2), band = lam({ map: tex(bandArt(), true) }), floor = lam({ map: tex(woodArt('#8a6446')) });
  (band.map as THREE.Texture).repeat.set(3, 1);
  for (const p of PAVS) buildPavilion(b, wood, smat, roofM, band, floor, p);
  buildHut(b, wood, smat);
  const built = b.build(scene, false);
  const clouds = buildClouds(scene);
  const mist = buildMist(scene);
  // later, while one is already looking: what these throw on the ground, and how they stand in the water
  grow((function* () {
    for (const [m, mesh] of built) { if (peakMats.includes(m)) continue; castSolid(mesh.geometry); yield; }
    const r = new Batch(), c = (hex: number) => new THREE.MeshBasicMaterial({ color: hex }), W = c(0x4a2f20), S = c(0x8f8a82), R = c(0x4b4d52), B = c(0x3a6a62), F = c(0x6a4a34), P = c(0x8c857b);
    for (const p of [PAVS[3], PAVS[OLD_PAVS + 2]]) { const k = blockers.length; buildPavilion(r, W, S, R, B, F, p); blockers.length = k; } yield;
    buildBridge(r, F, W); yield;
    for (const k of lakeRocks) r.put(k.g, P, k.at, new THREE.Euler(0, k.turn, 0)); yield;
    const gs: THREE.BufferGeometry[] = []; for (const [m, parts] of r.parts) for (const g of parts) { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = (m as THREE.MeshBasicMaterial).color; for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); gs.push(g); } yield;
    const m = new THREE.Mesh(mergeGeometries(gs), mirrorSolidMat()); m.frustumCulled = false; m.renderOrder = 3; scene.add(still(m));
  })());
  return { ground, water, fall, mist, clouds };
}
export type World = ReturnType<typeof buildWorld>;
