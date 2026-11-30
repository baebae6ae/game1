// The shape of the land, as plain functions so the ground, the trees, the walking and the animals all agree.
// An open highland floating over a sea of clouds: gentle hills and meadows, a stream that falls from a rocky knoll
// and winds south into a lake, footpaths between pavilions, and cliff edges that look out over the clouds.
// x runs east, z runs south.
import { clamp, smooth, lerp } from './util';

export const WATER_Y = -.45;
export const WORLD = 210;          // half size of the ground mesh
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

/** stream centre line, from the plunge pool down to the lake */
export const rx = (z: number) => 8 * Math.sin(z * .025) + 4 * Math.sin(z * .06 + 1.3);
export const rw = (z: number) => 3.8 + 1.2 * Math.sin(z * .05 + .7);
export const POOL = { x: rx(-86), z: -86, r: 8 };
const STREAM = [-92, 58];

// value noise
function hash(x: number, y: number) { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v) * 2 - 1;
}
export function fbm(x: number, y: number, oct = 4) { let s = 0, a = 1, f = 1, n = 0; for (let i = 0; i < oct; i++) { s += vnoise(x * f, y * f) * a; n += a; a *= .5; f *= 2.03; } return s / n; }

/** how far the highland reaches in each direction before the cliffs */
export const edgeR = (a: number) => 158 + 12 * Math.sin(3 * a + 1) + 7 * Math.sin(7 * a + .4) + 4 * Math.sin(13 * a);
export const lakeE = (x: number, z: number) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) + fbm(x * .05, z * .05, 2) * .1;
const bump = (x: number, z: number, b: { x: number; z: number; r: number; h: number }) => { const r = Math.hypot(x - b.x, z - b.z); return r < b.r ? b.h * .5 * (1 + Math.cos(Math.PI * r / b.r)) : 0; };

/** The ground height, without anything built on it. */
export function groundY(x: number, z: number) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x), R = edgeR(a);
  // rolling meadows on a gentle dome, so the view runs out over the edges from almost anywhere
  let y = 2.6 * fbm(x * .016, z * .016) + .5 * fbm(x * .07, z * .07, 2) + 5 - Math.pow(Math.min(r, 170) / 160, 2) * 4.2;
  y += bump(x, z, KNOLL) + bump(x, z, HILL) + bump(x, z, FLOWER);
  // a rock step where the stream leaves the knoll
  y += smooth(-90, -98, z) * 9 * (1 - smooth(18, 34, Math.abs(x - rx(z))));
  // dry land never dips below the water line on its own
  if (y < .3) y = .3 - .4 * (1 - Math.exp((y - .3) / .4));
  // stream channel, plunge pool, lake
  const d = Math.abs(x - rx(z));
  if (z > STREAM[0] - 4 && z < STREAM[1] + 10) { const w = rw(z), k = 1 - smooth(w * .55, w * 3.4, d); y = lerp(y, -1.4, k * smooth(STREAM[0] - 4, STREAM[0], z) * (1 - smooth(STREAM[1], STREAM[1] + 10, z))); }
  const pr = Math.hypot(x - POOL.x, z - POOL.z); y = lerp(y, -1.8, 1 - smooth(POOL.r * .6, POOL.r * 1.25, pr));
  y = lerp(y, -2.4, 1 - smooth(.62, 1.12, lakeE(x, z)));
  // the cliffs: a lip of rock, then a long fall into the clouds
  const out = r - R;
  if (out > -6) y += -smooth(-6, 0, out) * 1.2 - smooth(0, 14, out) * 70 - Math.max(0, out - 14) * 1.5 + fbm(a * 9, out * .1, 2) * smooth(0, 10, out) * 8;
  return y;
}

/** the sitting pavilions (정자): where they stand and how high their floors are */
export type Pav = { x: number; z: number; r: number; y: number; name: string; rot: number };
export const PAVS: Pav[] = [];
function pav(name: string, x: number, z: number, rot = 0) { PAVS.push({ name, x, z, r: 3, y: 0, rot }); }
const atEdge = (dx: number, dz: number, inset: number) => { const a = Math.atan2(dz, dx), r = edgeR(a) - inset; return [Math.cos(a) * r, Math.sin(a) * r]; };
pav('언덕 정자', HILL.x, HILL.z);
pav('꽃동산 정자', FLOWER.x + 4, FLOWER.z - 2);
pav('폭포 정자', rx(-74) + 15, -74);
pav('호숫가 정자', LAKE.x - 25, LAKE.z - 15);
const [ewx, ewz] = atEdge(-.8, .62, 9); pav('서쪽 벼랑 정자', ewx, ewz);
const [eex, eez] = atEdge(.86, .5, 9); pav('동쪽 벼랑 정자', eex, eez);
const [enx, enz] = atEdge(-.55, -.84, 10); pav('북쪽 벼랑 정자', enx, enz);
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
];
function segD(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const vx = bx - ax, vz = bz - az, t = clamp(((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz), 0, 1);
  return Math.hypot(px - ax - vx * t, pz - az - vz * t);
}
export function pathD(x: number, z: number) {
  let d = 1e9; for (const p of PATHS) for (let i = 1; i < p.length; i++) d = Math.min(d, segD(x, z, p[i - 1][0], p[i - 1][1], p[i][0], p[i][1]));
  return d + fbm(x * .2, z * .2, 2) * .5;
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
  if (lakeE(x, z) < 1.2) return true;
  if (Math.hypot(x - POOL.x, z - POOL.z) < POOL.r * 1.4) return true;
  return z > STREAM[0] - 6 && z < STREAM[1] + 14 && Math.abs(x - rx(z)) < rw(z) * 3.6;
}

/** can a walker stand here? */
export function walkable(x: number, z: number) {
  const r = Math.hypot(x, z); if (r > edgeR(Math.atan2(z, x)) - 2.5) return false;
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
