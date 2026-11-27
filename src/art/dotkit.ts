// Pixel-editing helpers used while authoring dot parts — the same operations a pixel artist
// does by hand in Aseprite: recolour, insert a column/row to widen or lengthen a drawing,
// shear a torso to lean it, erase a held weapon, and draw straight weapons in 8 directions.
import type { DotPart } from './dot';

export function remap(p: DotPart, map: Record<string, string>, rowRule?: (row: string, i: number) => Record<string, string> | null): DotPart {
  return { ...p, pts: { ...(p.pts || {}) }, rows: p.rows.map((r, i) => { const m = { ...map, ...(rowRule?.(r, i) || {}) }; return [...r].map(c => m[c] ?? c).join(''); }) };
}
/** Duplicate column `at` n times (widens a drawing, keeps pixel crispness). */
export function widen(p: DotPart, at: number, n: number): DotPart {
  const w = Math.max(...p.rows.map(r => r.length));
  const rows = p.rows.map(r => { r = r.padEnd(w, '.'); return r.slice(0, at) + r[at].repeat(n) + r.slice(at); });
  const sh = (q: [number, number]): [number, number] => [q[0] >= at ? q[0] + n : q[0], q[1]];
  const pts: Record<string, [number, number]> = {}; for (const k in p.pts || {}) pts[k] = sh(p.pts![k]);
  return { rows, o: sh(p.o), pts };
}
/** Duplicate row `at` n times (lengthens a drawing). */
export function tallen(p: DotPart, at: number, n: number): DotPart {
  const rows = [...p.rows.slice(0, at), ...Array(n).fill(p.rows[at]), ...p.rows.slice(at)];
  const sh = (q: [number, number]): [number, number] => [q[0], q[1] >= at ? q[1] + n : q[1]];
  const pts: Record<string, [number, number]> = {}; for (const k in p.pts || {}) pts[k] = sh(p.pts![k]);
  return { rows, o: sh(p.o), pts };
}
/** Lean a torso: rows are shifted sideways, more toward the top. Origin (bottom) stays put. */
export function shear(p: DotPart, k: number): DotPart {
  const H = p.rows.length, pad = Math.ceil(Math.abs(k) * H) + 1;
  const off = (r: number) => Math.round((H - 1 - r) * k);
  const rows = p.rows.map((r, i) => '.'.repeat(pad + off(i)) + r + '.'.repeat(pad - off(i)));
  const sh = (q: [number, number]): [number, number] => [q[0] + pad + off(q[1]), q[1]];
  const pts: Record<string, [number, number]> = {}; for (const k2 in p.pts || {}) pts[k2] = sh(p.pts![k2]);
  return { rows, o: [p.o[0] + pad + off(p.o[1]), p.o[1]], pts };
}
/** Remove weapon pixels and the outline that only belonged to them; remember where the grip was. */
export function stripWeapon(p: DotPart, weapon = 'WwG'): DotPart {
  let g: [number, number] | null = null;
  const grid = p.rows.map((r, y) => [...r].map((c, x) => { if (c === 'G') g = [x, y]; return weapon.includes(c) ? '.' : c; }));
  const H = grid.length;
  for (let pass = 0; pass < 2; pass++) for (let y = 0; y < H; y++) for (let x = 0; x < grid[y].length; x++) {
    if (grid[y][x] !== 'o') continue;
    const nb = [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => { const c = grid[y + dy]?.[x + dx]; return c && c !== '.' && c !== 'o'; });
    if (!nb) grid[y][x] = '.';
  }
  return { rows: grid.map(r => r.join('')), o: p.o, pts: { ...(p.pts || {}), hand: g || p.o } };
}
const DIRS: Record<string, [number, number]> = { E: [1, 0], NE: [1, -1], N: [0, -1], NW: [-1, -1], W: [-1, 0], SW: [-1, 1], S: [0, 1], SE: [1, 1] };
/**
 * A straight weapon in one of 8 directions, from a profile: each entry is [core colour, side colour | '']
 * along the length starting at the grip. Side pixels sit on the clockwise side (the edge of a blade).
 */
export function weapon8(profile: [string, string][], back: [string, string][] = []): Record<string, DotPart> {
  const out: Record<string, DotPart> = {};
  for (const d in DIRS) {
    const [dx, dy] = DIRS[d], px = -dy, py = dx, cells = new Map<string, string>();
    const put = (x: number, y: number, c: string) => { if (c) cells.set(x + ',' + y, c); };
    profile.forEach(([c, side], i) => { put(dx * i, dy * i, c); if (side) { put(dx * i + px, dy * i + py, side); if (dx && dy) put(dx * i + px, dy * i, side); } });
    back.forEach(([c], i) => put(-dx * (i + 1), -dy * (i + 1), c));
    // outline
    const solid = [...cells.keys()].map(k => k.split(',').map(Number));
    for (const [x, y] of solid) for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!cells.has((x + ax) + ',' + (y + ay))) cells.set((x + ax) + ',' + (y + ay), cells.get((x + ax) + ',' + (y + ay)) || 'o');
    const xs = [...cells.keys()].map(k => +k.split(',')[0]), ys = [...cells.keys()].map(k => +k.split(',')[1]);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), W = Math.max(...xs) - x0 + 1, H = Math.max(...ys) - y0 + 1;
    const rows = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => cells.get((x + x0) + ',' + (y + y0)) || '.').join(''));
    out[d] = { rows, o: [-x0, -y0] };
  }
  return out;
}
