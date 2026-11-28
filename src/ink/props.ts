import { BU, TAU } from './draw';
import type { Plat } from '../game/levels';

/** Props on the fighting line, painted in ink units (1 m = 1 / BU). y grows downward. */
const X = (m: number) => m / BU, Y = (m: number) => -m / BU;
const INK = '#1b1820';

function hash(n: number) { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }

export function drawPlat(g: CanvasRenderingContext2D, p: Plat) {
  const x0 = X(p.x0), x1 = X(p.x1), y = Y(p.y), w = x1 - x0;
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 1.3;
  if (p.kind === 'roof') {
    // posts and the painted beam of a small 누각
    const posts = w > X(8) ? [x0 + 14, (x0 + x1) / 2, x1 - 14] : [x0 + 14, x1 - 14];
    g.fillStyle = '#7a3b2a';
    for (const px of posts) { g.fillRect(px - 3.5, y + 22, 7, -y - 22); g.strokeRect(px - 3.5, y + 22, 7, -y - 22); }
    g.fillStyle = '#5b2f24'; g.fillRect(x0 + 6, y + 14, w - 12, 9); g.strokeRect(x0 + 6, y + 14, w - 12, 9);
    g.fillStyle = '#3e7d6a'; g.fillRect(x0 + 6, y + 16, w - 12, 3);
    // roof: flat ridge you stand on, slopes out to upswept eaves
    const ex = 26;
    g.fillStyle = '#3a3d45'; g.beginPath();
    g.moveTo(x0 - ex, y + 10); g.quadraticCurveTo(x0 - ex + 8, y + 18, x0 + 4, y + 16);
    g.lineTo(x1 - 4, y + 16); g.quadraticCurveTo(x1 + ex - 8, y + 18, x1 + ex, y + 10);
    g.quadraticCurveTo(x1 + 4, y + 8, x1 - 6, y + 1); g.lineTo(x0 + 6, y + 1); g.quadraticCurveTo(x0 - 4, y + 8, x0 - ex, y + 10); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(235,227,209,.28)'; g.lineWidth = 1;
    for (let tx = x0 + 2; tx < x1; tx += 7) { g.beginPath(); g.moveTo(tx, y + 3); g.lineTo(tx + (tx < (x0 + x1) / 2 ? -3 : 3), y + 15); g.stroke(); }
    g.fillStyle = '#25272d'; g.strokeStyle = INK; g.lineWidth = 1.3; g.fillRect(x0 + 2, y - 2, w - 4, 4); g.strokeRect(x0 + 2, y - 2, w - 4, 4);
    g.fillStyle = '#f1ead8'; for (const ex2 of [x0 + 2, x1 - 2]) { g.beginPath(); g.arc(ex2, y, 2.2, 0, TAU); g.fill(); }
  } else if (p.kind === 'bridge') {
    g.fillStyle = '#6b4a32';
    for (let px = x0 + 10; px < x1; px += 70) { g.fillRect(px - 3, y + 8, 6, -y - 8); g.strokeRect(px - 3, y + 8, 6, -y - 8); }
    g.fillStyle = '#8a6343'; g.fillRect(x0, y - 1, w, 9); g.strokeRect(x0, y - 1, w, 9);
    g.strokeStyle = 'rgba(27,24,32,.4)'; g.lineWidth = .8; for (let px = x0 + 9; px < x1; px += 9) { g.beginPath(); g.moveTo(px, y - 1); g.lineTo(px, y + 8); g.stroke(); }
    // rail
    g.strokeStyle = INK; g.lineWidth = 1.2; g.fillStyle = '#6b4a32';
    for (let px = x0 + 4; px <= x1 - 2; px += 35) { g.fillRect(px - 1.8, y - 30, 3.6, 29); g.strokeRect(px - 1.8, y - 30, 3.6, 29); }
    g.lineWidth = 2.4; g.strokeStyle = '#5b3f2a'; g.beginPath(); g.moveTo(x0 + 4, y - 27); g.lineTo(x1 - 2, y - 27); g.stroke();
  } else if (p.kind === 'bench') {
    // 평상
    g.fillStyle = '#7d5a3c'; for (const lx of [x0 + 5, x1 - 5]) { g.fillRect(lx - 2.5, y + 6, 5, -y - 6); g.strokeRect(lx - 2.5, y + 6, 5, -y - 6); }
    g.fillStyle = '#9a7350'; g.fillRect(x0, y - 1, w, 7); g.strokeRect(x0, y - 1, w, 7);
    g.strokeStyle = 'rgba(27,24,32,.35)'; g.lineWidth = .8; for (let px = x0 + 6; px < x1; px += 6) { g.beginPath(); g.moveTo(px, y - 1); g.lineTo(px, y + 6); g.stroke(); }
  } else {
    // bamboo scaffold lashed with rope
    const pole = (ax: number, ay: number, bx: number, by: number, wd = 4) => {
      g.strokeStyle = '#4d6a3a'; g.lineWidth = wd + 1.6; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
      g.strokeStyle = '#86a564'; g.lineWidth = wd; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
      const L = Math.hypot(bx - ax, by - ay), n = Math.floor(L / 22); g.strokeStyle = '#3e5630'; g.lineWidth = 1;
      for (let i = 1; i < n; i++) { const k = i / n, mx = ax + (bx - ax) * k, my = ay + (by - ay) * k, nx = -(by - ay) / L * (wd * .7), ny = (bx - ax) / L * (wd * .7); g.beginPath(); g.moveTo(mx - nx, my - ny); g.lineTo(mx + nx, my + ny); g.stroke(); }
    };
    const legs: number[] = []; for (let px = x0 + 6; px < x1 - 2; px += 52) legs.push(px); legs.push(x1 - 6);
    for (const lx of legs) pole(lx, 0, lx + (hash(lx) - .5) * 6, y - 4, 3.2);
    for (let i = 0; i < legs.length - 1; i++) pole(legs[i], -4, legs[i + 1], y + 10, 2.4);
    pole(x0 - 6, y + 1, x1 + 6, y + 1, 5); pole(x0 - 2, y + 6, x1 + 2, y + 5, 3.6);
    g.strokeStyle = '#a78657'; g.lineWidth = 1.4; for (const lx of legs) { g.beginPath(); g.moveTo(lx - 4, y - 2); g.lineTo(lx + 4, y + 7); g.moveTo(lx + 4, y - 2); g.lineTo(lx - 4, y + 7); g.stroke(); }
  }
  g.restore();
}

/** 장독: breakable onggi crock. `crack` 0..1 shows damage. */
export function drawJar(g: CanvasRenderingContext2D, x: number, y: number, seed: number, flash: number) {
  const cx = X(x), by = Y(y), h = X(.95), w = X(.42) * (1 + hash(seed) * .15);
  g.save(); g.lineWidth = 1.4; g.strokeStyle = INK;
  g.fillStyle = flash > 0 ? '#8a5a45' : '#4a2e22';
  g.beginPath(); g.moveTo(cx - w * .55, by); g.bezierCurveTo(cx - w * 1.25, by - h * .3, cx - w * 1.15, by - h * .82, cx - w * .55, by - h * .9);
  g.lineTo(cx + w * .55, by - h * .9); g.bezierCurveTo(cx + w * 1.15, by - h * .82, cx + w * 1.25, by - h * .3, cx + w * .55, by); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#3a2219'; g.beginPath(); g.ellipse(cx, by - h * .92, w * .62, h * .07, 0, 0, TAU); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(cx, by - h * 1.0, w * .5, h * .06, 0, 0, TAU); g.fill(); g.stroke();
  g.strokeStyle = 'rgba(235,227,209,.35)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(cx - w * .7, by - h * .65); g.quadraticCurveTo(cx - w * .85, by - h * .4, cx - w * .62, by - h * .2); g.stroke();
  g.strokeStyle = 'rgba(235,227,209,.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx - w * .9, by - h * .5); for (let i = 0; i < 6; i++) g.quadraticCurveTo(cx - w * .9 + (i + .5) * w * .3, by - h * (.5 + (i % 2 ? .05 : -.05)), cx - w * .9 + (i + 1) * w * .3, by - h * .5); g.stroke();
  g.restore();
}

/** 약과 pickup (heal) */
export function drawCake(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, rot: number) {
  g.save(); g.translate(cx, cy); g.rotate(rot); g.fillStyle = '#a5612b'; g.strokeStyle = INK; g.lineWidth = 1.1;
  g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, a2 = (i + .5) / 8 * TAU; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a2) * r * .78, Math.sin(a2) * r * .78); } g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#d9a35a'; g.beginPath(); g.arc(0, 0, r * .42, 0, TAU); g.fill(); g.restore();
}

/** 결계 wall that seals an arena. */
export function drawBarrier(g: CanvasRenderingContext2D, x: number, t: number, a: number) {
  const cx = X(x), H = -Y(7.5);
  g.save(); g.globalAlpha = a;
  const gr = g.createLinearGradient(cx - 14, 0, cx + 14, 0); gr.addColorStop(0, 'rgba(70,240,214,0)'); gr.addColorStop(.5, 'rgba(70,240,214,.35)'); gr.addColorStop(1, 'rgba(70,240,214,0)');
  g.fillStyle = gr; g.fillRect(cx - 14, -H, 28, H);
  g.strokeStyle = 'rgba(27,24,32,.55)'; g.lineWidth = 1.4; g.lineCap = 'round';
  for (let i = 0; i < 3; i++) { const ph = t * 1.3 + i * 2.1; g.beginPath(); for (let y = 0; y <= H; y += 12) g.lineTo(cx + Math.sin(ph + y * .05) * 5, -y); g.stroke(); }
  for (let i = 0; i < 5; i++) {
    const k = ((t * .18 + i / 5) % 1), y = -k * H, sw = Math.sin(t * 3 + i) * .3;
    g.save(); g.translate(cx + Math.sin(t * 1.7 + i * 2) * 6, y); g.rotate(sw); g.globalAlpha = a * Math.min(1, (1 - k) * 3, k * 6);
    g.fillStyle = '#efd88a'; g.fillRect(-4, -9, 8, 18); g.strokeStyle = '#b3262b'; g.lineWidth = 1; g.beginPath(); g.moveTo(-2, -5); g.lineTo(2, -1); g.lineTo(-2, 3); g.lineTo(2, 7); g.stroke(); g.restore();
  }
  g.restore();
}

/** 홍살문 at the end of the road. */
export function drawExit(g: CanvasRenderingContext2D, x: number, t: number, open: boolean) {
  const cx = X(x), W = X(1.6), H = -Y(4.4);
  g.save(); g.lineWidth = 1.3; g.strokeStyle = INK; g.fillStyle = '#9b2d2a';
  if (open) { const gr = g.createRadialGradient(cx, -H * .45, 4, cx, -H * .45, W * 1.4); gr.addColorStop(0, `rgba(255,236,170,${.55 + .15 * Math.sin(t * 3)})`); gr.addColorStop(1, 'rgba(255,236,170,0)'); g.fillStyle = gr; g.fillRect(cx - W * 1.5, -H, W * 3, H); g.fillStyle = '#9b2d2a'; }
  for (const sd of [-1, 1]) { g.fillRect(cx + sd * W - 3.5, -H, 7, H); g.strokeRect(cx + sd * W - 3.5, -H, 7, H); }
  g.fillRect(cx - W - 10, -H * .9 - 3, W * 2 + 20, 6); g.strokeRect(cx - W - 10, -H * .9 - 3, W * 2 + 20, 6);
  g.fillRect(cx - W - 6, -H * .74 - 2, W * 2 + 12, 4);
  for (let i = -5; i <= 5; i++) { const px = cx + i * W / 5.5; g.strokeStyle = '#9b2d2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(px, -H * .9 - 3); g.lineTo(px, -H * .9 - 18); g.stroke(); g.beginPath(); g.moveTo(px - 2.5, -H * .9 - 18); g.lineTo(px, -H * .9 - 24); g.lineTo(px + 2.5, -H * .9 - 18); g.fill(); }
  g.translate(cx, -H * .9 - 30); g.fillStyle = '#f1ead8'; g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fill(); g.fillStyle = '#b3262b'; g.beginPath(); g.arc(0, 0, 7, Math.PI, 0); g.fill(); g.fillStyle = '#283c76'; g.beginPath(); g.arc(0, 0, 7, 0, Math.PI); g.fill();
  g.restore();
}
