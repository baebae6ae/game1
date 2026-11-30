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
  } else if (p.kind === 'eave' || p.kind === 'terrace') {
    if (p.kind === 'terrace') {
      // 월대: dressed stone terrace with a carved railing
      g.fillStyle = '#b9b3a6'; g.fillRect(x0, y, w, -y); g.strokeRect(x0, y, w, -y);
      g.strokeStyle = 'rgba(27,24,32,.3)'; g.lineWidth = .8; for (let yy = y + 9; yy < 0; yy += 9) { g.beginPath(); g.moveTo(x0, yy); g.lineTo(x1, yy); g.stroke(); }
      for (let px = x0 + 10; px < x1; px += 18) { g.beginPath(); g.moveTo(px, y); g.lineTo(px, 0); g.stroke(); }
      g.strokeStyle = INK; g.lineWidth = 1.3; g.fillStyle = '#d4cfc3'; g.fillRect(x0 - 2, y - 3, w + 4, 4); g.strokeRect(x0 - 2, y - 3, w + 4, 4);
      for (let px = x0 + 3; px <= x1 - 2; px += 14) { g.fillRect(px - 1.6, y - 16, 3.2, 13); g.strokeRect(px - 1.6, y - 16, 3.2, 13); }
      g.beginPath(); g.moveTo(x0 + 3, y - 14); g.lineTo(x1 - 2, y - 14); g.stroke();
    } else {
      // great palace eave: red pillars, 단청 bracket band, deep tiled roof with upswept corners
      g.fillStyle = '#a8322b'; for (let px = x0 + 12; px < x1 - 4; px += Math.max(40, w / 3)) { g.fillRect(px - 4, y + 34, 8, -y - 34); g.strokeRect(px - 4, y + 34, 8, -y - 34); }
      g.fillRect(x1 - 16, y + 34, 8, -y - 34); g.strokeRect(x1 - 16, y + 34, 8, -y - 34);
      g.fillStyle = '#3e7d6a'; g.fillRect(x0 + 2, y + 18, w - 4, 16); g.strokeRect(x0 + 2, y + 18, w - 4, 16);
      g.fillStyle = '#c94a3c'; for (let px = x0 + 6; px < x1 - 4; px += 10) { g.beginPath(); g.arc(px, y + 26, 3, 0, TAU); g.fill(); }
      g.fillStyle = '#e9c45a'; for (let px = x0 + 11; px < x1 - 4; px += 10) g.fillRect(px - 1, y + 22, 2, 8);
      const ex = 34; g.fillStyle = '#34363e'; g.beginPath();
      g.moveTo(x0 - ex, y + 4); g.quadraticCurveTo(x0 - ex + 12, y + 20, x0 + 6, y + 19); g.lineTo(x1 - 6, y + 19); g.quadraticCurveTo(x1 + ex - 12, y + 20, x1 + ex, y + 4);
      g.quadraticCurveTo(x1 + 6, y + 6, x1 - 6, y); g.lineTo(x0 + 6, y); g.quadraticCurveTo(x0 - 6, y + 6, x0 - ex, y + 4); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(235,227,209,.25)'; g.lineWidth = 1; for (let tx = x0; tx < x1; tx += 6) { g.beginPath(); g.moveTo(tx, y + 2); g.lineTo(tx + (tx < (x0 + x1) / 2 ? -4 : 4), y + 18); g.stroke(); }
      g.fillStyle = '#25272d'; g.strokeStyle = INK; g.lineWidth = 1.3; g.fillRect(x0 + 2, y - 3, w - 4, 5); g.strokeRect(x0 + 2, y - 3, w - 4, 5);
      g.fillStyle = '#e8e2d2'; for (const ex2 of [x0 + 2, x1 - 2]) { g.beginPath(); g.arc(ex2, y - 1, 2.6, 0, TAU); g.fill(); }
    }
  } else if (p.kind === 'boat') {
    // 돛배 with a patched hemp sail
    g.fillStyle = '#5b3f2a'; g.beginPath(); g.moveTo(x0 - 10, y - 2); g.lineTo(x1 + 12, y - 6); g.quadraticCurveTo(x1, y + 20, (x0 + x1) / 2, y + 22); g.quadraticCurveTo(x0 + 4, y + 20, x0 - 10, y - 2); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(235,227,209,.25)'; g.lineWidth = 1; for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(x0 - 6 + i * 2, y + i * 6); g.quadraticCurveTo((x0 + x1) / 2, y + i * 7 + 4, x1 + 6 - i * 3, y - 4 + i * 6); g.stroke(); }
    g.strokeStyle = INK; g.lineWidth = 1.3; const mx = (x0 + x1) / 2 + 6; g.beginPath(); g.moveTo(mx, y - 2); g.lineTo(mx, y - 92); g.stroke();
    g.fillStyle = 'rgba(196,160,104,.92)'; g.beginPath(); g.moveTo(mx + 2, y - 88); g.quadraticCurveTo(mx + 34, y - 60, mx + 30, y - 22); g.lineTo(mx + 2, y - 18); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(27,24,32,.35)'; for (let yy = y - 76; yy < y - 20; yy += 12) { g.beginPath(); g.moveTo(mx + 2, yy); g.lineTo(mx + 28, yy + 4); g.stroke(); }
  } else if (p.kind === 'crate') {
    // stacked salt sacks and crates on the quay
    g.fillStyle = '#8a6a48'; g.fillRect(x0, y, w, -y); g.strokeRect(x0, y, w, -y);
    g.strokeStyle = 'rgba(27,24,32,.4)'; g.lineWidth = 1; for (let px = x0; px < x1; px += 18) { g.strokeRect(px + 1, y + 1, Math.min(17, x1 - px - 1), Math.min(17, -y - 1)); g.beginPath(); g.moveTo(px + 1, y + 1); g.lineTo(px + 17, y + 17); g.stroke(); }
    g.fillStyle = '#d8cfbd'; g.strokeStyle = INK; for (let px = x0 + 4; px < x1 - 6; px += 14) { g.beginPath(); g.ellipse(px + 5, y - 4, 7, 4.5, 0, 0, TAU); g.fill(); g.stroke(); }
  } else if (p.kind === 'scroll') {
    // a floating 명부 scroll, half unrolled, names written in red
    g.fillStyle = 'rgba(70,240,214,.12)'; g.beginPath(); g.ellipse((x0 + x1) / 2, y + 16, w * .55, 8, 0, 0, TAU); g.fill();
    g.fillStyle = '#e6dcc4'; g.fillRect(x0, y - 1, w, 8); g.strokeRect(x0, y - 1, w, 8);
    g.fillStyle = '#6b2a24'; for (const ex2 of [x0, x1]) { g.beginPath(); g.ellipse(ex2, y + 3, 3.2, 6, 0, 0, TAU); g.fill(); g.stroke(); }
    g.strokeStyle = 'rgba(179,38,43,.7)'; g.lineWidth = 1; for (let px = x0 + 6; px < x1 - 4; px += 5) { g.beginPath(); g.moveTo(px, y + 1); g.lineTo(px, y + 5); g.stroke(); }
  } else if (p.kind === 'chain') {
    // iron chain bridge
    g.strokeStyle = '#4a4552'; g.lineWidth = 3; for (const yy of [y, y - 26]) { g.beginPath(); g.moveTo(x0, yy); g.quadraticCurveTo((x0 + x1) / 2, yy + 9, x1, yy); g.stroke(); }
    g.fillStyle = '#3a2a24'; g.strokeStyle = INK; g.lineWidth = 1;
    for (let px = x0 + 2; px < x1; px += 8) { const k = (px - x0) / w, sag = Math.sin(k * Math.PI) * 9; g.fillRect(px - 3, y + sag - 1, 6, 6); g.strokeRect(px - 3, y + sag - 1, 6, 6); }
    g.strokeStyle = 'rgba(74,69,82,.8)'; g.lineWidth = 1; for (let px = x0 + 10; px < x1; px += 20) { const k = (px - x0) / w, sag = Math.sin(k * Math.PI) * 9; g.beginPath(); g.moveTo(px, y + sag); g.lineTo(px, y - 26 + sag); g.stroke(); }
    g.fillStyle = '#2b2731'; for (const ex2 of [x0, x1]) { g.fillRect(ex2 - 4, y - 34, 8, 40); g.strokeRect(ex2 - 4, y - 34, 8, 40); }
  } else if (p.kind === 'wall' || p.kind === 'rampart' || p.kind === 'cliff') {
    if (p.kind === 'cliff') {
      g.fillStyle = '#4b4f4a'; g.beginPath(); g.moveTo(x0 - 6, 0); g.lineTo(x0 - 2, y + 30); g.lineTo(x0 + 4, y + 4); g.lineTo(x0 + w * .4, y - 3); g.lineTo(x1 - 2, y + 2); g.lineTo(x1 + 4, y + 40); g.lineTo(x1 + 8, 0); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(235,227,209,.2)'; g.lineWidth = 1.2; for (let i = 0; i < 7; i++) { const yy = y + 20 + i * ((-y - 20) / 7); g.beginPath(); g.moveTo(x0 + hash(p.seed + i) * w * .5, yy); g.lineTo(x0 + w * .3 + hash(p.seed + i + 9) * w * .6, yy + 10); g.stroke(); }
      g.fillStyle = '#5f7d4a'; for (let i = 0; i < 5; i++) { const px = x0 + hash(p.seed * 3 + i) * w; g.beginPath(); g.ellipse(px, y + 1, 6, 3, 0, 0, TAU); g.fill(); }
    } else {
      const dark = p.kind === 'rampart' ? '#5a5460' : '#8f8a80', light = p.kind === 'rampart' ? '#6d6774' : '#a7a196';
      g.fillStyle = dark; g.fillRect(x0, y, w, -y); g.strokeRect(x0, y, w, -y);
      g.fillStyle = light; g.strokeStyle = 'rgba(27,24,32,.45)'; g.lineWidth = 1;
      for (let yy = y + 2, r = 0; yy < 0; yy += 12, r++) for (let px = x0 + (r % 2) * 7; px < x1 - 2; px += 14) { const bw = Math.min(13, x1 - px - 1); g.fillRect(px + 1, yy, bw, 11); g.strokeRect(px + 1, yy, bw, 11); }
      // 여장 crenellations on top
      g.fillStyle = p.kind === 'rampart' ? '#3a3440' : '#6f6a62'; g.strokeStyle = INK; g.lineWidth = 1.3;
      g.fillRect(x0 - 4, y - 4, w + 8, 6); g.strokeRect(x0 - 4, y - 4, w + 8, 6);
      if (p.kind === 'rampart') { g.fillStyle = 'rgba(179,38,43,.8)'; g.fillRect(x0 + w / 2 - 5, y + 20, 10, 26); g.fillStyle = '#efd88a'; g.fillRect(x0 + w / 2 - 3, y + 24, 6, 18); }
    }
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

/** A ditch, the sea or the abyss: a dark gap on the fighting line. */
export function drawPit(g: CanvasRenderingContext2D, x0m: number, x1m: number, water: boolean, hell: boolean, t: number) {
  const x0 = X(x0m), x1 = X(x1m), d = X(3.2);
  g.save();
  const gr = g.createLinearGradient(0, 0, 0, d);
  if (water) { gr.addColorStop(0, 'rgba(70,92,104,.95)'); gr.addColorStop(1, 'rgba(24,32,40,.98)'); }
  else if (hell) { gr.addColorStop(0, 'rgba(40,12,16,.96)'); gr.addColorStop(.7, 'rgba(120,24,20,.9)'); gr.addColorStop(1, 'rgba(220,90,40,.85)'); }
  else { gr.addColorStop(0, 'rgba(20,18,24,.96)'); gr.addColorStop(1, 'rgba(10,8,12,.98)'); }
  g.fillStyle = gr; g.beginPath(); g.moveTo(x0, -1); for (let x = x0; x <= x1; x += 6) g.lineTo(x, 2 + Math.sin(x * .7) * 1.2); g.lineTo(x1, d); g.lineTo(x0, d); g.closePath(); g.fill();
  g.strokeStyle = INK; g.lineWidth = 2; g.lineCap = 'round';
  for (const ex of [x0, x1]) { g.beginPath(); g.moveTo(ex, -1); g.lineTo(ex + (ex === x0 ? 3 : -3), d * .35); g.lineTo(ex + (ex === x0 ? 1 : -1), d); g.stroke(); }
  if (water) {
    g.strokeStyle = 'rgba(235,227,209,.55)'; g.lineWidth = 1.4;
    for (let r = 0; r < 3; r++) { g.beginPath(); for (let x = x0 + 3; x <= x1 - 3; x += 4) g.lineTo(x, 6 + r * 9 + Math.sin(x * .12 + t * (2 - r * .4) + r) * 2.4); g.globalAlpha = 1 - r * .3; g.stroke(); }
    g.globalAlpha = 1;
  } else if (hell) {
    g.fillStyle = 'rgba(255,160,60,.5)'; for (let i = 0; i < 8; i++) { const x = x0 + ((i * 37 + t * 20) % Math.max(1, x1 - x0)), y = d - ((t * 30 + i * 23) % d); g.beginPath(); g.arc(x, y, 1.6, 0, TAU); g.fill(); }
  }
  g.restore();
}

/** Burning ground: embers while it warms up, tall flames while it burns. k: 0 off · 0..1 warn · >1 burning (amount). */
export function drawFire(g: CanvasRenderingContext2D, x0m: number, x1m: number, k: number, t: number, hell: boolean) {
  const x0 = X(x0m), x1 = X(x1m);
  g.save();
  g.fillStyle = 'rgba(27,24,32,.45)'; g.fillRect(x0, -2, x1 - x0, 4);
  if (k > 0 && k <= 1) { g.fillStyle = `rgba(232,106,42,${.3 + .5 * Math.abs(Math.sin(t * 14))})`; for (let x = x0 + 4; x < x1; x += 9) { g.beginPath(); g.arc(x + Math.sin(t * 9 + x) * 2, -2 - Math.abs(Math.sin(t * 7 + x)) * 4 * k, 1.5, 0, TAU); g.fill(); } }
  if (k > 1) {
    const a = Math.min(1, k - 1);
    for (let x = x0 + 3; x < x1 - 2; x += 7) {
      const h = (26 + Math.sin(x * .9 + t * 11) * 10 + Math.sin(x * .3 + t * 5) * 8) * a, sw = Math.sin(t * 8 + x) * 4;
      g.fillStyle = hell ? 'rgba(150,30,30,.85)' : 'rgba(200,64,36,.85)'; g.beginPath(); g.moveTo(x - 6, 0); g.quadraticCurveTo(x - 6 + sw, -h * .6, x + sw * 1.5, -h); g.quadraticCurveTo(x + 6 + sw, -h * .5, x + 6, 0); g.closePath(); g.fill();
      g.fillStyle = hell ? 'rgba(255,120,60,.9)' : 'rgba(255,190,80,.9)'; g.beginPath(); g.moveTo(x - 3, 0); g.quadraticCurveTo(x - 3 + sw, -h * .4, x + sw, -h * .62); g.quadraticCurveTo(x + 3 + sw, -h * .3, x + 3, 0); g.closePath(); g.fill();
    }
    g.strokeStyle = 'rgba(27,24,32,.5)'; g.lineWidth = 1; for (let x = x0 + 6; x < x1; x += 14) { g.beginPath(); g.moveTo(x, -30 * a); g.quadraticCurveTo(x + 4, -44 * a, x - 2, -56 * a); g.stroke(); }
  }
  g.restore();
}

/** A falling roof tile and its warning shadow. */
export function drawTile(g: CanvasRenderingContext2D, xm: number, ym: number, warn: number, rot: number) {
  const cx = X(xm);
  g.save(); g.fillStyle = `rgba(27,24,32,${.15 + .35 * warn})`; g.beginPath(); g.ellipse(cx, 0, 6 + 12 * warn, 2.2 + 2 * warn, 0, 0, TAU); g.fill();
  if (ym < 5.5) { g.translate(cx, Y(ym)); g.rotate(rot); g.fillStyle = '#3a3d45'; g.strokeStyle = INK; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-9, 2); g.quadraticCurveTo(0, -6, 9, 2); g.lineTo(7, 5); g.quadraticCurveTo(0, -1, -7, 5); g.closePath(); g.fill(); g.stroke(); }
  g.restore();
}

/** 광: a little storehouse with a cracked plank door. Broken open, a dark room full of crocks. */
export function drawSecret(g: CanvasRenderingContext2D, xm: number, ym: number, open: boolean, hpk: number, flash: number, t: number) {
  const cx = X(xm), by = Y(ym), W = X(1.7), H = X(3.2);
  g.save(); g.lineWidth = 1.3; g.strokeStyle = INK; g.lineJoin = 'round';
  g.fillStyle = '#ddd3bf'; g.fillRect(cx - W, by - H, W * 2, H); g.strokeRect(cx - W, by - H, W * 2, H);
  g.fillStyle = '#6b4a32'; for (const px of [cx - W, cx + W - 5]) g.fillRect(px, by - H, 5, H); g.fillRect(cx - W, by - H, W * 2, 5); g.fillRect(cx - W, by - H * .45, W * 2, 4);
  g.fillStyle = '#3a3d45'; g.beginPath(); g.moveTo(cx - W - 16, by - H + 2); g.quadraticCurveTo(cx, by - H - 22, cx + W + 16, by - H + 2); g.lineTo(cx + W + 10, by - H + 8); g.lineTo(cx - W - 10, by - H + 8); g.closePath(); g.fill(); g.stroke();
  const dw = W * .62, dh = H * .62;
  if (open) {
    g.fillStyle = '#16131b'; g.fillRect(cx - dw, by - dh, dw * 2, dh);
    g.fillStyle = 'rgba(255,220,150,.18)'; g.beginPath(); g.ellipse(cx, by - 4, dw * .9, 6, 0, 0, TAU); g.fill();
    g.fillStyle = '#6b4a32'; g.save(); g.translate(cx - dw, by); g.rotate(-1.2); g.fillRect(0, -4, dh * .7, 7); g.restore();
  } else {
    g.fillStyle = flash > 0 ? '#a07a58' : '#7d5a3c'; g.fillRect(cx - dw, by - dh, dw * 2, dh); g.strokeRect(cx - dw, by - dh, dw * 2, dh);
    g.strokeStyle = 'rgba(27,24,32,.5)'; g.lineWidth = 1; for (let px = cx - dw + 8; px < cx + dw; px += 8) { g.beginPath(); g.moveTo(px, by - dh); g.lineTo(px, by); g.stroke(); }
    // cracks, a little light leaking through as it weakens
    g.strokeStyle = `rgba(255,214,140,${.25 + (1 - hpk) * .6 + .15 * Math.sin(t * 3)})`; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(cx - 4, by - dh + 6); g.lineTo(cx + 3, by - dh * .6); g.lineTo(cx - 2, by - dh * .35); g.lineTo(cx + 5, by - 6); g.stroke();
    if (hpk < .7) { g.beginPath(); g.moveTo(cx - dw + 6, by - dh * .5); g.lineTo(cx - 6, by - dh * .45); g.stroke(); }
  }
  g.restore();
}

/** 함: an iron-bound chest from a secret stash. */
export function drawChest(g: CanvasRenderingContext2D, xm: number, ym: number, t: number) {
  const cx = X(xm), by = Y(ym), w = X(.55), h = X(.62);
  g.save(); g.lineWidth = 1.3; g.strokeStyle = INK;
  g.fillStyle = 'rgba(255,214,140,' + (.18 + .12 * Math.sin(t * 3)) + ')'; g.beginPath(); g.ellipse(cx, by - h * .6, w * 1.8, h * 1.1, 0, 0, TAU); g.fill();
  g.fillStyle = '#8a3a2a'; g.fillRect(cx - w, by - h, w * 2, h); g.strokeRect(cx - w, by - h, w * 2, h);
  g.fillStyle = '#6b2a20'; g.beginPath(); g.moveTo(cx - w, by - h); g.quadraticCurveTo(cx, by - h * 1.45, cx + w, by - h); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#c9a04a'; g.fillRect(cx - w, by - h * .55, w * 2, 3); g.fillRect(cx - 3, by - h * .7, 6, 8);
  g.restore();
}
