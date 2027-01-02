// The shape of the land, as plain functions so the ground, the trees, the walking and the animals all agree.
// An open highland floating over a sea of clouds: gentle hills and meadows, a stream that falls from a rocky knoll
// and winds south into a lake, footpaths between pavilions, and cliff edges that look out over the clouds.
// x runs east, z runs south.
import { clamp, smooth, lerp, angDiff, TAU } from './util';

export const WATER_Y = -.45;
export const WORLD = 256;          // half size of the ground (everyone's position is sent within +-260)
export const CLOUD_Y = -26;        // the sea of clouds below the edges
export const LAKE = { x: 12, z: 74, rx: 31, rz: 22 };
export const KNOLL = { x: 0, z: -112, r: 34, h: 15 };     // the rocky knoll the stream falls from
export const HILL = { x: 70, z: -26, r: 40, h: 12 };      // east hill
export const FLOWER = { x: -66, z: -36, r: 42, h: 6 };    // the flower hill (west)
export const GROVE = { x: -34, z: 2, r: 17 };
export const MEADOW = { x: 40, z: 30 };
export const FIELD = { x: 72, z: 64, r: 28 };              // the far meadow of seasonal flowers
export const HUT = { x: -40, z: 84, rot: .5 };
export const BRIDGE = { z: 10, half: 6.5, w: 1.1 };
export const FORD = { z: -48 };

// the outer lands, past where the old cliffs stood: silver grass to the south, tea terraces to the west, and to the
// north-east a still pond among pines, a field of stone towers and a high hill for the moon
export const SILVER = { x: 26, z: 196, r: 58, h: 8 };
export const TEA = { x: -206, z: 8, r: 50, h: 13 };
export const MOON = { x: 192, z: -196, r: 48, h: 17 };
export const MIRROR = { x: 186, z: -92, rx: 27, rz: 19 };
export const TOWERS = { x: 118, z: -182, r: 20 };

/** stream centre line, from the plunge pool down to the lake */
export const rx = (z: number) => 8 * Math.sin(z * .025) + 4 * Math.sin(z * .06 + 1.3);
export const rw = (z: number) => 3.8 + 1.2 * Math.sin(z * .05 + .7);
export const POOL = { x: rx(-86), z: -86, r: 8 };
const STREAM = [-92, 58];

// value noise
function hash0(x: number, y: number) { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); }
// the same few lattice points are asked for over and over: remember them
const LAT = new Float32Array(512 * 512).fill(-1);
function hash(x: number, y: number) {
  if (x < -256 || x > 255 || y < -256 || y > 255) return hash0(x, y);
  const k = (y + 256) * 512 + x + 256, v = LAT[k]; return v >= 0 ? v : (LAT[k] = hash0(x, y));
}
function vnoise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v) * 2 - 1;
}
export function fbm(x: number, y: number, oct = 4) { let s = 0, a = 1, f = 1, n = 0; for (let i = 0; i < oct; i++) { s += vnoise(x * f, y * f) * a; n += a; a *= .5; f *= 2.03; } return s / n; }

/** how far the highland reaches in each direction before the cliffs */
/** where the first highland ended; its cliffs still stand where the cliff pavilions and the old pine look out */
export const coreR = (a: number) => 158 + 12 * Math.sin(3 * a + 1) + 7 * Math.sin(7 * a + .4) + 4 * Math.sin(13 * a);
/** the bays of cloud that come in to those lookouts: west, east, north, and the old pine */
const BAYS = [[-.8, .62], [.86, .5], [-.55, -.84], [-.2, -1]].map(([x, z]) => Math.atan2(z, x));
const EDGE = Float32Array.from({ length: 2049 }, (_, i) => {
  const a = i / 2048 * TAU - Math.PI, far = 243 / Math.pow(Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5, .2) + 5 * Math.sin(5 * a + 2) + 3 * Math.sin(11 * a + .7) - 3;
  let k = 1; for (const b of BAYS) k *= smooth(.19, .46, Math.abs(angDiff(a, b))); return lerp(coreR(a), far, k);
});
export const edgeR = (a: number) => { const u = (a + Math.PI) / TAU, t = (u - Math.floor(u)) * 2048, i = Math.min(2047, Math.max(0, Math.floor(t))); return EDGE[i] + (EDGE[i + 1] - EDGE[i]) * (t - i); };
export const lakeE = (x: number, z: number) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) + fbm(x * .05, z * .05, 2) * .1;
export const mirrorE = (x: number, z: number) => { const d = Math.hypot((x - MIRROR.x) / MIRROR.rx, (z - MIRROR.z) / MIRROR.rz); return d > 2.2 ? d : d + fbm(x * .06 + 7, z * .06, 2) * .14; };
const bump = (x: number, z: number, b: { x: number; z: number; r: number; h: number }) => { const r = Math.hypot(x - b.x, z - b.z); return r < b.r ? b.h * .5 * (1 + Math.cos(Math.PI * r / b.r)) : 0; };

/** The ground height, without anything built on it. */
export function groundY(x: number, z: number) {
  const r = Math.hypot(x, z);
  // rolling meadows on a gentle dome, so the view runs out over the edges from almost anywhere
  let y = 2.6 * fbm(x * .016, z * .016) + .5 * fbm(x * .07, z * .07, 2) + 5 - Math.pow(Math.min(r, 170) / 160, 2) * 4.2;
  y += bump(x, z, KNOLL) + bump(x, z, HILL) + bump(x, z, FLOWER);
  // the outer lands roll higher again, hills behind hills
  if (r > 130) {
    const o = smooth(138, 196, r); y += o * (3.4 + 4.2 * fbm(x * .011 + 20, z * .011 - 9, 2)) + bump(x, z, SILVER) + bump(x, z, MOON);
    const tr = Math.hypot(x - TEA.x, z - TEA.z);
    if (tr < TEA.r) { const s = 1.5, h = bump(x, z, TEA), n = Math.floor(h / s), f = h / s - n; y += lerp(h, (n + smooth(.18, .82, f)) * s, .9); }   // stepped for the tea
  }
  // a rock step where the stream leaves the knoll
  y += smooth(-90, -98, z) * 9 * (1 - smooth(18, 34, Math.abs(x - rx(z)))) * (1 - smooth(-166, -200, z));
  // dry land never dips below the water line on its own
  if (y < .3) y = .3 - .4 * (1 - Math.exp((y - .3) / .4));
  // stream channel, plunge pool, lake
  const d = Math.abs(x - rx(z));
  if (z > STREAM[0] - 4 && z < STREAM[1] + 10) { const w = rw(z), k = 1 - smooth(w * .55, w * 3.4, d); y = lerp(y, -1.4, k * smooth(STREAM[0] - 4, STREAM[0], z) * (1 - smooth(STREAM[1], STREAM[1] + 10, z))); }
  const pr = Math.hypot(x - POOL.x, z - POOL.z); y = lerp(y, -1.8, 1 - smooth(POOL.r * .6, POOL.r * 1.25, pr));
  if (Math.abs(x - LAKE.x) < LAKE.rx * 1.3 && Math.abs(z - LAKE.z) < LAKE.rz * 1.3) y = lerp(y, -2.4, 1 - smooth(.62, 1.12, lakeE(x, z)));
  if (Math.abs(x - MIRROR.x) < MIRROR.rx * 2 && Math.abs(z - MIRROR.z) < MIRROR.rz * 2) { const e = mirrorE(x, z); y = lerp(y, Math.min(y, .5), 1 - smooth(1.15, 1.95, e)); y = lerp(y, -2, 1 - smooth(.66, 1.14, e)); }
  // the cliffs: a lip of rock, then a long fall into the clouds
  if (r < 124) return y;
  const a = Math.atan2(z, x), out = r - edgeR(a);
  if (out > -6) y += -smooth(-6, 0, out) * 1.2 - smooth(0, 14, out) * 70 - Math.max(0, out - 14) * 1.5 + fbm(a * 9, out * .1, 2) * smooth(0, 10, out) * 8;
  return y;
}

/** the sitting pavilions (정자): where they stand and how high their floors are */
export type Pav = { x: number; z: number; r: number; y: number; name: string; rot: number };
export const PAVS: Pav[] = [];
function pav(name: string, x: number, z: number, rot = 0) { PAVS.push({ name, x, z, r: 3, y: 0, rot }); }
const atEdge = (dx: number, dz: number, inset: number) => { const a = Math.atan2(dz, dx), r = coreR(a) - inset; return [Math.cos(a) * r, Math.sin(a) * r]; };
pav('언덕 정자', HILL.x, HILL.z);
pav('꽃동산 정자', FLOWER.x + 4, FLOWER.z - 2);
pav('폭포 정자', rx(-74) + 15, -74);
pav('호숫가 정자', LAKE.x - 25, LAKE.z - 15);
const [ewx, ewz] = atEdge(-.8, .62, 9); pav('서쪽 벼랑 정자', ewx, ewz);
const [eex, eez] = atEdge(.86, .5, 9); pav('동쪽 벼랑 정자', eex, eez);
const [enx, enz] = atEdge(-.55, -.84, 10); pav('북쪽 벼랑 정자', enx, enz);
/** how many pavilions there were at first: places are known to the server by number, so newer ones come last */
export const OLD_PAVS = PAVS.length;
pav('억새 정자', SILVER.x, SILVER.z, 1);
pav('차밭 정자', TEA.x, TEA.z, 2);
pav('거울못 정자', MIRROR.x - 31, MIRROR.z + 13, 0);
pav('달맞이 정자', MOON.x, MOON.z, 3);
for (const p of PAVS) p.y = groundY(p.x, p.z) + .75;

/** footpaths (drawn on the ground; food turns up along them) */
export const PATHS: [number, number][][] = [
  [[10, 50], [16, 32], [rx(10) + 7.5, 10], [22, -10], [28, -32], [22, -58], [rx(-74) + 12, -72]],
  [[rx(10) - 7.5, 10], [-14, 2], [-30, -14], [-50, -28], [FLOWER.x + 4, FLOWER.z - 2]],
  [[22, -10], [46, -18], [HILL.x, HILL.z]],
  [[10, 50], [-6, 52], [LAKE.x - 25, LAKE.z - 15], [-30, 66], [HUT.x, HUT.z - 6]],
  [[HUT.x, HUT.z - 6], [-70, 92], [ewx + 4, ewz - 3]],
  [[16, 32], [MEADOW.x, MEADOW.z + 4], [FIELD.x - 6, FIELD.z - 8], [eex - 5, eez - 2]],
  [[-30, -14], [rx(FORD.z) - 8, FORD.z], [rx(FORD.z) + 8, FORD.z], [22, -58]],
  [[FLOWER.x + 4, FLOWER.z - 2], [-80, -70], [enx + 4, enz + 6]],
  // out to the silver grass, past the hut or through the far meadow
  [[HUT.x + 9, HUT.z + 3], [-22, 112], [-10, 138], [10, 164], [SILVER.x, SILVER.z]],
  [[FIELD.x - 6, FIELD.z - 8], [88, 96], [78, 134], [54, 168], [SILVER.x, SILVER.z]],
  // over the flower hill to the tea terraces
  [[FLOWER.x + 4, FLOWER.z - 2], [-98, -24], [-136, -12], [-166, 2], [TEA.x, TEA.z]],
  // from the east hill to the pond, and on up to the moon; the other way round, by the stone towers
  [[HILL.x, HILL.z], [104, -42], [132, -62], [MIRROR.x - 31, MIRROR.z + 13], [150, -112], [160, -146], [MOON.x, MOON.z]],
  [[22, -58], [58, -76], [86, -120], [TOWERS.x - 4, TOWERS.z + 8], [150, -178], [MOON.x, MOON.z]],
];
// the same paths, as a flat list of pieces to measure from
const SEGS = Float64Array.from(PATHS.flatMap(p => p.slice(1).flatMap((b, i) => { const a = p[i], vx = b[0] - a[0], vz = b[1] - a[1]; return [a[0], a[1], vx, vz, 1 / (vx * vx + vz * vz)]; })));
/** how many paths there were at first */
export const OLD_PATHS = 8; const OLD_SEGS = PATHS.slice(0, OLD_PATHS).reduce((s, p) => s + p.length - 1, 0) * 5;
/** first: only the paths of the first highland */
export function pathD(x: number, z: number, first = false) {
  let d = 1e12;
  for (let i = 0, n = first ? OLD_SEGS : SEGS.length; i < n; i += 5) {
    const px = x - SEGS[i], pz = z - SEGS[i + 1], vx = SEGS[i + 2], vz = SEGS[i + 3]; let k = (px * vx + pz * vz) * SEGS[i + 4]; k = k < 0 ? 0 : k > 1 ? 1 : k;
    const ex = px - vx * k, ez = pz - vz * k, q = ex * ex + ez * ez; if (q < d) d = q;
  }
  return d > 400 ? Math.sqrt(d) : Math.sqrt(d) + fbm(x * .2, z * .2, 2) * .5;
}

/** anything walkable built over the ground: the footbridge, the ford stones, pavilion floors */
export function floorY(x: number, z: number) {
  let y = groundY(x, z);
  const bx = rx(BRIDGE.z);
  if (Math.abs(z - BRIDGE.z) < BRIDGE.w && Math.abs(x - bx) < BRIDGE.half) y = Math.max(y, bridgeY(x - bx));
  const fx = rx(FORD.z); if (Math.abs(z - FORD.z) < .75 && Math.abs(x - fx) < rw(FORD.z) * 1.4) y = Math.max(y, WATER_Y + .22);
  for (const p of PAVS) if (Math.hypot(x - p.x, z - p.z) < p.r) y = Math.max(y, p.y);
  return y;
}
export const bridgeY = (u: number) => .55 + 1.25 * Math.cos(clamp(u / BRIDGE.half, -1, 1) * Math.PI / 2) - .35 * Math.pow(Math.abs(u / BRIDGE.half), 4);

export const isLake = (x: number, z: number) => lakeE(x, z) < 1.02;
/** is this one of the places that hold water (stream, pool, lake)? used to keep the water sheet to them */
export function wet(x: number, z: number) {
  if (Math.abs(x - LAKE.x) < LAKE.rx * 1.4 && Math.abs(z - LAKE.z) < LAKE.rz * 1.4 && lakeE(x, z) < 1.2) return true;
  if (Math.abs(x - MIRROR.x) < MIRROR.rx * 1.4 && Math.abs(z - MIRROR.z) < MIRROR.rz * 1.4 && mirrorE(x, z) < 1.2) return true;
  if (Math.hypot(x - POOL.x, z - POOL.z) < POOL.r * 1.4) return true;
  return z > STREAM[0] - 6 && z < STREAM[1] + 14 && Math.abs(x - rx(z)) < rw(z) * 3.6;
}

/** can a walker stand here? */
export function walkable(x: number, z: number) {
  const r = Math.hypot(x, z); if (r > 124 && r > edgeR(Math.atan2(z, x)) - 2.5) return false;
  const bx = rx(BRIDGE.z);
  if (Math.abs(z - BRIDGE.z) < BRIDGE.w && Math.abs(x - bx) < BRIDGE.half) return true;
  const fx = rx(FORD.z); if (Math.abs(z - FORD.z) < .75 && Math.abs(x - fx) < rw(FORD.z) * 1.4) return true;
  const g = groundY(x, z);
  if (g < WATER_Y + .08) return false;
  const e = .8, sx = (groundY(x + e, z) - groundY(x - e, z)) / (2 * e), sz = (groundY(x, z + e) - groundY(x, z - e)) / (2 * e);
  return Math.hypot(sx, sz) < 1.05;
}
/** can the boat float here? */
export const floatable = (x: number, z: number) => groundY(x, z) < WATER_Y - .45 && lakeE(x, z) < 1.3;

/** a few fixed things */
export const SPOT = {
  rock: { x: rx(-22) + 9, z: -22 },             // 괴석
  pine: { x: atEdge(-.2, -1, 7)[0], z: atEdge(-.2, -1, 7)[1] },   // 천년송 leaning out over the clouds
  turtle: { x: LAKE.x + 14, z: LAKE.z + 3 },
  boat: { x: LAKE.x - 2, z: LAKE.z - 22 },
  cranes: { x: rx(36) + 2.5, z: 36 },
};
