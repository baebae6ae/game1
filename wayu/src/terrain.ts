// The shape of the valley, as plain functions so the ground mesh, the trees, the walking and the animals all agree.
// x runs east, z runs south. A river winds down the valley from a waterfall in the north into a lake in the south;
// a hill with a pavilion rises on the east bank, a bamboo grove stands on the west bank.
import { clamp, smooth, lerp } from './util';

export const WATER_Y = -.45;
export const LAKE = { x: 4, z: 102, rx: 36, rz: 27 };
export const POOL = { x: 0, z: -110, r: 10 };
export const HILL = { x: 50, z: -14, r: 44, h: 21 };
export const GROVE = { x: -34, z: 6, r: 19 };
export const MEADOW = { x: 32, z: 36 };
export const HUT = { x: -36, z: 70, rot: .5 };
export const BRIDGE = { z: 18, half: 6.5, w: 1.1 };
export const FORD = { z: -46 };
export const WORLD = 175;

/** river centre line */
export const rx = (z: number) => 10 * Math.sin(z * .022) + 5 * Math.sin(z * .057 + 1.3);
export const rw = (z: number) => 4.2 + 1.4 * Math.sin(z * .05 + .7);
POOL.x = rx(POOL.z);

// value noise
function hash(x: number, y: number) { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v) * 2 - 1;
}
export function fbm(x: number, y: number, oct = 4) { let s = 0, a = 1, f = 1, n = 0; for (let i = 0; i < oct; i++) { s += vnoise(x * f, y * f) * a; n += a; a *= .5; f *= 2.03; } return s / n; }

/** distance (in lake radii) from the lake centre: < 1 is inside */
export const lakeE = (x: number, z: number) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) + fbm(x * .05, z * .05, 2) * .12;

/** The ground height, without anything built on it. */
export function groundY(x: number, z: number) {
  const d = Math.abs(x - rx(z));
  const n = fbm(x * .035, z * .035);
  let y = n * (.5 + clamp((d - 14) / 40, 0, 1) * 3.2) + fbm(x * .2, z * .2, 2) * .12;
  // valley walls, getting too steep to climb past ~65 m from the river
  y += Math.pow(Math.max(0, d - 32), 1.5) * .085 + Math.pow(Math.max(0, d - 58), 2) * .03;
  // the waterfall cliff in the north and the slopes behind the lake
  y += smooth(-116, -128, z) * 26 + Math.pow(Math.max(0, z - 128), 1.6) * .12 + Math.pow(Math.max(0, -z - 130), 1.4) * .2;
  // the east hill
  const hr = Math.hypot(x - HILL.x, z - HILL.z); if (hr < HILL.r) y += HILL.h * .5 * (1 + Math.cos(Math.PI * hr / HILL.r));
  // dry land never dips below the water line on its own: only the river, the pool and the lake hold water
  if (y < -.1) y = -.1 + (y + .1) * .15;
  // river channel (down to the lake)
  if (z < 80) { const w = rw(z), k = 1 - smooth(w * .55, w * 1.5, d); y = lerp(y, -1.5, k * smooth(-128, -120, z) * (1 - smooth(70, 82, z))); }
  // plunge pool
  const pr = Math.hypot(x - POOL.x, z - POOL.z); y = lerp(y, -1.8, 1 - smooth(POOL.r * .6, POOL.r * 1.25, pr));
  // lake
  const e = lakeE(x, z); y = lerp(y, -2.4, 1 - smooth(.62, 1.12, e));
  return y;
}

/** anything walkable built over the ground: the footbridge, the ford stones, the hut's porch, the pavilion floor */
export function floorY(x: number, z: number) {
  let y = groundY(x, z);
  const bx = rx(BRIDGE.z);
  if (Math.abs(z - BRIDGE.z) < BRIDGE.w && Math.abs(x - bx) < BRIDGE.half) y = Math.max(y, bridgeY(x - bx));
  const fx = rx(FORD.z); if (Math.abs(z - FORD.z) < .75 && Math.abs(x - fx) < rw(FORD.z) * 1.3) y = Math.max(y, WATER_Y + .22);
  if (Math.hypot(x - PAV.x, z - PAV.z) < PAV.r) y = Math.max(y, PAV.y);
  return y;
}
export const bridgeY = (u: number) => .55 + 1.25 * Math.cos(clamp(u / BRIDGE.half, -1, 1) * Math.PI / 2) - .35 * Math.pow(Math.abs(u / BRIDGE.half), 4);

/** water depth at a point (0 on dry land) */
export const depth = (x: number, z: number) => Math.max(0, WATER_Y - groundY(x, z));
export const isLake = (x: number, z: number) => lakeE(x, z) < 1.02;

/** can a walker stand here? */
export function walkable(x: number, z: number) {
  if (Math.abs(x) > WORLD - 10 || Math.abs(z) > WORLD - 10) return false;
  const bx = rx(BRIDGE.z);
  if (Math.abs(z - BRIDGE.z) < BRIDGE.w && Math.abs(x - bx) < BRIDGE.half) return true;
  const fx = rx(FORD.z); if (Math.abs(z - FORD.z) < .75 && Math.abs(x - fx) < rw(FORD.z) * 1.3) return true;
  const g = groundY(x, z);
  if (g < WATER_Y + .08) return false;
  const e = .8, sx = (groundY(x + e, z) - groundY(x - e, z)) / (2 * e), sz = (groundY(x, z + e) - groundY(x, z - e)) / (2 * e);
  return Math.hypot(sx, sz) < 1.05;
}
/** can the boat float here? */
export const floatable = (x: number, z: number) => groundY(x, z) < WATER_Y - .45 && Math.abs(x) < WORLD - 10 && Math.abs(z) < WORLD - 10;

/** the pavilion on top of the east hill */
export const PAV = { x: HILL.x, z: HILL.z, r: 3, y: 0 };
PAV.y = groundY(PAV.x, PAV.z) + .75;
/** where the ten longevity symbols (십장생) are found */
export const SPOT = {
  rock: { x: rx(-22) + 10, z: -22 },          // 괴석
  pine: { x: rx(-80) - 13, z: -80 },          // 천년송
  herb: { x: GROVE.x - 5, z: GROVE.z + 9 },   // 불로초
  turtle: { x: LAKE.x + 15, z: LAKE.z + 2 },  // 거북 바위
  boat: { x: LAKE.x - 4, z: LAKE.z - 26 },    // 나룻배
  cranes: { x: rx(46) + 3, z: 46 },
};
