// Small shared helpers: seeded randomness, easing and a canvas factory for painted textures.
export const TAU = Math.PI * 2;
let seed = 1;
export function srand(s: number) { seed = (Math.floor(s) % 2147483647 + 2147483647) % 2147483647 || 1; }
/** seeded random in [0, 1) */
export function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
export const rr = (a: number, b: number) => a + (b - a) * rnd();
export const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a: number, b: number, rate: number, dt: number) => lerp(a, b, 1 - Math.exp(-rate * dt));
export function angDiff(a: number, b: number) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
/** how finely the landscape is painted (1 = full size). Battery-saving mode paints at half size: a quarter of the memory,
 *  and with the ink pass on top it is hard to tell apart. Set once, before the world is built. */
let TEX = 1;
export const setTextureScale = (k: number) => { TEX = k; };
/** a canvas to paint on in w x h units; it is really (w x h) * scale pixels, with the drawing scaled to match */
export function canvas(w: number, h: number, scale = TEX) {
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * scale)); c.height = Math.max(1, Math.round(h * scale));
  const g = c.getContext('2d')!; if (scale !== 1) g.scale(c.width / w, c.height / h); return [c, g] as const;
}
export const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
