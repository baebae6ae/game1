// Vector-puppet → pixel-art renderer.
//
// Characters are rigged from shaped parts (Path2D silhouettes in bone-local space).
// Each part is filled with three tones (base / shade / light) using offset-clip toon
// shading, then the whole canvas is snapped to the character palette with no
// anti-aliasing, cleaned up, and given a selective outline + moonlight rim.
// This is the 2D cousin of the "render 3D models to pixel art" approach: animation
// stays smooth because the parts are vectors, but the output reads as pixel art.

export const CW = 128, CH = 128, GROUND = 119, CX = 64;

export type Mat = { base: string; shade: string; light: string; line: string; hl?: boolean };
export type MatSet = Record<string, Mat>;
export type Stamp = { rows: string[]; pal: Record<string, string>; ox?: number; oy?: number };

// light comes from the front-top of the sprite (sprite always faces +x)
const LIGHT: [number, number] = [1.35, -1.7];
const HIGH: [number, number] = [-0.9, 1.1];

function hexToRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r: number, g: number, b: number) {
  return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
export function shadeHex(h: string, k: number, toward: string = '#000000') {
  const a = hexToRgb(h), b = hexToRgb(toward);
  return rgbToHex(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
}
const pack = (r: number, g: number, b: number) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
const packHex = (h: string) => { const [r, g, b] = hexToRgb(h); return pack(r, g, b); };

// ---------------------------------------------------------------- shape helpers (local px)
export type Pt = [number, number];
/** Closed Catmull-Rom spline through the points → smooth organic silhouette. */
export function blob(pts: Pt[], tension = 0.5): Path2D {
  const p = new Path2D(), n = pts.length;
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const t = tension / 3;
    p.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t, p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t, p2[0], p2[1]);
  }
  p.closePath();
  return p;
}
/** Straight-edged polygon. */
export function poly(pts: Pt[]): Path2D {
  const p = new Path2D();
  pts.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])));
  p.closePath();
  return p;
}
/** Tapered limb along +y from 0 to L, rounded ends. */
export function capsule(L: number, w0: number, w1: number, bulge = 0.15): Path2D {
  const a = w0 / 2, b = w1 / 2, m = (a + b) / 2 * (1 + bulge);
  return blob([[0, -a * 0.8], [a, 0], [m, L * 0.45], [b, L], [0, L + b * 0.8], [-b, L], [-m * 0.95, L * 0.45], [-a, 0]], 0.55);
}
export function ellipse(cx: number, cy: number, rx: number, ry: number, rot = 0): Path2D {
  const p = new Path2D(); p.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); return p;
}
/** Smooth tapered ribbon through points (hair, tails, sashes). */
export function ribbonPath(pts: { x: number; y: number }[], w0: number, w1: number, bulge = 0): Path2D {
  const n = pts.length, L: Pt[] = [], R: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const t = i / (n - 1);
    const w = (w0 + (w1 - w0) * t + bulge * Math.sin(Math.PI * Math.min(1, t * 1.2))) / 2;
    L.push([pts[i].x - dy * w, pts[i].y + dx * w]); R.push([pts[i].x + dy * w, pts[i].y - dx * w]);
  }
  return blob([...L, ...R.reverse()], 0.4);
}

// ---------------------------------------------------------------- painter
export class Painter {
  cv: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  mats: MatSet;
  outline: number;
  scale = 1;
  private palette: number[] = [];
  private palRGB: [number, number, number][] = [];
  private snap = new Map<number, number>();
  private lineOf = new Map<number, number>();
  private marks: Record<string, { x: number; y: number }> = {};
  private stamps: { st: Stamp; x: number; y: number }[] = [];
  private buf32: Uint32Array;
  private img: ImageData;

  constructor(mats: MatSet, outline: string, extra: string[] = [], cv?: HTMLCanvasElement) {
    this.cv = cv || document.createElement('canvas');
    this.cv.width = CW; this.cv.height = CH;
    this.ctx = this.cv.getContext('2d', { willReadFrequently: true })!;
    this.mats = {};
    // back-side variants: darker, cooler
    for (const k in mats) {
      const m = mats[k];
      this.mats[k] = m;
      this.mats[k + '~'] = {
        base: shadeHex(m.base, 0.28, '#140c2a'), shade: shadeHex(m.shade, 0.3, '#0a0618'),
        light: shadeHex(m.light, 0.3, '#20183a'), line: shadeHex(m.line, 0.2, '#000000'), hl: m.hl,
      };
    }
    this.outline = packHex(outline);
    const add = (h: string, line?: string) => {
      const c = packHex(h);
      if (!this.palette.includes(c)) { this.palette.push(c); this.palRGB.push(hexToRgb(h)); }
      if (line) this.lineOf.set(c, packHex(line));
    };
    for (const k in this.mats) { const m = this.mats[k]; for (const h of [m.base, m.shade, m.light]) add(h, m.line); add(m.line, shadeHex(m.line, 0.5)); }
    extra.forEach(h => add(h, shadeHex(h, 0.6)));
    add(outline);
    this.img = this.ctx.createImageData(CW, CH);
    this.buf32 = new Uint32Array(this.img.data.buffer);
  }

  begin() {
    const c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, CW, CH);
    this.marks = {}; this.stamps = [];
  }

  /** Fill a part with three-tone toon shading and an inner line. */
  part(frame: DOMMatrix, path: Path2D, mat: string, o: { k?: number; noLine?: boolean; noShade?: boolean; back?: boolean } = {}) {
    const m = this.mats[o.back ? mat + '~' : mat];
    if (!m) return;
    const c = this.ctx, k = o.k ?? 1;
    c.save();
    c.setTransform(frame);
    c.fillStyle = m.base; c.fill(path);
    if (!o.noShade) {
      c.clip(path);
      c.setTransform(1, 0, 0, 1, 0, 0);
      const sh = new Path2D(); sh.rect(-8, -8, CW + 16, CH + 16);
      sh.addPath(path, new DOMMatrix().translate(LIGHT[0] * k, LIGHT[1] * k).multiply(frame));
      c.fillStyle = m.shade; c.fill(sh, 'evenodd');
      if (m.hl) {
        const hp = new Path2D(); hp.rect(-8, -8, CW + 16, CH + 16);
        hp.addPath(path, new DOMMatrix().translate(HIGH[0], HIGH[1]).multiply(frame));
        c.fillStyle = m.light; c.fill(hp, 'evenodd');
      }
    }
    c.restore();
    if (!o.noLine) {
      c.save(); c.setTransform(frame); c.lineWidth = 1.05 / this.scale; c.strokeStyle = m.line; c.lineJoin = 'round'; c.stroke(path); c.restore();
    }
  }
  /** Flat fill, no shading (small details: studs, stripes, eyes-adjacent marks). */
  flat(frame: DOMMatrix, path: Path2D, color: string) {
    const c = this.ctx; c.save(); c.setTransform(frame); c.fillStyle = color; c.fill(path); c.restore();
  }
  line(frame: DOMMatrix, pts: Pt[], color: string, w = 1) {
    const c = this.ctx; c.save(); c.setTransform(frame); c.strokeStyle = color; c.lineWidth = w / Math.max(.7, this.scale); c.lineCap = 'round';
    c.beginPath(); pts.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.stroke(); c.restore();
  }
  mark(name: string, frame: DOMMatrix, x: number, y: number) {
    const p = frame.transformPoint(new DOMPoint(x, y)); this.marks[name] = { x: p.x, y: p.y };
  }
  getMark(name: string) { return this.marks[name]; }
  stamp(st: Stamp, frame: DOMMatrix, x: number, y: number) {
    const p = frame.transformPoint(new DOMPoint(x, y)); this.stamps.push({ st, x: p.x, y: p.y });
  }

  private nearest(r: number, g: number, b: number) {
    let best = 0, bd = 1e9;
    for (let i = 0; i < this.palRGB.length; i++) {
      const q = this.palRGB[i], d = (q[0] - r) ** 2 * 0.8 + (q[1] - g) ** 2 + (q[2] - b) ** 2 * 0.7;
      if (d < bd) { bd = d; best = i; }
    }
    return this.palette[best];
  }

  /** Snap to palette, stamp faces, clean, outline. Leaves the result in `this.cv`. */
  finish(o: { flash?: boolean; tint?: [number, number, number, number]; rim?: boolean } = {}) {
    const src = this.ctx.getImageData(0, 0, CW, CH).data, out = this.buf32, W = CW;
    for (let i = 0, j = 0; i < out.length; i++, j += 4) {
      if (src[j + 3] < 120) { out[i] = 0; continue; }
      const key = (src[j] << 16) | (src[j + 1] << 8) | src[j + 2];
      let c = this.snap.get(key);
      if (c === undefined) { c = this.nearest(src[j], src[j + 1], src[j + 2]); this.snap.set(key, c); }
      out[i] = c;
    }
    for (const s of this.stamps) {
      const ox = Math.round(s.x) + (s.st.ox || 0), oy = Math.round(s.y) + (s.st.oy || 0);
      s.st.rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          const ch = row[x]; if (ch === '.') continue;
          const px = ox + x, py = oy + y; if (px < 0 || py < 0 || px >= W || py >= CH) continue;
          out[py * W + px] = ch === '_' ? 0 : packHex(s.st.pal[ch]);
        }
      });
    }
    // cleanup: drop lonely pixels, fill pin-holes
    const s1 = out.slice();
    for (let y = 1; y < CH - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x, n = (s1[i - 1] ? 1 : 0) + (s1[i + 1] ? 1 : 0) + (s1[i - W] ? 1 : 0) + (s1[i + W] ? 1 : 0);
      if (s1[i] && n === 0) out[i] = 0;
      else if (!s1[i] && n === 4) out[i] = s1[i - 1];
    }
    // moonlight rim on the back edge + selective outline
    const s2 = out.slice();
    for (let y = 0; y < CH; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, v = s2[i];
      if (v) {
        if (o.rim !== false && x > 0 && !s2[i - 1] && y > 0 && s2[i - W]) out[i] = mixPacked(v, 0xffffd8b8, 0.32);
        continue;
      }
      let nb = 0;
      if (x > 0 && s2[i - 1]) nb = s2[i - 1]; else if (x < W - 1 && s2[i + 1]) nb = s2[i + 1];
      else if (y > 0 && s2[i - W]) nb = s2[i - W]; else if (y < CH - 1 && s2[i + W]) nb = s2[i + W];
      if (nb) { const l = this.lineOf.get(nb); out[i] = l ? mixPacked(l, this.outline, 0.55) : this.outline; }
    }
    if (o.flash) { for (let i = 0; i < out.length; i++) if (out[i]) out[i] = 0xffffffff; }
    else if (o.tint) { const t = o.tint, tc = pack(t[0], t[1], t[2]); for (let i = 0; i < out.length; i++) if (out[i]) out[i] = mixPacked(out[i], tc, t[3]); }
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.putImageData(this.img, 0, 0);
  }
}

function mixPacked(a: number, b: number, k: number) {
  const ar = a & 255, ag = (a >> 8) & 255, ab = (a >> 16) & 255, br = b & 255, bg = (b >> 8) & 255, bb = (b >> 16) & 255;
  return pack(Math.round(ar + (br - ar) * k), Math.round(ag + (bg - ag) * k), Math.round(ab + (bb - ab) * k));
}
