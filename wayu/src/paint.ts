// Every surface is painted at load time on a canvas: hanji paper, rock strokes (준법), thatch, trees in each season,
// grass, distant 청록 peaks and the little sprites for petals, leaves, snow and rain.
import { canvas, srand, rnd, rr, TAU } from './util';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

/** hanji: warm paper with fibres and faint ink speckles */
export function paperArt(size = 512, base = '#ebe3d1') {
  const [c, g] = canvas(size, size); srand(7);
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  for (let i = 0; i < size * 1.2; i++) {
    const x = rnd() * size, y = rnd() * size, l = 6 + rnd() * 30, a = rnd() * TAU;
    g.strokeStyle = `rgba(${rnd() < .5 ? '120,100,80' : '255,250,240'},${.05 + rnd() * .08})`; g.lineWidth = .6 + rnd();
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5 + rr(-3, 3), y + Math.sin(a) * l * .5 + rr(-3, 3), x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  for (let i = 0; i < size * 3; i++) { g.fillStyle = `rgba(60,50,44,${rnd() * .06})`; g.fillRect(rnd() * size, rnd() * size, 1.5, 1.5); }
  return c;
}
/** ground: paper washed with dry-brush strokes, multiplied by the vertex colours of each zone */
export function groundArt() {
  const [c, g] = canvas(1024, 1024); srand(9);
  g.fillStyle = '#f2ede2'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) {
    const y = rnd() * 1024, x = rnd() * 1024, l = 40 + rnd() * 240; g.strokeStyle = `rgba(50,44,40,${.012 + rnd() * .022})`; g.lineWidth = 1 + rnd() * 6;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y + rr(-8, 8), x + l, y + rr(-5, 5)); g.stroke();
  }
  for (let i = 0; i < 2400; i++) { g.fillStyle = `rgba(50,44,40,${rnd() * .1})`; g.fillRect(rnd() * 1024, rnd() * 1024, 2, 2); }
  return c;
}
/** 기와: grey tile rows running down the slope, each with a lighter crown and a dark trough */
export function tileArt() {
  const [c, g] = canvas(256, 256); srand(3);
  g.fillStyle = '#4a4d55'; g.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, '#2c2e34'); gr.addColorStop(.45, '#6a6e78'); gr.addColorStop(.6, '#5a5e67'); gr.addColorStop(1, '#2c2e34');
    g.fillStyle = gr; g.fillRect(x, 0, 16, 256);
  }
  g.strokeStyle = 'rgba(20,20,26,.35)'; g.lineWidth = 1; for (let y = 0; y < 256; y += 21) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(230,225,215,${rnd() * .06})`; g.fillRect(rnd() * 256, rnd() * 256, 2, 3); }
  return c;
}
/** 화강암: a pale granite speckle */
export function stoneArt(tone = 190) {
  const [c, g] = canvas(256, 256); srand(tone);
  g.fillStyle = `rgb(${tone},${tone - 4},${tone - 12})`; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const t = tone + rr(-50, 30) | 0; g.fillStyle = `rgba(${t},${t - 3},${t - 10},.6)`; g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 2); }
  g.strokeStyle = 'rgba(60,55,50,.18)'; g.lineWidth = 1.5; for (let i = 0; i < 6; i++) { g.beginPath(); const y = rnd() * 256; g.moveTo(0, y); g.bezierCurveTo(80, y + rr(-20, 20), 170, y + rr(-20, 20), 256, y + rr(-10, 10)); g.stroke(); }
  return c;
}
export function woodArt(col = '#6b4430') {
  const [c, g] = canvas(64, 256); srand(13);
  g.fillStyle = col; g.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(30,18,12,${.1 + rnd() * .2})`; g.lineWidth = 1 + rnd() * 2; const x = rnd() * 64; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rr(-4, 4), 90, x + rr(-4, 4), 170, x + rr(-3, 3), 256); g.stroke(); }
  return c;
}

// ------------------------------------------------------------ distant scenery
/** 청록 peaks in the manner of 일월오봉도 for the far ring; rows tile left-right without a seam */
export function peaksArt(seed: number, n: number, top: string, bot: string, cloud: boolean, w = 4096, h = 640) {
  const [c, g] = canvas(w, h, .5);   // the far rings: half size whatever the quality, they are seen through haze srand(seed);
  const peaks: [number, number, number][] = [];
  for (let i = 0; i < n; i++) peaks.push([(i + .5) / n * w + rr(-60, 60), h * .18 + rnd() * h * .3, w / n * (.75 + rnd() * .6)]);
  peaks.sort((a, b) => b[1] - a[1]);
  const draw = (px: number, py: number, hw: number) => {
    const gr = g.createLinearGradient(0, py, 0, h); gr.addColorStop(0, top); gr.addColorStop(.7, bot); gr.addColorStop(1, 'rgba(235,227,209,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(px - hw, h);
    g.bezierCurveTo(px - hw * .55, h - (h - py) * .5, px - hw * .3, py + 10, px, py); g.bezierCurveTo(px + hw * .3, py + 10, px + hw * .55, h - (h - py) * .5, px + hw, h); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(20,34,32,.45)'; g.lineWidth = 2.6; g.stroke();
    g.lineWidth = 1.6; g.strokeStyle = 'rgba(20,34,32,.28)';
    for (let k = 0; k < 30; k++) { const x = px + (rnd() - .5) * hw * 1.2, y = py + 30 + rnd() * (h - py) * .5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rr(-6, 6), y + 12 + rnd() * 26); g.stroke(); }
    // 준법 dots of pine on the ridges
    g.fillStyle = 'rgba(20,34,32,.35)'; for (let k = 0; k < 22; k++) { const u = rnd() - .5, x = px + u * hw * .9, y = py + Math.abs(u) * (h - py) * .9 + rnd() * 30; g.beginPath(); g.ellipse(x, y, 4 + rnd() * 4, 2, 0, 0, TAU); g.fill(); }
  };
  for (const [px, py, hw] of peaks.slice().reverse()) { draw(px, py, hw); if (px - hw < 0) draw(px + w, py, hw); if (px + hw > w) draw(px - w, py, hw); }
  if (cloud) { g.fillStyle = 'rgba(246,242,232,.85)'; for (let i = 0; i < 12; i++) { const y = h * .55 + rnd() * h * .3, x = rnd() * w, cw = 160 + rnd() * 340; for (const dx of [0, w, -w]) { g.beginPath(); g.ellipse(x + dx, y, cw, 12 + rnd() * 12, 0, 0, TAU); g.fill(); } } }
  return c;
}
/** a soft horizontal mist / cloud band */
export function mistArt(seed: number) {
  const [c, g] = canvas(1024, 128); srand(seed);
  for (let i = 0; i < 26; i++) { const x = rnd() * 1024, y = 40 + rnd() * 50, w = 80 + rnd() * 200; const gr = g.createRadialGradient(x, y, 0, x, y, w); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.save(); g.translate(x, y); g.scale(1, .18); g.translate(-x, -y); g.beginPath(); g.arc(x, y, w, 0, TAU); g.fill(); g.restore(); }
  return c;
}
export function glowArt(r = 255, gg = 200, b = 120) {
  const [c, g] = canvas(128, 128); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, `rgba(${r},${gg},${b},1)`); gr.addColorStop(.25, `rgba(${r},${gg},${b},.5)`); gr.addColorStop(1, `rgba(${r},${gg},${b},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return c;
}
export function sunArt() {
  const [c, g] = canvas(256, 256); const gr = g.createRadialGradient(128, 128, 70, 128, 128, 126); gr.addColorStop(0, 'rgba(190,48,44,.95)'); gr.addColorStop(1, 'rgba(190,48,44,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 126, 0, TAU); g.fill(); return c;
}
export function moonArt() {
  const [c, g] = canvas(256, 256); const gr = g.createRadialGradient(128, 128, 60, 128, 128, 126); gr.addColorStop(0, 'rgba(252,248,236,1)'); gr.addColorStop(.6, 'rgba(244,238,222,.95)'); gr.addColorStop(1, 'rgba(244,238,222,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 126, 0, TAU); g.fill();
  g.fillStyle = 'rgba(170,160,146,.25)'; for (const [x, y, r] of [[100, 110, 16], [150, 140, 12], [120, 160, 9]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  return c;
}

// ------------------------------------------------------------ plants (billboards: bottom-centre is the root)
const SEASON_LEAF: Record<Season, string[]> = {
  spring: ['rgba(110,150,90,', 'rgba(150,180,110,'],
  summer: ['rgba(40,78,52,', 'rgba(60,100,64,'],
  autumn: ['rgba(178,52,34,', 'rgba(214,110,40,', 'rgba(150,40,36,'],
  winter: [],
};
function clump(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, cols: string[], n: number, flat = .5) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU, l = r * Math.sqrt(rnd());
    g.fillStyle = cols[Math.floor(rnd() * cols.length)] + (.55 + rnd() * .4) + ')';
    g.beginPath(); g.ellipse(cx + Math.cos(a) * l, cy + Math.sin(a) * l * flat, 5 + rnd() * 9, 2 + rnd() * 3, rr(-.5, .5), 0, TAU); g.fill();
  }
}
function trunk(g: CanvasRenderingContext2D, x: number, y0: number, y1: number, w: number, bend: number, col: string) {
  g.strokeStyle = col; g.lineCap = 'round'; g.lineWidth = w;
  g.beginPath(); g.moveTo(x, y0); g.bezierCurveTo(x - bend, y0 + (y1 - y0) * .35, x + bend * 1.4, y0 + (y1 - y0) * .7, x + bend * .4, y1); g.stroke();
}
function snowCaps(g: CanvasRenderingContext2D, pts: [number, number, number][]) {
  g.fillStyle = 'rgba(250,250,248,.92)'; for (const [x, y, r] of pts) { g.beginPath(); g.ellipse(x, y - r * .25, r * .8, r * .22, 0, 0, TAU); g.fill(); }
}
/** 소나무: a red-barked pine with flat ink needle clouds; snow on the clouds in winter */
export function pineArt(seed: number, season: Season) {
  const [c, g] = canvas(512, 768); srand(seed);
  const x = 256 + rr(-30, 30); trunk(g, x, 768, 160, 18, rr(-40, 40), '#6b3a28');
  g.strokeStyle = 'rgba(40,20,16,.5)'; g.lineWidth = 2; for (let y = 740; y > 200; y -= 18) { g.beginPath(); g.moveTo(x - 6 + rr(-3, 3), y); g.lineTo(x + 6, y - 6); g.stroke(); }
  const pads: [number, number, number][] = [];
  for (let i = 0; i < 6; i++) { const y = 140 + i * 80 + rr(-20, 20), side = i % 2 ? 1 : -1, px = x + side * rr(40, 140) * (i === 0 ? .2 : 1); pads.push([px, y, 70 + rr(0, 40) - i * 4]); g.strokeStyle = '#5b3224'; g.lineWidth = 7; g.beginPath(); g.moveTo(x, y + 40); g.quadraticCurveTo((x + px) / 2, y + 30, px, y + 8); g.stroke(); }
  const cols = season === 'winter' ? ['rgba(30,46,40,', 'rgba(24,34,32,'] : season === 'spring' ? ['rgba(36,66,50,', 'rgba(60,92,64,'] : ['rgba(22,40,32,', 'rgba(36,58,44,'];
  for (const [px, py, r] of pads) clump(g, px, py, r, cols, 160, .32);
  if (season === 'winter') snowCaps(g, pads.map(([a, b, r]) => [a, b - r * .1, r]));
  return c;
}
/** 단풍나무 (and other broadleaf trees): round crowns whose colour follows the season; bare branches in winter */
export function mapleArt(seed: number, season: Season, kind: 'maple' | 'ginkgo' | 'cherry' | 'plum' = 'maple') {
  const [c, g] = canvas(512, 640); srand(seed);
  const x = 256; trunk(g, x, 640, 260, 16, rr(-20, 20), '#3e2c24');
  const br: [number, number][] = [];
  g.strokeStyle = '#3e2c24'; g.lineCap = 'round';
  for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + rr(-1.1, 1.1), l = rr(110, 200), y0 = 330 + rr(-40, 60); const ex = x + Math.cos(a) * l, ey = y0 + Math.sin(a) * l; g.lineWidth = 6; g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x + Math.cos(a) * l * .4 + rr(-20, 20), y0 + Math.sin(a) * l * .6, ex, ey); g.stroke(); br.push([ex, ey]);
    g.lineWidth = 2.5; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex + rr(-40, 40), ey + rr(-50, 10)); g.stroke(); } }
  let cols = SEASON_LEAF[season];
  if (kind === 'ginkgo') cols = season === 'autumn' ? ['rgba(226,176,40,', 'rgba(240,200,70,'] : season === 'winter' ? [] : ['rgba(96,140,70,', 'rgba(126,160,80,'];
  if (kind === 'cherry') cols = season === 'spring' ? ['rgba(240,190,200,', 'rgba(250,215,220,', 'rgba(228,160,176,'] : season === 'autumn' ? ['rgba(170,90,50,', 'rgba(196,130,60,'] : season === 'winter' ? [] : ['rgba(60,96,60,', 'rgba(84,120,70,'];
  if (kind === 'plum') {
    // 매화 blooms on bare wood in late winter and early spring
    if (season === 'winter' || season === 'spring') { const bl = season === 'winter' ? ['#c8323c', '#f4ece6', '#d9566a'] : ['#f6f0ea', '#f2d6dc']; for (const [bx, by] of br) for (let k = 0; k < 26; k++) { g.fillStyle = bl[Math.floor(rnd() * bl.length)]; const px = bx + rr(-50, 50), py = by + rr(-40, 30); for (let q = 0; q < 5; q++) { const a = q / 5 * TAU; g.beginPath(); g.arc(px + Math.cos(a) * 3, py + Math.sin(a) * 3, 2.6, 0, TAU); g.fill(); } } cols = []; }
    else cols = season === 'summer' ? ['rgba(70,104,64,', 'rgba(90,120,70,'] : ['rgba(170,140,70,', 'rgba(140,110,60,'];
  }
  if (cols.length) for (const [bx, by] of br) clump(g, bx, by, 80, cols, 120, .7);
  if (cols.length) clump(g, x, 230, 120, cols, 200, .6);
  if (season === 'winter') { g.fillStyle = 'rgba(250,250,248,.9)'; for (const [bx, by] of br) { g.beginPath(); g.ellipse(bx, by - 3, 14, 4, 0, 0, TAU); g.fill(); } }
  return c;
}
/** 대나무: a few stalks with leaf sprays */
export function bambooArt(seed: number, season: Season) {
  const [c, g] = canvas(256, 1024); srand(seed); g.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const x = 50 + rnd() * 160, w = 7 + rnd() * 6, lean = rr(-30, 30);
    g.strokeStyle = season === 'winter' ? '#3b5a3c' : '#2f5d3a'; g.lineWidth = w;
    let y = 1024; const seg = 90 + rnd() * 40;
    while (y > 90) { const y2 = Math.max(90, y - seg), x1 = x + lean * (1 - y / 1024), x2 = x + lean * (1 - y2 / 1024); g.beginPath(); g.moveTo(x1, y - 3); g.lineTo(x2, y2 + 3); g.stroke(); y = y2; }
    g.fillStyle = 'rgba(30,60,38,.85)';
    for (let k = 0; k < 8; k++) { const ly = 110 + rnd() * 420, lx = x + lean * (1 - ly / 1024), s = rnd() < .5 ? -1 : 1; for (let j = 0; j < 4; j++) { g.beginPath(); g.ellipse(lx + s * (20 + j * 12), ly + j * 8 + rnd() * 8, 18, 3.5, s * (.35 + rnd() * .5), 0, TAU); g.fill(); } }
    if (season === 'winter') { g.fillStyle = 'rgba(250,250,248,.9)'; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(x + lean * .8 + rr(-30, 30), 140 + rnd() * 300, 20, 4, 0, 0, TAU); g.fill(); } }
  }
  return c;
}
/** a grass tuft: thin ink blades, with 억새 plumes in autumn and flowers in spring/summer */
export function grassArt(seed: number, season: Season) {
  const [c, g] = canvas(192, 128); srand(seed); g.lineCap = 'round';
  const C: Record<Season, string[]> = { spring: ['#7f9c6c', '#9ab47e', '#b6c894', '#d6dcae'], summer: ['#64896a', '#82a47c', '#a3bd92', '#c9d5ac'], autumn: ['#b28a56', '#cba56c', '#dfc08a', '#ecd9ae'], winter: ['#a59a82', '#b8ad95', '#cfc6b0', '#e2dccb'] };
  const cols = C[season], n = season === 'winter' ? 26 : 84;
  for (let i = 0; i < n; i++) {
    const q = i / n, x = 96 + (rnd() + rnd() - 1) * 84, mid = 1 - Math.abs(x - 96) / 96, h = (26 + rnd() * 74) * (.35 + mid * .75) * (1 - q * .25), b = (x - 96) * .22 + rr(-10, 10), w = 1.6 + rnd() * 2.2;
    g.fillStyle = cols[Math.min(3, Math.floor(q * 3.2 + rnd() * 1.1))];
    g.beginPath(); g.moveTo(x - w, 128); g.quadraticCurveTo(x + b * .25 - w * .7, 128 - h * .6, x + b, 128 - h); g.quadraticCurveTo(x + b * .25 + w * .7, 128 - h * .55, x + w, 128); g.fill();
  }
  if (season === 'spring' || season === 'summer') {
    const fl = season === 'spring' ? ['#e2849c', '#fbf3e2', '#efc25e'] : ['#8f7fc2', '#fbf3e2', '#dc6a58'];
    if (rnd() < .75) for (let i = 0; i < 5; i++) { const x = 52 + rnd() * 88, y = 34 + rnd() * 44; g.fillStyle = fl[Math.floor(rnd() * 3)]; for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; g.beginPath(); g.arc(x + Math.cos(a) * 3.4, y + Math.sin(a) * 3, 2.7, 0, TAU); g.fill(); } }
  }
  if (season === 'winter') { g.fillStyle = 'rgba(250,250,248,.95)'; g.beginPath(); g.ellipse(96, 124, 60, 8, 0, 0, TAU); g.fill(); }
  return c;
}
/** a low shrub (진달래 in spring) */
export function shrubArt(seed: number, season: Season) {
  const [c, g] = canvas(256, 160); srand(seed);
  const cols = season === 'spring' ? ['rgba(214,96,140,', 'rgba(232,140,170,', 'rgba(70,110,70,'] : season === 'summer' ? ['rgba(40,80,50,', 'rgba(60,100,60,'] : season === 'autumn' ? ['rgba(170,60,40,', 'rgba(120,80,50,'] : ['rgba(90,80,74,'];
  clump(g, 128, 100, 80, cols, season === 'winter' ? 40 : 220, .5);
  if (season === 'winter') { g.fillStyle = 'rgba(250,250,248,.95)'; g.beginPath(); g.ellipse(128, 70, 90, 22, 0, 0, TAU); g.fill(); }
  return c;
}

/** 억새: tall silver grass. Silver-white plumes in autumn, pale ones in the other seasons */
export function silverArt(seed: number, season: Season) {
  const [c, g] = canvas(192, 192); srand(seed); g.lineCap = 'round'; const wind = 16;
  const blade = { spring: ['#86a36f', '#a8bf86', '#c3d09a'], summer: ['#6b8f66', '#8bab78', '#aac28c'], autumn: ['#b08a55', '#c9a66c', '#dcc08c'], winter: ['#b3a68a', '#c7bb9f', '#d8cfb8'] }[season], plume = { spring: ['#d9d2b4', '#ebe5cc'], summer: ['#cfae9c', '#e6cdb8'], autumn: ['#f4efe4', '#fffdf6'], winter: ['#e2d9c4', '#f1ebdc'] }[season];
  for (let i = 0; i < 46; i++) { const x = 96 + (rnd() + rnd() - 1) * 70, h = 50 + rnd() * 70, b = (x - 96) * .35 + wind * .6 + rr(-16, 16), w = 1.5 + rnd() * 1.6; g.fillStyle = blade[Math.floor(rnd() * 3)]; g.beginPath(); g.moveTo(x - w, 192); g.quadraticCurveTo(x + b * .2 - w * .6, 192 - h * .7, x + b, 192 - h); g.quadraticCurveTo(x + b * .2 + w * .6, 192 - h * .62, x + w, 192); g.fill(); }
  const n = season === 'spring' ? 4 : season === 'summer' ? 6 : 10;
  for (let i = 0; i < n; i++) {
    const x = 96 + (i / (n - 1) - .5) * 104 + rr(-8, 8), h = 128 + rnd() * 34, tx = x + (x - 96) * .22 + wind, ty = 192 - h; g.strokeStyle = blade[1]; g.lineWidth = 2; g.beginPath(); g.moveTo(96 + (x - 96) * .55, 192); g.quadraticCurveTo(x, 192 - h * .5, tx, ty + 18); g.stroke();
    for (let k = 0; k < 30; k++) { const q = k / 30, px = tx + q * q * 22, py = ty + 22 - q * 34 + q * q * 12, l = (1 - Math.abs(q - .4)) * 11 + 3; g.strokeStyle = plume[k % 2]; g.lineWidth = 2.1; g.beginPath(); g.moveTo(px, py); g.lineTo(px + (k % 3 - .6) * l * .55 + 3, py + l * .9); g.stroke(); }
  }
  return c;
}
/** a length of clipped tea hedge: new leaves in spring, small white flowers in autumn, snow in winter */
export function teaArt(seed: number, season: Season) {
  const [c, g] = canvas(256, 144); srand(seed); const dark = season === 'winter' ? ['#3d5a45', '#4a6a50'] : ['#3f6b47', '#4d7d50'], mid = ['#5f9158', '#6fa263'], tip = { spring: '#b9d77c', summer: '#8fbb68', autumn: '#8aa85e', winter: '#7d9a72' }[season];
  const top = (x: number) => 40 + 46 * Math.pow(Math.abs((x - 128) / 128), 3.2) + 3 * Math.sin(x * .09);
  const leaf = (x: number, y: number, col: string) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, 5 + rnd() * 4, 2.6 + rnd() * 1.8, rr(-.9, .9), 0, TAU); g.fill(); };
  g.fillStyle = dark[0]; g.beginPath(); g.moveTo(10, 144); for (let x = 10; x <= 246; x += 6) g.lineTo(x, top(x) + 4); g.lineTo(246, 144); g.fill();
  for (let i = 0; i < 520; i++) { const x = 8 + rnd() * 240, t = rnd(), y = top(x) + t * (140 - top(x)); leaf(x, y, t < .16 ? (rnd() < .6 ? tip : mid[1]) : t < .5 ? mid[i % 2] : dark[i % 2]); }
  if (season === 'autumn') for (let i = 0; i < 9; i++) { const x = 30 + rnd() * 196, y = top(x) + 12 + rnd() * 40; g.fillStyle = '#fbf8ee'; for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; g.beginPath(); g.arc(x + Math.cos(a) * 3.6, y + Math.sin(a) * 3.2, 3.1, 0, TAU); g.fill(); } g.fillStyle = '#e6b93e'; g.beginPath(); g.arc(x, y, 2.2, 0, TAU); g.fill(); }
  if (season === 'winter') { g.fillStyle = 'rgba(250,250,248,.95)'; g.beginPath(); g.moveTo(16, 92); for (let x = 16; x <= 240; x += 6) g.lineTo(x, top(x) - 2); for (let x = 240; x >= 16; x -= 12) g.lineTo(x, top(x) + 12 + 7 * Math.sin(x * .13)); g.fill(); }
  return c;
}

// ------------------------------------------------------------ particle sprites
export function petalArt() { const [c, g] = canvas(64, 64); g.fillStyle = '#f4c6cf'; g.beginPath(); g.ellipse(32, 32, 22, 13, .4, 0, TAU); g.fill(); g.fillStyle = '#e79aab'; g.beginPath(); g.ellipse(26, 30, 7, 4, .4, 0, TAU); g.fill(); return c; }
export function leafArt() {
  const [c, g] = canvas(64, 64); g.translate(32, 32); g.fillStyle = '#c4402a';
  g.beginPath(); for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k - 2) * .62; g.lineTo(Math.cos(a) * 26, Math.sin(a) * 26); g.lineTo(Math.cos(a + .31) * 9, Math.sin(a + .31) * 9); } g.closePath(); g.fill();
  return c;
}
export function snowArt() { const [c, g] = canvas(64, 64); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.5, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c; }
export function rainArt() { const [c, g] = canvas(16, 64); const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(70,80,96,0)'); gr.addColorStop(1, 'rgba(96,108,122,.42)'); g.fillStyle = gr; g.fillRect(7, 0, 1.6, 64); return c; }
/** ripples drawn as ink rings for streams and the pond */
export function waterArt() {
  const [c, g] = canvas(512, 512); srand(21);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 512);
  g.lineCap = 'round';
  for (let i = 0; i < 120; i++) { const x = rnd() * 512, y = rnd() * 512, l = 20 + rnd() * 70; g.strokeStyle = `rgba(40,60,70,${.12 + rnd() * .2})`; g.lineWidth = 1.5 + rnd() * 2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 4 - rnd() * 4, x + l, y); g.stroke(); }
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(255,255,255,.9)`; const x = rnd() * 512, y = rnd() * 512; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 10 + rnd() * 20, y); g.stroke(); }
  return c;
}

// ------------------------------------------------------------ rock, thatch, falling water
/** 기암 surface: pale wash with 피마준 / 부벽준 strokes running down the face, darker toward the top of the texture */
export function rockArt(seed: number) {
  const [c, g] = canvas(512, 1024); srand(seed);
  const gr = g.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, '#8d8f8a'); gr.addColorStop(.5, '#b9b6ac'); gr.addColorStop(1, '#e2dccd');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 1024);
  g.lineCap = 'round';
  for (let i = 0; i < 520; i++) {
    const x = rnd() * 512, y = rnd() * 1024, l = 30 + rnd() * 120, a = (y / 1024);
    g.strokeStyle = `rgba(26,24,28,${(.08 + rnd() * .22) * (1.2 - a * .8)})`; g.lineWidth = 1 + rnd() * (rnd() < .15 ? 9 : 3);
    g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + rr(-10, 10), y + l * .3, x + rr(-14, 14), y + l * .7, x + rr(-8, 8), y + l); g.stroke();
  }
  // 태점: moss dots
  for (let i = 0; i < 260; i++) { const y = rnd() * 600; g.fillStyle = `rgba(24,40,32,${.3 + rnd() * .5})`; g.beginPath(); g.ellipse(rnd() * 512, y, 3 + rnd() * 5, 2 + rnd() * 2, 0, 0, TAU); g.fill(); }
  return c;
}
/** 초가: straw thatch, combed in rows */
export function thatchArt() {
  const [c, g] = canvas(256, 256); srand(17);
  g.fillStyle = '#b59a68'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { const x = rnd() * 256, y = rnd() * 256; g.strokeStyle = `rgba(${rnd() < .5 ? '80,62,36' : '220,200,150'},${.25 + rnd() * .3})`; g.lineWidth = 1 + rnd(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rr(-2, 2), y + 10 + rnd() * 20); g.stroke(); }
  g.strokeStyle = 'rgba(60,46,28,.5)'; g.lineWidth = 2; for (let y = 0; y < 256; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y + 4); g.stroke(); }
  return c;
}
/** falling water: long white threads on transparent, scrolled down in the shader */
export function fallArt() {
  const [c, g] = canvas(256, 512); srand(23); g.lineCap = 'round';
  for (let i = 0; i < 140; i++) { const x = rnd() * 256, y = rnd() * 512, l = 40 + rnd() * 200; g.strokeStyle = `rgba(255,255,255,${.25 + rnd() * .6})`; g.lineWidth = 1 + rnd() * 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rr(-2, 2), y + l); g.stroke(); g.beginPath(); g.moveTo(x, y - 512); g.lineTo(x, y - 512 + l); g.stroke(); }
  for (let i = 0; i < 40; i++) { const x = rnd() * 256, y = rnd() * 512; g.strokeStyle = 'rgba(60,70,80,.25)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 30 + rnd() * 60); g.stroke(); }
  return c;
}

/** dense seasonal flowers for the flower hill (a) and the far meadow (b) */
export function flowerArt(seed: number, kind: 'a' | 'b', season: Season) {
  const [c, g] = canvas(128, 128); srand(seed); g.lineCap = 'round';
  const stems = (n: number, col: string, hmin: number, hmax: number) => { const tops: [number, number][] = []; for (let i = 0; i < n; i++) { const x = 16 + rnd() * 96, h = hmin + rnd() * (hmax - hmin), b = rr(-12, 12); g.strokeStyle = col; g.lineWidth = 1.4 + rnd(); g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + b * .3, 128 - h * .6, x + b, 128 - h); g.stroke(); tops.push([x + b, 128 - h]); } return tops; };
  const petals = (x: number, y: number, n: number, r: number, col: string, pr = r * .55) => { g.fillStyle = col; for (let k = 0; k < n; k++) { const a = k / n * TAU + seed; g.beginPath(); g.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, pr, pr * .6, a, 0, TAU); g.fill(); } };
  if (kind === 'a') {
    if (season === 'spring') { // 진달래: magenta clusters on twiggy shrubs
      stems(10, 'rgba(70,50,40,.8)', 30, 70).forEach(([x, y]) => { for (let k = 0; k < 4; k++) petals(x + rr(-8, 8), y + rr(-6, 10), 5, 4, ['#d0457a', '#e0709a', '#c33a6e'][k % 3]); });
    } else if (season === 'summer') { // 수국 and 원추리
      stems(9, 'rgba(50,90,56,.9)', 20, 60).forEach(([x, y], i) => { if (i % 3 === 0) { petals(x, y, 6, 4, '#e8742e', 3.5); } else { for (let k = 0; k < 14; k++) petals(x + rr(-9, 9), y + rr(-7, 7), 4, 2.2, ['#6f7fc4', '#9a86c8', '#7aa2d6'][k % 3], 2); } });
    } else if (season === 'autumn') { // 코스모스 swaying on thin stems
      stems(16, 'rgba(70,110,60,.85)', 40, 100).forEach(([x, y]) => { petals(x, y, 8, 5, ['#e98bb0', '#f4eef0', '#c8407a'][Math.floor(rnd() * 3)], 3.4); g.fillStyle = '#e0b030'; g.beginPath(); g.arc(x, y, 2.4, 0, TAU); g.fill(); });
    } else { stems(10, 'rgba(110,96,80,.8)', 30, 70); g.fillStyle = 'rgba(250,250,248,.95)'; g.beginPath(); g.ellipse(64, 124, 50, 9, 0, 0, TAU); g.fill(); }
  } else {
    if (season === 'spring') { // 유채: yellow heads on green stalks
      stems(16, 'rgba(70,120,60,.9)', 40, 90).forEach(([x, y]) => { for (let k = 0; k < 6; k++) petals(x + rr(-4, 4), y + rr(-4, 8), 4, 2, ['#f0c828', '#e6b820', '#f6dc4a'][k % 3], 1.8); });
    } else if (season === 'summer') { // 메밀꽃: white froth on red stems
      stems(16, 'rgba(150,70,60,.8)', 30, 70).forEach(([x, y]) => { for (let k = 0; k < 8; k++) { g.fillStyle = k % 4 ? '#f6f2ea' : '#f0d8dc'; g.beginPath(); g.arc(x + rr(-7, 7), y + rr(-5, 6), 2.6, 0, TAU); g.fill(); } });
    } else { // 억새: silver plumes, snow-capped in winter
      stems(14, season === 'winter' ? 'rgba(140,128,110,.85)' : 'rgba(160,140,90,.9)', 60, 110).forEach(([x, y]) => { g.strokeStyle = 'rgba(238,232,218,.95)'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y + 14); g.quadraticCurveTo(x + 6, y - 4, x + 14, y - 6); g.stroke(); });
      if (season === 'winter') { g.fillStyle = 'rgba(250,250,248,.95)'; g.beginPath(); g.ellipse(64, 124, 50, 9, 0, 0, TAU); g.fill(); }
    }
  }
  return c;
}
/** 연꽃: a lotus in the shallows (leaves in spring, flowers in summer, seed heads in autumn, nothing in winter) */
export function lotusArt(seed: number, season: Season) {
  const [c, g] = canvas(128, 128); srand(seed);
  if (season === 'winter') return c;
  const leafC = season === 'autumn' ? '#7a6a3a' : '#3f6e4a';
  for (let i = 0; i < 3; i++) { const x = 24 + rnd() * 80, y = 80 + rnd() * 30; g.strokeStyle = leafC; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 128); g.lineTo(x + rr(-6, 6), y); g.stroke(); g.fillStyle = leafC; g.beginPath(); g.ellipse(x, y, 22, 7, rr(-.2, .2), 0, TAU); g.fill(); }
  if (season === 'summer') { const x = 64 + rr(-14, 14), y = 46; g.strokeStyle = '#3f6e4a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 128); g.lineTo(x, y); g.stroke(); for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * .32; g.fillStyle = k % 2 ? '#f2b8c8' : '#e48aa6'; g.beginPath(); g.ellipse(x + Math.cos(a) * 9, y + Math.sin(a) * 9, 5, 12, a + Math.PI / 2, 0, TAU); g.fill(); } }
  if (season === 'autumn') { const x = 60, y = 50; g.strokeStyle = '#6a5a3a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + 6, 90, x + 4, y); g.stroke(); g.fillStyle = '#6a5a3a'; g.beginPath(); g.ellipse(x + 4, y, 9, 6, 0, 0, TAU); g.fill(); }
  return c;
}

/** ink-wash hills as in 잔영's backdrops: soft dark washes that fade downward, with short vertical brush marks on the ridges */
export function inkHillsArt(seed: number, alpha: number, w = 4096, h = 512) {
  const [c, g] = canvas(w, h, .5); srand(seed);
  const pts: [number, number][] = [];
  for (let x = 0; x <= w; x += 8) {
    const t = x / w * TAU; let y = Math.sin(t * 3 + seed) * .55 + Math.sin(t * 7 + seed * 1.7) * .28 + Math.sin(t * 15 + seed * 3.1) * .12 + Math.sin(t * 31 + seed) * .05;
    y = Math.pow(Math.abs(y), .8) * Math.sign(y); pts.push([x, h * .58 - y * h * .3]);
  }
  for (let p = 0; p < 4; p++) {
    g.beginPath(); g.moveTo(0, h); pts.forEach(([x, y]) => g.lineTo(x, y + p * 6)); g.lineTo(w, h); g.closePath();
    const gr = g.createLinearGradient(0, h * .15, 0, h); gr.addColorStop(0, `rgba(18,16,22,${alpha * (p ? .35 : .6)})`); gr.addColorStop(.5, `rgba(30,28,36,${alpha * .28})`); gr.addColorStop(1, 'rgba(30,28,36,0)');
    g.fillStyle = gr; g.fill();
  }
  g.strokeStyle = `rgba(18,16,22,${alpha * .5})`; g.lineWidth = 2;
  for (let i = 0; i < pts.length; i += 3) { const [x, y] = pts[i]; if (rnd() < .5) continue; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 20, y + 20 + rnd() * 70); g.stroke(); }
  return c;
}
