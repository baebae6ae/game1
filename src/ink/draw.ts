// Ink-wash drawing kit shared by every character and effect.
// Everything here works in "ink units" (iu): a hero is about 95 iu tall, y points down, the ground is y = 0.

export type V = [number, number];
export const TAU = Math.PI * 2;
export const BU = 0.0258;                 // metres per ink unit (game logic stays in metres)
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const easeOut = (k: number) => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
export const R = (a: number, b: number) => a + Math.random() * (b - a);
/** Direction of a limb angle: 0 = straight down, +PI/2 = toward the facing side, PI = up. */
export const dir = (a: number): V => [Math.sin(a), Math.cos(a)];

export const INK = '#1b1820', NEAR = '#08070b', FAR = '#34303c', PAPER = '#ebe3d1', SEAL = '#b3262b', VERM = '#cf3a2c';

let seed = 7;
export const srand = (s: number) => { seed = Math.max(1, Math.floor(s) % 2147483646); };
export const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

/** Verlet ribbon (sash, hair, tails, cloth panels) with a gentle pull toward a resting angle. */
export class Chain {
  p: V[] = []; o: V[] = [];
  constructor(public n: number, public seg: number, public rest: number, public stiff: number, public grav: number) { }
  reset(x: number, y: number) { this.p = []; this.o = []; for (let i = 0; i < this.n; i++) { this.p.push([x, y + i * this.seg]); this.o.push([x, y + i * this.seg]); } }
  step(ax: number, ay: number, wind: number, dt: number, lift = 0) {
    if (!this.p.length) this.reset(ax, ay);
    const P = this.p, O = this.o; P[0][0] = ax; P[0][1] = ay; O[0][0] = ax; O[0][1] = ay;
    for (let i = 1; i < this.n; i++) {
      const p = P[i], o = O[i], vx = (p[0] - o[0]) * .93, vy = (p[1] - o[1]) * .93;
      o[0] = p[0]; o[1] = p[1];
      p[0] += vx + wind * dt * dt * (i / this.n); p[1] += vy + (this.grav + lift) * dt * dt;
    }
    const [sx, sy] = dir(this.rest);
    for (let it = 0; it < 4; it++) for (let i = 1; i < this.n; i++) {
      const a = P[i - 1], b = P[i]; const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1e-4, k = (d - this.seg) / d;
      b[0] -= dx * k; b[1] -= dy * k;
      b[0] += (a[0] + sx * this.seg - b[0]) * this.stiff; b[1] += (a[1] + sy * this.seg - b[1]) * this.stiff;
    }
  }
  /** Shift every node (after a teleport, so cloth does not stretch across the screen). */
  move(dx: number, dy: number) { for (const q of this.p) { q[0] += dx; q[1] += dy; } for (const q of this.o) { q[0] += dx; q[1] += dy; } }
}

export function smoothPoly(g: CanvasRenderingContext2D, pts: V[]) {
  const n = pts.length; g.moveTo((pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2);
  for (let i = 1; i <= n; i++) { const a = pts[i % n], b = pts[(i + 1) % n]; g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
  g.closePath();
}
/** One continuous tapered limb through three joints — bends without visible seams. */
export function limbPath(g: CanvasRenderingContext2D, pts: [V, V, V], ws: number[]) {
  const mid = (a: V, b: V): V => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const P: V[] = [pts[0], mid(pts[0], pts[1]), pts[1], mid(pts[1], pts[2]), pts[2]], Lf: V[] = [], Rt: V[] = [];
  P.forEach((p, i) => { const a = P[Math.max(i - 1, 0)], b = P[Math.min(i + 1, 4)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d; const w = ws[i] / 2; Lf.push([p[0] - dy * w, p[1] + dx * w]); Rt.push([p[0] + dy * w, p[1] - dx * w]); });
  const ext = (a: V, b: V, k: number): V => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; return [b[0] + dx / d * k, b[1] + dy / d * k]; };
  smoothPoly(g, [ext(P[1], P[0], ws[0] * .45), ...Lf, ext(P[3], P[4], ws[4] * .5), ...Rt.reverse()]);
}
export const circle = (g: CanvasRenderingContext2D, p: V, r: number) => { g.moveTo(p[0] + r, p[1]); g.arc(p[0], p[1], r, 0, TAU); };
export function fillShape(g: CanvasRenderingContext2D, fn: () => void) { g.beginPath(); fn(); g.fill(); }
export function ribbon(g: CanvasRenderingContext2D, pts: V[], w1: number, w2: number) {
  if (pts.length < 2) return;
  const top: V[] = [], bot: V[] = [];
  pts.forEach((p, i) => { const q = pts[Math.min(i + 1, pts.length - 1)], r = pts[Math.max(i - 1, 0)]; const dx = q[0] - r[0], dy = q[1] - r[1], d = Math.hypot(dx, dy) || 1; const w = lerp(w1, w2, i / (pts.length - 1)) / 2; top.push([p[0] - dy / d * w, p[1] + dx / d * w]); bot.push([p[0] + dy / d * w, p[1] - dx / d * w]); });
  smoothPoly(g, top.concat(bot.reverse()));
}
/** 태사혜-style shoe with an upturned toe. */
export function shoe(g: CanvasRenderingContext2D, a: V, toe: V, s = 1) {
  const dx = toe[0] - a[0], dy = toe[1] - a[1], d = Math.hypot(dx, dy) || 1, fd: V = [dx / d, dy / d], dn: V = [-fd[1], fd[0]];
  const Q = (u: number, v: number): V => [a[0] + (fd[0] * u + dn[0] * v) * s, a[1] + (fd[1] * u + dn[1] * v) * s];
  smoothPoly(g, [Q(-1.6, -1.4), Q(-2.8, 1.4), Q(-1, 2.4), Q(6.5, 2.2), Q(9.4, -.4), Q(7.6, -.6), Q(4, -1.9)]);
}
