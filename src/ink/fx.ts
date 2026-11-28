// Effects, in their own palettes so they never blend into the ink characters: painted light for cuts,
// vermilion for what gets cut, ghost-fire for spirits. World space is ink units, y down, ground at 0.
import { TAU, lerp, clamp, easeOut, R, srand, rnd, PAPER } from './draw';

export type Pal = 'spirit' | 'fire' | 'gold' | 'fox' | 'blood';
export const FXP: Record<Pal, { glow: string; body: string; core: string; edge: string; soul: [number, number, number] }> = {
  spirit: { glow: 'rgba(70,185,240,.9)', body: 'rgba(58,160,222,.86)', core: '#f4fdff', edge: 'rgba(12,52,86,.75)', soul: [90, 195, 245] },
  fire: { glow: 'rgba(245,140,60,.9)', body: 'rgba(214,58,40,.9)', core: '#fff3cc', edge: 'rgba(80,14,10,.75)', soul: [255, 150, 70] },
  gold: { glow: 'rgba(255,190,80,.9)', body: 'rgba(226,150,40,.88)', core: '#fff7dc', edge: 'rgba(90,50,10,.75)', soul: [255, 196, 90] },
  fox: { glow: 'rgba(190,140,255,.9)', body: 'rgba(146,98,236,.86)', core: '#fbf6ff', edge: 'rgba(50,20,90,.75)', soul: [184, 140, 255] },
  blood: { glow: 'rgba(200,40,40,.6)', body: 'rgba(110,18,24,.85)', core: '#ffb8a8', edge: 'rgba(40,0,0,.8)', soul: [255, 90, 80] },
};
const VERM = '#cf3a2c';

type Stroke = { type: 'arc' | 'line'; t: number; dur: number; w: number; seed: number; pal: Pal; cx: number; cy: number; rx: number; ry: number; a0: number; a1: number; rz: number; vx: number; x0: number; y0: number; x1: number; y1: number };
type Part = { k: string; x: number; y: number; t: number; life: number; [key: string]: any };
type Ghost = { c: HTMLCanvasElement; x: number; y: number; w: number; h: number; t: number; life: number; a: number };

export class InkFX {
  strokes: Stroke[] = []; parts: Part[] = []; ghosts: Ghost[] = [];
  px = 1; // device px per ink unit (for glow sizes)

  slash(kind: string, x: number, y: number, face: number, pal: Pal, sc = 1, o: { rz?: number; life?: number; vx?: number; delay?: number } = {}) {
    const m = (a: number) => face > 0 ? a : Math.PI - a;
    const add = (s: Partial<Stroke>) => this.strokes.push(Object.assign({ type: 'arc', t: -(o.delay || 0), seed: Math.random() * 1000, pal, rz: o.rz || 0, vx: 0, cx: x, cy: y, rx: 1, ry: 1, a0: 0, a1: 1, x0: 0, y0: 0, x1: 0, y1: 0, w: 8, dur: o.life || .3 }, s) as Stroke);
    if (kind === 'cut1') add({ cx: x + face * 10 * sc, cy: y - 52 * sc, rx: 40 * sc, ry: 24 * sc, a0: m(-2.5), a1: m(.75), w: 9 * sc });
    else if (kind === 'cut2') add({ cx: x + face * 8 * sc, cy: y - 48 * sc, rx: 32 * sc, ry: 34 * sc, a0: m(1.35), a1: m(-2.3), w: 8 * sc });
    else if (kind === 'rise') add({ cx: x + face * 12 * sc, cy: y - 54 * sc, rx: 24 * sc, ry: 48 * sc, a0: m(1.7), a1: m(-1.8), w: 9 * sc });
    else if (kind === 'thrust') { this.line(x + face * 8 * sc, y - 46 * sc, x + face * 74 * sc, y - 44 * sc, 7 * sc, o.life || .22, o.delay || 0, pal); }
    else if (kind === 'ring') { add({ cx: x, cy: y - 44 * sc, rx: 52 * sc, ry: 10 * sc, a0: m(-1.2), a1: m(-1.2) + face * TAU * .95, w: 6 * sc, dur: o.life || .34 }); add({ cx: x, cy: y - 36 * sc, rx: 46 * sc, ry: 8 * sc, a0: m(1.9), a1: m(1.9) + face * TAU * .8, w: 4.5 * sc, dur: .3, t: -.07 - (o.delay || 0) }); }
    else if (kind === 'slam') add({ cx: x + face * 12 * sc, cy: y - 58 * sc, rx: 26 * sc, ry: 58 * sc, a0: m(-2.7), a1: m(1.15), w: 13 * sc, dur: o.life || .42 });
    else if (kind === 'big') add({ cx: x, cy: y - 60 * sc, rx: 150 * sc, ry: 46 * sc, a0: m(-2.8), a1: m(-2.8) + face * TAU * .9, w: 16 * sc, dur: o.life || .55 });
    else if (kind === 'wave') add({ cx: x, cy: y, rx: 16 * sc, ry: 40 * sc, a0: m(-1.25), a1: m(1.25), w: 10 * sc, dur: o.life || .55, vx: o.vx || 0, seed: -1 });
  }
  line(x0: number, y0: number, x1: number, y1: number, w: number, dur: number, delay = 0, pal: Pal = 'spirit') {
    this.strokes.push({ type: 'line', x0, y0, x1, y1, w, dur, t: -delay, seed: Math.random() * 1000, pal, cx: 0, cy: 0, rx: 0, ry: 0, a0: 0, a1: 0, rz: 0, vx: 0 });
  }
  /** A cut landing: star flash, ring, sparks, vermilion splatter, and ghost-fire leaking out. */
  splat(x: number, y: number, dx: number, n = 14, big = 1, pal: Pal = 'spirit') {
    this.parts.push({ k: 'flash', x, y, r: 13 * big, rot: R(-.3, .3), t: 0, life: .2, pal });
    this.ring(x, y, 3, 22 * big, .28, pal);
    this.parts.push({ k: 'blot', x: x + dx * 7, y: y + R(-3, 3), r: R(1.8, 3) * big, t: 0, life: .6, sh: Array.from({ length: 11 }, () => R(.6, 1.3)), rot: R(0, TAU) });
    for (let i = 0; i < n; i++) { const a = Math.atan2(R(-1.1, .3), dx) + R(-.6, .6), sp = R(80, 320) * big; this.parts.push({ k: 'drop', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - R(30, 120), r: R(.5, 1.8) * big, t: 0, life: 2.2, c: Math.random() < .75 ? VERM : '#7a1c1c' }); }
    for (let i = 0; i < 7; i++) this.parts.push({ k: 'spark', x, y, a: Math.atan2(R(-.8, .8), dx) + R(-.5, .5), l: R(8, 20) * big, v: R(260, 520), t: 0, life: R(.1, .18), pal });
    this.soul(x, y, Math.round(4 * big), 1, pal);
  }
  soul(x: number, y: number, n: number, s = 1, pal: Pal = 'spirit') { for (let i = 0; i < n; i++) this.parts.push({ k: 'soul', x: x + R(-6, 6) * s, y: y + R(-6, 6) * s, vx: R(-30, 30), vy: R(-110, -50), r: R(2, 4.2) * s, t: 0, life: R(.5, .95), ph: R(0, TAU), c: FXP[pal].soul }); }
  smoke(x: number, y: number, n: number, s = 1, dark = .22) { for (let i = 0; i < n; i++) this.parts.push({ k: 'smoke', x: x + R(-8, 8) * s, y: y + R(-30, 0) * s, vx: R(-40, 40) * s, vy: R(-40, 10) * s, r: R(5, 12) * s, g: R(14, 30), t: 0, life: R(.5, .9), a: dark }); }
  dust(x: number, n: number, s = 1) { for (let i = 0; i < n; i++) this.parts.push({ k: 'smoke', x: x + R(-10, 10) * s, y: R(-6, 0), vx: R(-70, 70) * s, vy: R(-30, -5), r: R(4, 8) * s, g: R(16, 30), t: 0, life: R(.35, .6), a: .14 }); }
  streaks(x: number, y: number, n: number, s = 1, pal: Pal = 'spirit') { for (let i = 0; i < n; i++) this.parts.push({ k: 'streak', x, y: y - R(10, 60) * s, a: R(0, TAU), l: R(14, 40) * s, v: R(120, 380) * s, t: 0, life: R(.18, .35), pal }); }
  ring(x: number, y: number, r0: number, r1: number, life: number, pal: Pal = 'spirit', flat = .8) { this.parts.push({ k: 'ring', x, y, r0, r1, t: 0, life, pal, flat }); }
  flash(x: number, y: number, r: number, pal: Pal) { this.parts.push({ k: 'flash', x, y, r, rot: R(-.3, .3), t: 0, life: .22, pal }); }
  quake(x: number, pal: Pal = 'fire', size = 1) {
    this.parts.push({ k: 'quake', x, y: 0, t: 0, life: .5, pal, s: size });
    for (let i = 0; i < 14 * size; i++) this.parts.push({ k: 'ember', x: x + R(-40, 40) * size, y: -1, vx: R(-60, 60), vy: R(-260, -90), r: R(.6, 1.4), t: 0, life: R(.5, 1), c: FXP[pal].soul });
  }
  /** Afterimage: a copy of the hero canvas, tinted with the hero's light. */
  private pool: HTMLCanvasElement[] = [];
  ghost(src: HTMLCanvasElement, x: number, y: number, w: number, h: number, a: number, life: number, pal: Pal) {
    if (this.ghosts.length >= 14) this.pool.push(this.ghosts.shift()!.c);
    const c = this.pool.pop() || document.createElement('canvas'); if (c.width !== src.width || c.height !== src.height) { c.width = src.width; c.height = src.height; }
    const g = c.getContext('2d')!; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, c.width, c.height);
    g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-atop'; const s = FXP[pal].soul; g.fillStyle = `rgba(${s[0]},${s[1]},${s[2]},.92)`; g.fillRect(0, 0, c.width, c.height);
    this.ghosts.push({ c, x, y, w, h, t: 0, life, a });
  }
  clear() { this.strokes.length = 0; this.parts.length = 0; for (const o of this.ghosts) this.pool.push(o.c); this.ghosts.length = 0; }

  update(dt: number) {
    for (const s of this.strokes) { s.t += dt; if (s.vx && s.t > 0) s.cx += s.vx * dt; }
    for (let i = this.strokes.length - 1; i >= 0; i--) if (this.strokes[i].t > this.strokes[i].dur) this.strokes.splice(i, 1);
    for (const p of this.parts) {
      p.t += dt;
      if (p.k === 'drop') { p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y >= 0) { p.k = 'stain'; p.y = 0; p.t = 0; p.life = 2.2; p.r *= 1.8; } }
      else if (p.k === 'smoke') { p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 20 * dt; p.r += p.g * dt; }
      else if (p.k === 'soul') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.exp(-3 * dt); }
      else if (p.k === 'ember') { p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > 0) p.t = p.life; }
    }
    for (let i = this.parts.length - 1; i >= 0; i--) if (this.parts[i].t > this.parts[i].life) this.parts.splice(i, 1);
    for (const g of this.ghosts) g.t += dt;
    for (let i = this.ghosts.length - 1; i >= 0; i--) if (this.ghosts[i].t > this.ghosts[i].life) this.pool.push(this.ghosts.splice(i, 1)[0].c);
  }

  drawGhosts(g: CanvasRenderingContext2D) {
    for (const o of this.ghosts) { g.globalAlpha = o.a * (1 - o.t / o.life); g.drawImage(o.c, o.x, o.y, o.w, o.h); }
    g.globalAlpha = 1;
  }
  drawStrokes(g: CanvasRenderingContext2D) {
    for (const o of this.strokes) {
      if (o.t < 0) continue; const p = o.t / o.dur;
      const head = o.seed < 0 ? 1 : easeOut(p / .32), tail = o.seed < 0 ? 0 : Math.max(0, (p - .2) / .8) ** .7; if (head <= tail + .01) continue;
      const N = 40, cr = Math.cos(o.rz), sr = Math.sin(o.rz);
      const at = (u: number): [number, number] => {
        if (o.type === 'line') return [lerp(o.x0, o.x1, u), lerp(o.y0, o.y1, u) + Math.sin(u * Math.PI) * -3];
        const a = o.a0 + (o.a1 - o.a0) * u, x = Math.cos(a) * o.rx, y = Math.sin(a) * o.ry; return [o.cx + x * cr - y * sr, o.cy + x * sr + y * cr];
      };
      const pts: [number, number, number][] = []; for (let i = 0; i <= N; i++) { const u = tail + (head - tail) * i / N; pts.push([u, ...at(u)]); }
      const top: [number, number][] = [], bot: [number, number][] = [];
      pts.forEach(([u, x, y], i) => {
        const q = pts[Math.min(i + 1, N)], r = pts[Math.max(i - 1, 0)]; let dx = q[1] - r[1], dy = q[2] - r[2]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
        const w = o.w * Math.pow(Math.sin(Math.PI * clamp(u * 1.02, 0, 1)), .55) * (1 - .55 * p) * (i === N && o.seed >= 0 ? .3 : 1);
        top.push([x - dy * w * .7, y + dx * w * .7]); bot.push([x + dy * w * .3, y - dx * w * .3]);
      });
      const C = FXP[o.pal], fade = 1 - Math.pow(p, 2.2);
      const poly = (A: [number, number][], B: [number, number][]) => { g.beginPath(); g.moveTo(A[0][0], A[0][1]); A.forEach(q => g.lineTo(q[0], q[1])); for (let i = B.length - 1; i >= 0; i--) g.lineTo(B[i][0], B[i][1]); g.closePath(); };
      poly(top, bot); g.globalAlpha = fade * .35; g.strokeStyle = C.glow; g.lineWidth = 5; g.lineJoin = 'round'; g.stroke(); g.globalAlpha = fade; g.fillStyle = C.body; g.fill();
      const inner = top.map((q, i): [number, number] => [lerp(q[0], bot[i][0], .34), lerp(q[1], bot[i][1], .34)]);
      g.globalAlpha = fade * (1 - p * .6); g.fillStyle = C.core; poly(top, inner); g.fill();
      g.globalAlpha = fade * .8; g.strokeStyle = C.edge; g.lineWidth = .45; g.beginPath(); top.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke();
      // dry-brush bristle gaps
      g.lineCap = 'butt'; g.strokeStyle = PAPER; srand(Math.abs(o.seed) + 1);
      for (let j = 0; j < 4; j++) {
        const off = .35 + .6 * (j + rnd() * .6) / 4; g.lineWidth = .2 + rnd() * .3; g.globalAlpha = fade * (.25 + rnd() * .3) * (.3 + p);
        g.setLineDash([14 + rnd() * 50, 1 + rnd() * 4, 4 + rnd() * 20, 2 + rnd() * 8]); g.lineDashOffset = rnd() * 60;
        g.beginPath(); top.forEach((t2, i) => { const b2 = bot[i]; const X = lerp(t2[0], b2[0], off), Y = lerp(t2[1], b2[1], off); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke();
      }
      g.setLineDash([]); g.globalAlpha = 1;
    }
  }
  /** layer 'back' = ground stains and smoke (behind actors), 'front' = everything else. */
  drawParts(g: CanvasRenderingContext2D, layer: 'back' | 'front') {
    for (const p of this.parts) {
      const k = p.t / p.life, back = p.k === 'stain' || p.k === 'smoke';
      if ((layer === 'back') !== back) continue;
      switch (p.k) {
        case 'smoke': { const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r); gr.addColorStop(0, `rgba(30,27,36,${p.a * (1 - k)})`); gr.addColorStop(1, 'rgba(30,27,36,0)'); g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); break; }
        case 'stain': g.fillStyle = `rgba(150,36,30,${.5 * (1 - k)})`; g.beginPath(); g.ellipse(p.x, 0, p.r * 1.6, p.r * .35, 0, 0, TAU); g.fill(); break;
        case 'drop': g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); break;
        case 'blot': {
          const s = easeOut(k / .15) * (1 + k * .15); g.fillStyle = `rgba(207,58,44,${.7 * (1 - k)})`; g.beginPath();
          p.sh.forEach((m: number, i: number) => { const a = p.rot + i / p.sh.length * TAU, r = p.r * m * s; const x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fill(); break;
        }
        case 'flash': {
          const C = FXP[p.pal as Pal], e = k < .25 ? easeOut(k / .25) : 1 - (k - .25) / .75, r = p.r * e;
          g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.shadowColor = C.glow; g.shadowBlur = 10 * this.px; g.fillStyle = C.core;
          const star = (L: number, w: number) => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? w : (i % 4 ? L * .55 : L); g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * .8); } g.closePath(); g.fill(); };
          star(r * 1.6, r * .12); g.rotate(Math.PI / 4); star(r * .7, r * .1); g.restore(); break;
        }
        case 'ring': { const C = FXP[p.pal as Pal], r = lerp(p.r0, p.r1, easeOut(k)); g.strokeStyle = C.body; g.globalAlpha = 1 - k; g.lineWidth = 2.2 * (1 - k) + .3; g.beginPath(); g.ellipse(p.x, p.y, Math.max(.1, r), Math.max(.1, r * p.flat), 0, 0, TAU); g.stroke(); g.globalAlpha = 1; break; }
        case 'spark': { const C = FXP[p.pal as Pal], d = p.v * p.t; g.strokeStyle = C.core; g.lineWidth = 1.1 * (1 - k); g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x + Math.cos(p.a) * d, p.y + Math.sin(p.a) * d); g.lineTo(p.x + Math.cos(p.a) * (d + p.l * (1 - k)), p.y + Math.sin(p.a) * (d + p.l * (1 - k))); g.stroke(); break; }
        case 'soul': {
          const x = p.x + Math.sin(p.ph + p.t * 9) * 2.5, r = p.r * (1 - k * .7), a = 1 - k, c = p.c;
          const gr = g.createRadialGradient(x, p.y, 0, x, p.y, r * 1.8); gr.addColorStop(0, `rgba(248,252,255,${a})`); gr.addColorStop(.35, `rgba(${c[0]},${c[1]},${c[2]},${.85 * a})`); gr.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
          g.fillStyle = gr; g.beginPath(); g.moveTo(x, p.y - r * 2.6); g.quadraticCurveTo(x + r * 1.3, p.y - r * .2, x, p.y + r); g.quadraticCurveTo(x - r * 1.3, p.y - r * .2, x, p.y - r * 2.6); g.fill(); break;
        }
        case 'ember': { const c = p.c; g.fillStyle = `rgba(${c[0]},${Math.max(60, c[1] - k * 100) | 0},${c[2]},${1 - k})`; g.beginPath(); g.arc(p.x, p.y, p.r * (1 - k * .5), 0, TAU); g.fill(); break; }
        case 'streak': { const C = FXP[p.pal as Pal], d = p.v * p.t; g.strokeStyle = C.body; g.globalAlpha = .7 * (1 - k); g.lineWidth = 1.1 * (1 - k); g.beginPath(); g.moveTo(p.x + Math.cos(p.a) * d, p.y + Math.sin(p.a) * d); g.lineTo(p.x + Math.cos(p.a) * (d + p.l), p.y + Math.sin(p.a) * (d + p.l)); g.stroke(); g.globalAlpha = 1; break; }
        case 'quake': {
          const C = FXP[p.pal as Pal], e = easeOut(k / .5), a = 1 - k, s = p.s; g.strokeStyle = C.body; g.globalAlpha = a; g.lineWidth = 1.4 * a + .3;
          for (let sd = -1; sd <= 1; sd += 2) { g.beginPath(); g.moveTo(p.x, 0); for (let i = 1; i <= 6; i++) g.lineTo(p.x + sd * i * 12 * e * s, (i % 2 ? 1.2 : -.4) * e); g.stroke(); }
          g.strokeStyle = C.core; g.lineWidth = 1.2 * a; g.beginPath(); g.ellipse(p.x, 0, 70 * e * s, 9 * e * s, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; break;
        }
      }
    }
  }
  /** A floating spirit orb (fox fire etc.) drawn immediately. */
  orb(g: CanvasRenderingContext2D, x: number, y: number, r: number, pal: Pal, t: number) {
    const c = FXP[pal].soul, f = 1 + Math.sin(t * 30) * .08;
    g.save(); g.shadowColor = FXP[pal].glow; g.shadowBlur = 12 * this.px;
    const gr = g.createRadialGradient(x, y, 0, x, y, r * 1.6 * f); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.35, `rgba(${c[0]},${c[1]},${c[2]},.95)`); gr.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
    g.fillStyle = gr; g.beginPath(); g.moveTo(x, y - r * 2.4 * f); g.quadraticCurveTo(x + r * 1.5, y - r * .2, x, y + r * 1.1); g.quadraticCurveTo(x - r * 1.5, y - r * .2, x, y - r * 2.4 * f); g.fill(); g.restore();
  }
}
