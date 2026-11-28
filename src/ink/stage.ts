// The painted backdrop: hanji paper, a red moon, layered ink-wash hills, the rooftops of Hanyang and pines,
// each layer sliding at its own speed. Pre-rendered once per resize; only blits per frame.
import { TAU, srand, rnd, INK } from './draw';

type Layer = { f: number; c: HTMLCanvasElement };
export class InkStage {
  private paper!: HTMLCanvasElement; private brush!: HTMLCanvasElement; private layers: Layer[] = [];
  private petals: { x: number; y: number; r: number; v: number; ph: number; s: number }[] = [];
  W = 0; H = 0; DPR = 1; GY = 0;

  build(W: number, H: number, DPR: number, GY: number) {
    this.W = W; this.H = H; this.DPR = DPR; this.GY = GY; srand(11);
    this.paper = makePaper(); this.brush = makeBrush();
    const w = Math.ceil(W * DPR * 2), h = Math.ceil(H * DPR), gy = GY * DPR, s = H * DPR / 720;
    this.layers = [
      { f: .05, c: hills(w, h, gy * .6, h * .16, 2, 1.3, .26) },
      { f: .13, c: hills(w, h, gy * .8, h * .12, 3, 4.2, .42, g => { gate(g, w * .3, gy * .86, s * 1.4); gate(g, w * .82, gy * .88, s * 1.1); }) },
      { f: .3, c: town(w, h, gy, s) },
      { f: .55, c: pines(w, h, gy, s) },
    ];
    this.petals = Array.from({ length: 22 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 1.5 + Math.random() * 2.5, v: 14 + Math.random() * 22, ph: Math.random() * TAU, s: Math.random() < .6 ? 0 : 1 }));
  }
  /** Screen-space backdrop. camX in device px of world scroll. */
  drawBack(g: CanvasRenderingContext2D, camPx: number, liftPx: number, dt: number, dim: number) {
    const W = g.canvas.width, H = g.canvas.height;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = g.createPattern(this.paper, 'repeat')!; g.fillRect(0, 0, W, H);
    const sx = W * .72 - camPx * .02, sy = H * .25 + liftPx * .05, sr = Math.min(W, H) * .14;
    const sg = g.createRadialGradient(sx, sy, sr * .7, sx, sy, sr * 1.05); sg.addColorStop(0, 'rgba(179,38,43,.9)'); sg.addColorStop(1, 'rgba(179,38,43,0)');
    g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, sr * 1.05, 0, TAU); g.fill();
    for (const l of this.layers) { const w = l.c.width; let o = (-camPx * l.f) % w; if (o > 0) o -= w; const y = liftPx * l.f * 1.4; g.drawImage(l.c, o, y); g.drawImage(l.c, o + w, y); }
    const gy = this.GY * this.DPR + liftPx;
    const mg = g.createLinearGradient(0, gy * .8, 0, gy); mg.addColorStop(0, 'rgba(235,227,209,0)'); mg.addColorStop(1, 'rgba(235,227,209,.6)');
    g.fillStyle = mg; g.fillRect(0, gy * .8, W, gy * .2);
    // drifting ash and red petals
    for (const p of this.petals) {
      p.y += p.v * dt; p.x += Math.sin(p.ph + p.y * .02) * 12 * dt - 8 * dt; if (p.y > H / this.DPR) { p.y = -5; p.x = Math.random() * W / this.DPR; } if (p.x < -5) p.x += W / this.DPR;
      g.fillStyle = p.s ? 'rgba(179,38,43,.55)' : 'rgba(40,36,46,.35)'; g.beginPath(); g.ellipse(p.x * this.DPR, p.y * this.DPR, p.r * this.DPR, p.r * .5 * this.DPR, p.ph + p.y * .03, 0, TAU); g.fill();
    }
    if (dim > 0) { g.fillStyle = `rgba(20,16,26,${dim})`; g.fillRect(0, 0, W, H); }
  }
  /** World-space ground band (current transform = world ink units). */
  drawGround(g: CanvasRenderingContext2D, x0: number, x1: number) {
    const gg = g.createLinearGradient(0, 0, 0, 160); gg.addColorStop(0, 'rgba(60,54,66,.32)'); gg.addColorStop(1, 'rgba(60,54,66,0)'); g.fillStyle = gg; g.fillRect(x0, 0, x1 - x0, 160);
    const tw = 260; for (let x = Math.floor(x0 / tw) * tw; x < x1; x += tw) g.drawImage(this.brush, x, -6, tw, 14);
  }
}

/** Tileable hanji texture as a data URL (used as the page background behind the 3D stage). */
export function paperURL() { srand(11); return makePaper().toDataURL(); }
function makePaper() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!;
  const im = g.createImageData(256, 256);
  for (let i = 0; i < im.data.length; i += 4) { const n = rnd(); const v = n > .985 ? -38 : n < .02 ? 14 : (rnd() - .5) * 14; im.data[i] = 235 + v; im.data[i + 1] = 227 + v; im.data[i + 2] = 209 + v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0);
  g.strokeStyle = 'rgba(120,100,70,.10)'; g.lineWidth = .6;
  for (let i = 0; i < 70; i++) { const x = rnd() * 256, y = rnd() * 256, a = rnd() * TAU, l = 6 + rnd() * 22; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5 + rnd() * 4, y + Math.sin(a) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  return c;
}
function makeBrush() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 48; const g = c.getContext('2d')!;
  for (let i = 0; i < 46; i++) {
    const y = 18 + (rnd() - .5) * 16, a = .1 + rnd() * .5; g.strokeStyle = `rgba(18,16,22,${a})`; g.lineWidth = .6 + rnd() * 2.6;
    g.setLineDash([20 + rnd() * 240, 4 + rnd() * 40]); g.lineDashOffset = rnd() * 300;
    g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 1024; x += 64) g.lineTo(x, y + Math.sin(x * .01 + i) * 1.6); g.stroke();
  }
  return c;
}
function ridge(w: number, base: number, amp: number, f: number, s0: number) {
  const pts: [number, number][] = []; for (let x = 0; x <= w; x += 4) {
    const t = x / w * TAU; let y = Math.sin(t * f + s0) * .55 + Math.sin(t * f * 2.3 + s0 * 1.7) * .28 + Math.sin(t * f * 5.1 + s0 * 3.1) * .12 + Math.sin(t * f * 11 + s0) * .05;
    y = Math.pow(Math.abs(y), .8) * Math.sign(y); pts.push([x, base - y * amp - amp * .3]);
  } return pts;
}
function hills(w: number, h: number, base: number, amp: number, f: number, s0: number, alpha: number, extra?: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!;
  const pts = ridge(w, base, amp, f, s0);
  for (let p = 0; p < 4; p++) {
    g.beginPath(); g.moveTo(0, h); pts.forEach(([x, y]) => g.lineTo(x, y + p * 3)); g.lineTo(w, h); g.closePath();
    const gr = g.createLinearGradient(0, base - amp * 1.4, 0, base + amp * .9);
    gr.addColorStop(0, `rgba(18,16,22,${alpha * (p ? .35 : .6)})`); gr.addColorStop(.45, `rgba(30,28,36,${alpha * .35})`); gr.addColorStop(1, 'rgba(30,28,36,0)');
    g.fillStyle = gr; g.fill();
  }
  g.strokeStyle = `rgba(18,16,22,${alpha * .5})`; g.lineWidth = 1;
  for (let i = 0; i < pts.length; i += 3) { const [x, y] = pts[i]; if (rnd() < .5) continue; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 10, y + 10 + rnd() * amp * .4); g.stroke(); }
  extra?.(g);
  return c;
}
function gate(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
  // 홍살문 — red arrow gate fading into the mist
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = 'rgba(150,40,40,.5)'; g.fillRect(-46, -120, 6, 120); g.fillRect(40, -120, 6, 120);
  g.fillRect(-56, -118, 112, 6); g.fillRect(-50, -100, 100, 4);
  for (let i = -40; i <= 40; i += 8) g.fillRect(i - 1, -136, 2, 36);
  g.beginPath(); g.arc(0, -126, 7, 0, TAU); g.fill(); g.restore();
}
/** Rooftops of Hanyang: walls, 기와 roofs with upturned eaves, a bell pavilion, paper lanterns. */
function town(w: number, h: number, gy: number, s: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!;
  const base = gy * .99;
  const house = (x: number, bw: number, bh: number, a: number, two = false) => {
    g.fillStyle = `rgba(36,32,42,${a * .55})`; g.fillRect(x - bw / 2, base - bh, bw, bh);
    g.fillStyle = `rgba(235,227,209,${a * .35})`; for (let i = 1; i < 4; i++) g.fillRect(x - bw / 2 + bw * i / 4 - bw * .06, base - bh * .78, bw * .1, bh * .5);
    const roof = (ry: number, rw: number, rh: number) => {
      g.fillStyle = `rgba(22,20,28,${a})`; g.beginPath();
      g.moveTo(x - rw * .62, ry - rh * .55); g.quadraticCurveTo(x - rw * .45, ry + rh * .05, x - rw * .2, ry); g.lineTo(x + rw * .2, ry); g.quadraticCurveTo(x + rw * .45, ry + rh * .05, x + rw * .62, ry - rh * .55);
      g.quadraticCurveTo(x + rw * .4, ry - rh * .35, x + rw * .3, ry - rh); g.lineTo(x - rw * .3, ry - rh); g.quadraticCurveTo(x - rw * .4, ry - rh * .35, x - rw * .62, ry - rh * .55); g.fill();
      g.fillRect(x - rw * .34, ry - rh * 1.12, rw * .68, rh * .16);
    };
    roof(base - bh, bw * 1.25, bh * .62);
    if (two) { g.fillStyle = `rgba(36,32,42,${a * .55})`; g.fillRect(x - bw * .3, base - bh * 2.1, bw * .6, bh * .8); roof(base - bh * 2.05, bw * .95, bh * .55); }
  };
  srand(23);
  let x = 40 * s;
  while (x < w - 60 * s) {
    const bw = (90 + rnd() * 70) * s, bh = (34 + rnd() * 18) * s, big = rnd() < .14;
    house(x + bw / 2, bw, bh, .55 + rnd() * .2, big);
    if (rnd() < .45) { const lx = x + bw * (.2 + rnd() * .6), ly = base - bh * .55; const gr = g.createRadialGradient(lx, ly, 0, lx, ly, 18 * s); gr.addColorStop(0, 'rgba(220,70,50,.45)'); gr.addColorStop(1, 'rgba(220,70,50,0)'); g.fillStyle = gr; g.beginPath(); g.arc(lx, ly, 18 * s, 0, TAU); g.fill(); g.fillStyle = 'rgba(190,46,40,.85)'; g.beginPath(); g.ellipse(lx, ly, 4 * s, 5.5 * s, 0, 0, TAU); g.fill(); }
    x += bw + (20 + rnd() * 70) * s;
  }
  // low stone wall in front
  g.fillStyle = 'rgba(36,32,42,.28)'; g.fillRect(0, base - 12 * s, w, 12 * s);
  const mg = g.createLinearGradient(0, base - 70 * s, 0, base); mg.addColorStop(0, 'rgba(235,227,209,0)'); mg.addColorStop(1, 'rgba(235,227,209,.45)'); g.fillStyle = mg; g.fillRect(0, base - 70 * s, w, 70 * s);
  return c;
}
function pines(w: number, h: number, gy: number, s: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!;
  srand(5);
  const pine = (x: number, y: number, k: number) => {
    g.save(); g.translate(x, y); g.scale(k, k); g.strokeStyle = INK; g.lineCap = 'round';
    g.lineWidth = 7; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-6, -40, 18, -70, 4, -120); g.stroke();
    g.lineWidth = 4; for (const [a, b, c2, d] of [[0, -60, -50, -78], [6, -90, 48, -110], [3, -112, -30, -132]]) { g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo((a + c2) / 2, b - 20, c2, d); g.stroke(); }
    g.fillStyle = 'rgba(18,16,22,.82)';
    for (const [cx, cy, r] of [[-50, -80, 34], [48, -112, 30], [-30, -134, 26], [6, -126, 24]]) for (let i = 0; i < 26; i++) { const a = -Math.PI * rnd(), l = r * (.4 + rnd() * .7); g.beginPath(); g.ellipse(cx + Math.cos(a) * l, cy + Math.sin(a) * l * .45, 6 + rnd() * 6, 2.2, (rnd() - .5) * .3, 0, TAU); g.fill(); }
    g.restore();
  };
  pine(w * .08, gy * 1.01, s * 1.2); pine(w * .46, gy * 1.01, s * 1.0); pine(w * .78, gy * 1.01, s * 1.3);
  return c;
}
