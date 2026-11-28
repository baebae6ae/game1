// Hand-pixeled paper-doll sprites — the way classic Korean 2D games (MapleStory, Elancia era) built characters.
// Every part (head, hat, torso, legs, arms with weapon) is drawn pixel by pixel as a palette grid.
// A frame picks one drawing per slot; parts snap together at named attach points. No rotation or
// scaling is ever applied, so every pixel on screen is one that was placed by hand.

import { CW, CH, GROUND, CX } from './painter';
import type { Pt2 } from './rig';

export type DotPart = { rows: string[]; o: [number, number]; pts?: Record<string, [number, number]> };
export type DotFrame = { legs: string; torso: string; head: string; armF: string; armB: string; hat?: string; wpn?: string; wpnB?: string; dy?: number; hx?: number; hy?: number };
export type DotChain = { anchor: string; n: number; seg: number; w: [number, number]; col: string; col2?: string; style: 'ribbon' | 'beads'; layer: 'back' | 'front'; grav: number; rest: number };
export type DotDef = {
  id: string; pal: Record<string, string>; parts: Record<string, DotPart>; frames: Record<string, DotFrame>;
  chains: DotChain[]; outline: string;
};

const hex = (h: string) => { const n = parseInt(h.slice(1), 16); return ((255 << 24) | ((n & 255) << 16) | (((n >> 8) & 255) << 8) | ((n >> 16) & 255)) >>> 0; };
function mixP(a: number, b: number, k: number) {
  const f = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k);
  return ((255 << 24) | (f(16) << 16) | (f(8) << 8) | f(0)) >>> 0;
}

export type DotRenderOpts = { chains?: Pt2[][]; flash?: boolean; tint?: [number, number, number, number]; shift?: [number, number] };
export type DotSolved = { A: Record<string, Pt2> };

export class DotSprite {
  cv = document.createElement('canvas');
  private ctx: CanvasRenderingContext2D;
  private img: ImageData; private buf: Uint32Array;
  private pal: Record<string, number> = {};
  last: DotSolved | null = null;
  constructor(public def: DotDef) {
    this.cv.width = CW; this.cv.height = CH;
    this.ctx = this.cv.getContext('2d')!;
    this.img = this.ctx.createImageData(CW, CH); this.buf = new Uint32Array(this.img.data.buffer);
    for (const k in def.pal) this.pal[k] = hex(def.pal[k]);
  }
  get canvas() { return this.cv; }

  private blit(part: DotPart, x: number, y: number) {
    const b = this.buf, ox = x - part.o[0], oy = y - part.o[1];
    part.rows.forEach((row, r) => {
      const py = oy + r; if (py < 0 || py >= CH) return;
      for (let c = 0; c < row.length; c++) {
        const ch = row[c]; if (ch === '.' || ch === ' ') continue;
        const px = ox + c; if (px < 0 || px >= CW) continue;
        const v = this.pal[ch]; if (v !== undefined) b[py * CW + px] = v;
      }
    });
  }
  private pt(part: DotPart, at: [number, number], name: string): [number, number] {
    const p = part.pts?.[name] || part.o; return [at[0] + p[0] - part.o[0], at[1] + p[1] - part.o[1]];
  }
  private dotLine(a: Pt2, z: Pt2, r: number, c: number) {
    const n = Math.ceil(Math.hypot(z.x - a.x, z.y - a.y) * 1.5) + 1;
    for (let i = 0; i <= n; i++) {
      const k = i / n, cx = Math.round(a.x + (z.x - a.x) * k), cy = Math.round(a.y + (z.y - a.y) * k), R = Math.ceil(r);
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) if (dx * dx + dy * dy <= r * r + .3) { const X = cx + dx, Y = cy + dy; if (X >= 0 && Y >= 0 && X < CW && Y < CH) this.buf[Y * CW + X] = c; }
    }
  }
  private chain(pts: Pt2[] | undefined, s: DotChain) {
    if (!pts || pts.length < 2) return;
    const c1 = this.pal[s.col], c2 = this.pal[s.col2 || s.col], ol = this.pal.o;
    if (s.style === 'beads') { pts.slice(1).forEach((q, i) => { this.dotLine(q, q, 1.2, ol); }); pts.slice(1).forEach((q, i) => this.dotLine(q, q, .5, i % 2 ? c2 : c1)); return; }
    for (let i = 0; i < pts.length - 1; i++) { const t = i / (pts.length - 1), w = s.w[0] + (s.w[1] - s.w[0]) * t; this.dotLine(pts[i], pts[i + 1], w / 2 + 1, ol); }
    for (let i = 0; i < pts.length - 1; i++) { const t = i / (pts.length - 1), w = s.w[0] + (s.w[1] - s.w[0]) * t; this.dotLine(pts[i], pts[i + 1], w / 2, t > .7 ? c2 : c1); }
  }

  render(frameName: string, o: DotRenderOpts = {}): DotSolved {
    const d = this.def, f = d.frames[frameName] || d.frames.idle0, P = d.parts;
    this.buf.fill(0);
    const legs = P[f.legs], torso = P[f.torso], head = P[f.head], armF = P[f.armF], armB = P[f.armB], hat = f.hat ? P[f.hat] : (P.hat || null);
    const root: [number, number] = [CX + (f.hx || 0) + (o.shift?.[0] || 0), GROUND + (f.dy || 0) + (o.shift?.[1] || 0)];
    const hip = this.pt(legs, root, 'hip');
    const neck = this.pt(torso, hip, 'neck'), shF = this.pt(torso, hip, 'shF'), shB = this.pt(torso, hip, 'shB');
    const headAt: [number, number] = [neck[0], neck[1] + (f.hy || 0)];
    const A: Record<string, Pt2> = {};
    const note = (part: DotPart, at: [number, number]) => { for (const k in part.pts || {}) { const q = this.pt(part, at, k); A[k] = { x: q[0], y: q[1] }; } };
    note(legs, root); note(torso, hip); note(head, headAt);
    d.chains.forEach((s, i) => s.layer === 'back' && this.chain(o.chains?.[i], s));
    if (f.wpnB && P[f.wpnB]) { const h = this.pt(armB, shB, 'hand'); this.blit(P[f.wpnB], h[0], h[1]); }
    this.blit(armB, shB[0], shB[1]);
    this.blit(legs, root[0], root[1]);
    this.blit(torso, hip[0], hip[1]);
    this.blit(head, headAt[0], headAt[1]);
    if (hat) { const h = this.pt(head, headAt, 'hat'); this.blit(hat, h[0], h[1]); note(hat, h); }
    d.chains.forEach((s, i) => s.layer === 'front' && this.chain(o.chains?.[i], s));
    if (f.wpn && P[f.wpn]) { const h = this.pt(armF, shF, 'hand'); this.blit(P[f.wpn], h[0], h[1]); }
    this.blit(armF, shF[0], shF[1]);
    // colour the hand-drawn outline by what it touches (selective outline), add the moonlight rim
    const b = this.buf, s = b.slice(), ol = this.pal.o;
    for (let y = 1; y < CH - 1; y++) for (let x = 1; x < CW - 1; x++) {
      const i = y * CW + x, v = s[i]; if (!v) continue;
      if (v !== ol && !s[i - 1] && s[i - CW] && s[i - CW] !== ol) b[i] = mixP(v, 0xffffd8b8, .3);
    }
    if (o.flash) { for (let i = 0; i < b.length; i++) if (b[i]) b[i] = 0xffffffff; }
    else if (o.tint) { const t = o.tint, tc = ((255 << 24) | (t[2] << 16) | (t[1] << 8) | t[0]) >>> 0; for (let i = 0; i < b.length; i++) if (b[i]) b[i] = mixP(b[i], tc, t[3]); }
    this.ctx.putImageData(this.img, 0, 0);
    this.last = { A };
    return this.last;
  }
}

/** Checks a drawing for ragged rows while authoring (dev aid). */
export function lintParts(def: DotDef) {
  const out: string[] = [];
  for (const k in def.parts) { const r = def.parts[k].rows, w = Math.max(...r.map(x => x.length)); r.forEach((x, i) => { for (const ch of x) if (ch !== '.' && ch !== ' ' && !(ch in def.pal)) out.push(`${def.id}.${k} row ${i}: unknown '${ch}'`); }); if (r.some(x => x.length !== w)) out.push(`${def.id}.${k}: ragged rows`); }
  return out;
}

/** Resting shape of the physics chains (hair, tails, bead strings) for still images. */
export function restChains(def: DotDef, A: Record<string, Pt2>, px: number, phase = 0): Pt2[][] {
  return def.chains.map(c => {
    const a = A[c.anchor]; if (!a) return [];
    const out = [{ x: a.x, y: a.y }], L = c.seg / px;
    for (let i = 1; i < c.n; i++) { const ang = c.rest + Math.sin(i * .8 + phase) * .12 + (c.grav > 0 ? -i * .1 : i * .05); const q = out[i - 1]; out.push({ x: q.x - Math.cos(ang) * L, y: q.y + Math.sin(ang) * L }); }
    return out;
  });
}
/** Render a frame with resting chains (two passes so the anchors are known). */
export function stillFrame(def: DotDef, frame: string, px: number, phase = 0) {
  const s = new DotSprite(def); const S = s.render(frame); s.render(frame, { chains: restChains(def, S.A, px, phase) }); return s.canvas;
}
