// The 2.5D stage: an ink-wash diorama. Every set piece is a painted paper cutout standing at its own depth,
// on a paper ground, with paper-coloured mist swallowing what is far away — so when the camera swings,
// the layers slide past each other like the flats of a puppet theatre.
import * as THREE from 'three';
import { TAU, srand, rnd } from './draw';

const PAPER = 0xebe3d1;
type Card = { mesh: THREE.Mesh; follow?: number; off?: number };

const texCache = new WeakMap<HTMLCanvasElement, THREE.Texture>();
function tex(c: HTMLCanvasElement, repeat = false) {
  if (!repeat && texCache.has(c)) return texCache.get(c)!;
  const t = new THREE.CanvasTexture(c); if (!repeat) texCache.set(c, t); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };

/** A paper cutout: width/height in metres, standing with its bottom edge on y = base. */
function card(scene: THREE.Scene, c: HTMLCanvasElement, w: number, h: number, x: number, base: number, z: number, o: { fog?: boolean; order?: number; opacity?: number } = {}) {
  const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2, 0);
  const mat = new THREE.MeshBasicMaterial({ map: tex(c), transparent: true, depthWrite: false, fog: o.fog !== false, opacity: o.opacity ?? 1 });
  const m = new THREE.Mesh(geo, mat); m.position.set(x, base, z); m.renderOrder = o.order ?? Math.round(z); scene.add(m); return m;
}

// ------------------------------------------------------------ painted pieces
function hillsArt(seed: number, alpha: number) {
  const [c, g] = canvas(2048, 512); srand(seed);
  const pts: [number, number][] = [];
  for (let x = 0; x <= 2048; x += 8) {
    const t = x / 2048 * TAU; let y = Math.sin(t * 2 + seed) * .55 + Math.sin(t * 4.6 + seed * 1.7) * .28 + Math.sin(t * 10 + seed * 3.1) * .12 + Math.sin(t * 22 + seed) * .05;
    y = Math.pow(Math.abs(y), .8) * Math.sign(y); pts.push([x, 300 - y * 170]);
  }
  for (let p = 0; p < 4; p++) {
    g.beginPath(); g.moveTo(0, 512); pts.forEach(([x, y]) => g.lineTo(x, y + p * 6)); g.lineTo(2048, 512); g.closePath();
    const gr = g.createLinearGradient(0, 80, 0, 512); gr.addColorStop(0, `rgba(18,16,22,${alpha * (p ? .35 : .6)})`); gr.addColorStop(.5, `rgba(30,28,36,${alpha * .3})`); gr.addColorStop(1, 'rgba(30,28,36,0)');
    g.fillStyle = gr; g.fill();
  }
  g.strokeStyle = `rgba(18,16,22,${alpha * .5})`; g.lineWidth = 2;
  for (let i = 0; i < pts.length; i += 3) { const [x, y] = pts[i]; if (rnd() < .5) continue; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 20, y + 20 + rnd() * 70); g.stroke(); }
  return c;
}
function hanokArt(seed: number, two: boolean) {
  const [c, g] = canvas(512, 384); srand(seed);
  const x = 256, base = 384, bw = 300 + rnd() * 80, bh = two ? 110 : 120;
  g.fillStyle = '#3a3542'; g.fillRect(x - bw / 2, base - bh, bw, bh);
  g.fillStyle = 'rgba(235,227,209,.55)'; for (let i = 1; i < 4; i++) g.fillRect(x - bw / 2 + bw * i / 4 - bw * .055, base - bh * .78, bw * .1, bh * .52);
  g.strokeStyle = 'rgba(58,53,66,.9)'; g.lineWidth = 2; for (let i = 1; i < 4; i++) { const wx = x - bw / 2 + bw * i / 4 - bw * .055; g.strokeRect(wx, base - bh * .78, bw * .1, bh * .52); g.beginPath(); g.moveTo(wx + bw * .05, base - bh * .78); g.lineTo(wx + bw * .05, base - bh * .26); g.stroke(); }
  g.fillStyle = '#24202a';
  for (const px of [-.5, -.25, 0, .25, .5]) g.fillRect(x + bw * px - 5, base - bh, 10, bh);
  const roof = (ry: number, rw: number, rh: number) => {
    g.fillStyle = '#1d1a22'; g.beginPath();
    g.moveTo(x - rw * .62, ry - rh * .55); g.quadraticCurveTo(x - rw * .45, ry + rh * .05, x - rw * .2, ry); g.lineTo(x + rw * .2, ry); g.quadraticCurveTo(x + rw * .45, ry + rh * .05, x + rw * .62, ry - rh * .55);
    g.quadraticCurveTo(x + rw * .4, ry - rh * .35, x + rw * .3, ry - rh); g.lineTo(x - rw * .3, ry - rh); g.quadraticCurveTo(x - rw * .4, ry - rh * .35, x - rw * .62, ry - rh * .55); g.fill();
    g.fillRect(x - rw * .34, ry - rh * 1.12, rw * .68, rh * .16);
    g.strokeStyle = 'rgba(235,227,209,.18)'; g.lineWidth = 2; for (let i = -6; i <= 6; i++) { g.beginPath(); g.moveTo(x + i * rw * .045, ry - rh * .95); g.lineTo(x + i * rw * .075, ry - rh * .05); g.stroke(); }
  };
  if (two) { g.fillStyle = '#3a3542'; g.fillRect(x - bw * .3, base - bh * 2.05, bw * .6, bh * .9); roof(base - bh * 2.0, bw * .95, bh * .55); }
  roof(base - bh, bw * 1.25, bh * .7);
  // a paper lantern under the eaves
  if (rnd() < .6) { const lx = x + bw * (rnd() - .5) * .7, ly = base - bh * .62; const gr = g.createRadialGradient(lx, ly, 0, lx, ly, 46); gr.addColorStop(0, 'rgba(230,80,50,.55)'); gr.addColorStop(1, 'rgba(230,80,50,0)'); g.fillStyle = gr; g.beginPath(); g.arc(lx, ly, 46, 0, TAU); g.fill(); g.fillStyle = '#be2e28'; g.beginPath(); g.ellipse(lx, ly, 11, 15, 0, 0, TAU); g.fill(); g.fillStyle = '#1d1a22'; g.fillRect(lx - 7, ly - 18, 14, 4); g.fillRect(lx - 7, ly + 14, 14, 4); }
  return c;
}
function wallArt() {
  const [c, g] = canvas(1024, 96); srand(3);
  g.fillStyle = '#3a3542'; g.fillRect(0, 34, 1024, 62);
  g.fillStyle = '#1d1a22'; g.beginPath(); g.moveTo(0, 40); for (let x = 0; x <= 1024; x += 64) { g.quadraticCurveTo(x + 32, 18, x + 64, 40); } g.lineTo(1024, 46); g.lineTo(0, 46); g.fill();
  g.strokeStyle = 'rgba(235,227,209,.22)'; g.lineWidth = 2; for (let y = 56; y < 96; y += 14) { g.beginPath(); for (let x = (y / 14 % 2) * 30; x < 1024; x += 60) { g.moveTo(x, y); g.lineTo(x + 52, y); } g.stroke(); }
  return c;
}
function pineArt(seed: number) {
  const [c, g] = canvas(512, 512); srand(seed);
  g.translate(256, 512); g.scale(1.9, 1.9); g.strokeStyle = '#5a3426'; g.lineCap = 'round';
  g.lineWidth = 7; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-6, -40, 18, -70, 4, -120); g.stroke();
  g.lineWidth = 4; for (const [a, b, c2, d] of [[0, -60, -50, -78], [6, -90, 48, -110], [3, -112, -30, -132]]) { g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo((a + c2) / 2, b - 20, c2, d); g.stroke(); }
  g.fillStyle = 'rgba(18,16,22,.85)';
  for (const [cx, cy, r] of [[-50, -80, 34], [48, -112, 30], [-30, -134, 26], [6, -126, 24]]) for (let i = 0; i < 28; i++) { const a = -Math.PI * rnd(), l = r * (.4 + rnd() * .7); g.beginPath(); g.ellipse(cx + Math.cos(a) * l, cy + Math.sin(a) * l * .45, 6 + rnd() * 6, 2.2, (rnd() - .5) * .3, 0, TAU); g.fill(); }
  return c;
}
function gateArt() {
  const [c, g] = canvas(512, 512); g.translate(256, 512); g.scale(3.3, 3.3);
  g.fillStyle = '#9a2a2a'; g.fillRect(-46, -120, 6, 120); g.fillRect(40, -120, 6, 120);
  g.fillRect(-56, -118, 112, 6); g.fillRect(-50, -100, 100, 4);
  for (let i = -40; i <= 40; i += 8) g.fillRect(i - 1, -136, 2, 36);
  g.beginPath(); g.arc(0, -126, 7, 0, TAU); g.fill();
  g.fillStyle = '#1d1a22'; g.fillRect(-48, -4, 10, 4); g.fillRect(38, -4, 10, 4);
  return c;
}
function reedsArt(seed: number) {
  const [c, g] = canvas(384, 192); srand(seed); g.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const x = 40 + rnd() * 300, h = 70 + rnd() * 110, bend = (rnd() - .4) * 60; g.strokeStyle = `rgba(18,16,22,${.55 + rnd() * .4})`; g.lineWidth = 2 + rnd() * 3;
    g.beginPath(); g.moveTo(x, 192); g.quadraticCurveTo(x + bend * .3, 192 - h * .6, x + bend, 192 - h); g.stroke();
  }
  for (let i = 0; i < 5; i++) { const x = 60 + rnd() * 260, y = 30 + rnd() * 60; g.fillStyle = 'rgba(18,16,22,.7)'; g.beginPath(); g.ellipse(x, y, 4, 13, (rnd() - .5) * .8, 0, TAU); g.fill(); }
  return c;
}
function stoneLanternArt() {
  const [c, g] = canvas(256, 384); g.translate(128, 384); g.fillStyle = '#24202a';
  g.fillRect(-16, -150, 32, 150); g.fillRect(-44, -12, 88, 12);
  g.beginPath(); g.moveTo(-60, -230); g.lineTo(60, -230); g.lineTo(42, -255); g.lineTo(-42, -255); g.fill();
  g.fillRect(-40, -228, 80, 64); g.fillRect(-52, -168, 104, 18);
  g.fillStyle = '#e8a060'; g.fillRect(-18, -214, 36, 36);
  g.fillStyle = '#24202a'; g.beginPath(); g.arc(0, -266, 13, 0, TAU); g.fill();
  return c;
}
function groundArt() {
  const [c, g] = canvas(1024, 1024); srand(9);
  g.fillStyle = '#e6ddc9'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 160; i++) {
    const y = rnd() * 1024, x = rnd() * 1024, l = 60 + rnd() * 320; g.strokeStyle = `rgba(40,34,44,${.03 + rnd() * .07})`; g.lineWidth = 1 + rnd() * 5;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (rnd() - .5) * 6); g.stroke();
  }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(40,34,44,${rnd() * .12})`; g.fillRect(rnd() * 1024, rnd() * 1024, 2, 2); }
  return c;
}
function sunArt() {
  const [c, g] = canvas(256, 256); const gr = g.createRadialGradient(128, 128, 80, 128, 128, 126); gr.addColorStop(0, 'rgba(179,38,43,.9)'); gr.addColorStop(1, 'rgba(179,38,43,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 126, 0, TAU); g.fill(); return c;
}
function shadowArt() {
  const [c, g] = canvas(64, 64); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(27,24,32,.42)'); gr.addColorStop(1, 'rgba(27,24,32,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
}

function bambooArt(seed: number, n: number) {
  const [c, g] = canvas(384, 1536); srand(seed); g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = 60 + rnd() * 260, w = 9 + rnd() * 9, lean = (rnd() - .5) * 40, a = .75 + rnd() * .25;
    g.strokeStyle = `rgba(22,20,28,${a})`; g.lineWidth = w;
    let y = 1536; const seg = 110 + rnd() * 60;
    while (y > 120) { const y2 = Math.max(120, y - seg), x1 = x + lean * (1 - y / 1536), x2 = x + lean * (1 - y2 / 1536); g.beginPath(); g.moveTo(x1, y - 4); g.lineTo(x2, y2 + 4); g.stroke(); y = y2; }
    // leaf sprays near the top
    g.fillStyle = `rgba(22,20,28,${a * .9})`;
    for (let k = 0; k < 9; k++) { const ly = 160 + rnd() * 520, lx = x + lean * (1 - ly / 1536), s = rnd() < .5 ? -1 : 1; for (let j = 0; j < 4; j++) { g.beginPath(); g.ellipse(lx + s * (24 + j * 15), ly + j * 10 + rnd() * 10, 22, 4.2, s * (.35 + rnd() * .5), 0, TAU); g.fill(); } }
  }
  return c;
}
function cairnArt() {
  const [c, g] = canvas(384, 384); srand(41); g.translate(192, 384);
  let y = 0, w = 120; g.fillStyle = '#2a2630';
  while (w > 18) { const h = 22 + rnd() * 10; g.beginPath(); g.ellipse((rnd() - .5) * 10, y - h / 2, w / 2, h / 2, 0, 0, TAU); g.fill(); y -= h * .8; w *= .8; }
  // 오방색 cloth strips tied to a rope
  g.strokeStyle = '#2a2630'; g.lineWidth = 2; g.beginPath(); g.moveTo(-170, -230); g.quadraticCurveTo(0, -180, 170, -240); g.stroke();
  const cols = ['#b3262b', '#d9a640', '#2f6fb0', '#ece3cf', '#2f7a52'];
  for (let i = 0; i < 9; i++) { const x = -150 + i * 37, yy = -224 + Math.abs(i - 4) * -4 + 22; g.fillStyle = cols[i % 5]; g.fillRect(x, yy, 9, 40 + rnd() * 20); }
  return c;
}

type Look = { fog: number; near: number; far: number; tint: number; tintA: number; sun: 'sun' | 'moon' | 'none' | 'dusk'; rain: boolean };
const LOOKS: Record<string, Look> = {
  clear: { fog: 0xebe3d1, near: 9, far: 85, tint: 0xebe3d1, tintA: 0, sun: 'sun', rain: false },
  dusk: { fog: 0xe6d0b6, near: 8, far: 75, tint: 0xd9924f, tintA: .14, sun: 'dusk', rain: false },
  rain: { fog: 0xd6d3cc, near: 5, far: 52, tint: 0x8a8f99, tintA: .22, sun: 'none', rain: true },
  moon: { fog: 0xc9c4b8, near: 7, far: 68, tint: 0x262b42, tintA: .34, sun: 'moon', rain: false },
  mist: { fog: 0xebe3d1, near: 2.5, far: 36, tint: 0xebe3d1, tintA: 0, sun: 'sun', rain: false },
  hell: { fog: 0x5a3434, near: 6, far: 58, tint: 0x3a1015, tintA: .5, sun: 'moon', rain: false },
};
function moonArt() {
  const [c, g] = canvas(256, 256); const gr = g.createRadialGradient(128, 128, 60, 128, 128, 126); gr.addColorStop(0, 'rgba(250,246,234,1)'); gr.addColorStop(.62, 'rgba(240,234,220,.95)'); gr.addColorStop(1, 'rgba(240,234,220,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 126, 0, TAU); g.fill();
  g.fillStyle = 'rgba(160,152,140,.25)'; for (const [x, y, r] of [[100, 110, 16], [150, 140, 12], [120, 160, 9]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  return c;
}

// ------------------------------------------------------------ Korean set pieces (일월오봉도 peaks, hanok, 성문, 장승, 솟대, 장독대)
/** Blue-green 청록 peaks in the manner of 일월오봉도: rounded summits, ink contours, short texture strokes, cloud bands. */
function peaksArt(seed: number, n: number, top: string, bot: string, alpha: number, cloud: boolean) {
  const [c, g] = canvas(2048, 640); srand(seed);
  const peaks: [number, number, number][] = [];
  for (let i = 0; i < n; i++) peaks.push([(i + .5) / n * 2048 + (rnd() - .5) * 120, 120 + rnd() * 160, 260 + rnd() * 160]);
  peaks.sort((a, b) => b[1] - a[1]);  // far (short) first, tall ones overlap them
  for (const [px, py, hw] of peaks.slice().reverse()) {
    const gr = g.createLinearGradient(0, py, 0, 640); gr.addColorStop(0, top); gr.addColorStop(.75, bot); gr.addColorStop(1, 'rgba(235,227,209,0)');
    g.globalAlpha = alpha; g.fillStyle = gr; g.beginPath(); g.moveTo(px - hw, 640);
    g.bezierCurveTo(px - hw * .55, 640 - (640 - py) * .5, px - hw * .3, py + 10, px, py); g.bezierCurveTo(px + hw * .3, py + 10, px + hw * .55, 640 - (640 - py) * .5, px + hw, 640); g.closePath(); g.fill();
    g.globalAlpha = alpha * .7; g.strokeStyle = 'rgba(20,40,38,.6)'; g.lineWidth = 2.4; g.stroke();
    g.lineWidth = 1.6; g.strokeStyle = 'rgba(20,40,38,.35)';
    for (let k = 0; k < 26; k++) { const u = rnd(), x = px + (u - .5) * hw * 1.3, y = py + 40 + rnd() * (640 - py) * .5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 8, y + 14 + rnd() * 26); g.stroke(); }
  }
  if (cloud) { g.globalAlpha = .85; g.fillStyle = 'rgba(244,240,230,.9)'; for (let i = 0; i < 7; i++) { const y = 380 + rnd() * 160, x = rnd() * 2048, w = 200 + rnd() * 300; g.beginPath(); g.ellipse(x, y, w, 16 + rnd() * 12, 0, 0, TAU); g.fill(); } }
  g.globalAlpha = 1; return c;
}
/** 한옥: white plaster walls between timber posts, lattice doors, a stone base, grey tiles with a white ridge, 단청 under the eaves, a 청사초롱. */
function hanokKArt(seed: number, two: boolean) {
  const [c, g] = canvas(512, 384); srand(seed);
  const x = 256, base = 372, bw = 290 + rnd() * 80, bh = 104;
  g.fillStyle = '#7d7a76'; g.fillRect(x - bw / 2 - 14, base - 4, bw + 28, 16); g.strokeStyle = 'rgba(40,36,40,.5)'; g.lineWidth = 1.5; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(x - bw / 2 - 14 + i * (bw + 28) / 8, base - 4); g.lineTo(x - bw / 2 - 14 + i * (bw + 28) / 8, base + 12); g.stroke(); }
  g.fillStyle = '#ece6d8'; g.fillRect(x - bw / 2, base - bh, bw, bh - 4);
  const bays = 4;
  for (let i = 0; i < bays; i++) {
    const bx = x - bw / 2 + bw * i / bays, w = bw / bays;
    if (i % 2 === 0 || rnd() < .5) { // 띠살문 lattice door
      g.fillStyle = '#f4efe3'; g.fillRect(bx + 8, base - bh + 14, w - 16, bh - 26);
      g.strokeStyle = '#6a4a34'; g.lineWidth = 2; g.strokeRect(bx + 8, base - bh + 14, w - 16, bh - 26);
      g.lineWidth = 1; for (let k = bx + 13; k < bx + w - 10; k += 6) { g.beginPath(); g.moveTo(k, base - bh + 16); g.lineTo(k, base - 14); g.stroke(); }
      for (const yy of [base - bh + 34, base - 40]) { g.beginPath(); g.moveTo(bx + 8, yy); g.lineTo(bx + w - 8, yy); g.stroke(); }
    }
  }
  g.fillStyle = '#4b3527'; for (let i = 0; i <= bays; i++) g.fillRect(x - bw / 2 + bw * i / bays - 5, base - bh, 10, bh);
  g.fillRect(x - bw / 2, base - bh, bw, 8);
  const roof = (ry: number, rw: number, rh: number) => {
    // 단청 band under the eaves
    const db = 10; g.fillStyle = '#2e7a63'; g.fillRect(x - rw * .42, ry - 2, rw * .84, db);
    for (let k = x - rw * .42 + 6; k < x + rw * .42; k += 18) { g.fillStyle = '#b23a2e'; g.fillRect(k, ry, 6, db - 4); g.fillStyle = '#f2ead6'; g.beginPath(); g.arc(k + 12, ry + db / 2 - 1, 2.2, 0, TAU); g.fill(); }
    g.fillStyle = '#3a3d45'; g.beginPath();
    g.moveTo(x - rw * .6, ry - rh * .42); g.quadraticCurveTo(x - rw * .44, ry + rh * .04, x - rw * .2, ry - 2); g.lineTo(x + rw * .2, ry - 2); g.quadraticCurveTo(x + rw * .44, ry + rh * .04, x + rw * .6, ry - rh * .42);
    g.quadraticCurveTo(x + rw * .42, ry - rh * .38, x + rw * .32, ry - rh); g.lineTo(x - rw * .32, ry - rh); g.quadraticCurveTo(x - rw * .42, ry - rh * .38, x - rw * .6, ry - rh * .42); g.fill();
    g.strokeStyle = 'rgba(200,204,214,.28)'; g.lineWidth = 2; for (let i = -9; i <= 9; i++) { g.beginPath(); g.moveTo(x + i * rw * .033, ry - rh * .96); g.lineTo(x + i * rw * .052, ry - 6); g.stroke(); }
    g.fillStyle = '#e4ded0'; g.fillRect(x - rw * .33, ry - rh * 1.06, rw * .66, rh * .09);   // 용마루, white mortar ridge
    g.fillStyle = '#3a3d45'; g.fillRect(x - rw * .34, ry - rh * 1.14, rw * .68, rh * .08);
    g.fillStyle = '#e4ded0'; for (const sx of [-1, 1]) { g.beginPath(); g.arc(x + sx * rw * .58, ry - rh * .44, 4, 0, TAU); g.fill(); }
  };
  if (two) { g.fillStyle = '#ece6d8'; g.fillRect(x - bw * .3, base - bh * 2, bw * .6, bh * .82); g.fillStyle = '#4b3527'; g.fillRect(x - bw * .3, base - bh * 2, 8, bh * .82); g.fillRect(x + bw * .3 - 8, base - bh * 2, 8, bh * .82); roof(base - bh * 1.98, bw * .95, bh * .5); }
  roof(base - bh, bw * 1.25, bh * .66);
  if (rnd() < .65) { // 청사초롱
    const lx = x + bw * (rnd() - .5) * .6, ly = base - bh * .52;
    const gr = g.createRadialGradient(lx, ly, 0, lx, ly, 44); gr.addColorStop(0, 'rgba(240,150,90,.45)'); gr.addColorStop(1, 'rgba(240,150,90,0)'); g.fillStyle = gr; g.beginPath(); g.arc(lx, ly, 44, 0, TAU); g.fill();
    g.fillStyle = '#2f4f9a'; g.fillRect(lx - 10, ly - 16, 20, 7); g.fillRect(lx - 10, ly + 9, 20, 7);
    g.fillStyle = '#c23b33'; g.fillRect(lx - 11, ly - 9, 22, 18); g.fillStyle = 'rgba(255,220,170,.5)'; g.fillRect(lx - 4, ly - 9, 8, 18);
    g.fillStyle = '#c23b33'; g.fillRect(lx - 1, ly + 16, 2, 10);
  }
  return c;
}
/** 돌담: a rubble stone wall with a tiled cap. */
function stoneWallArt() {
  const [c, g] = canvas(1024, 120); srand(3);
  g.fillStyle = '#9a958c'; g.fillRect(0, 34, 1024, 86);
  for (let row = 0; row < 4; row++) for (let x = (row % 2) * 20; x < 1040; x += 34 + rnd() * 18) {
    const y = 40 + row * 20 + rnd() * 4, w = 30 + rnd() * 18, h = 16 + rnd() * 5, t = 150 + rnd() * 50 | 0;
    g.fillStyle = `rgb(${t},${t - 4},${t - 10})`; g.beginPath(); g.ellipse(x, y + h / 2, w / 2, h / 2, (rnd() - .5) * .2, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(50,46,44,.5)'; g.lineWidth = 1.4; g.stroke();
  }
  g.fillStyle = '#3a3d45'; g.beginPath(); g.moveTo(0, 38); for (let x = 0; x <= 1024; x += 48) g.quadraticCurveTo(x + 24, 20, x + 48, 38); g.lineTo(1024, 44); g.lineTo(0, 44); g.fill();
  g.fillStyle = '#e4ded0'; g.fillRect(0, 22, 1024, 5);
  return c;
}
/** 성문: a stone gate with an arched passage and a two-tier wooden pavilion. */
function gateKArt() {
  const [c, g] = canvas(1024, 768); const cx = 512, base = 760;
  g.fillStyle = '#8f8a80'; g.beginPath(); g.moveTo(cx - 380, base); g.lineTo(cx - 340, base - 300); g.lineTo(cx + 340, base - 300); g.lineTo(cx + 380, base); g.fill();
  g.strokeStyle = 'rgba(50,46,44,.45)'; g.lineWidth = 2; for (let y = base - 290; y < base; y += 26) { g.beginPath(); g.moveTo(cx - 360, y); g.lineTo(cx + 360, y); g.stroke(); for (let x = cx - 360 + ((y / 26) % 2) * 30; x < cx + 360; x += 60) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 26); g.stroke(); } }
  g.fillStyle = '#1f1c22'; g.beginPath(); g.moveTo(cx - 90, base); g.lineTo(cx - 90, base - 170); g.quadraticCurveTo(cx, base - 260, cx + 90, base - 170); g.lineTo(cx + 90, base); g.fill();
  const pav = (y: number, w: number, h: number) => {
    g.fillStyle = '#4b3527'; for (let i = -3; i <= 3; i++) g.fillRect(cx + i * w / 7 - 7, y - h, 14, h);
    g.fillStyle = '#b23a2e'; g.fillRect(cx - w / 2, y - h, w, 10);
    g.fillStyle = '#2e7a63'; g.fillRect(cx - w / 2, y - h - 12, w, 12); for (let k = cx - w / 2 + 8; k < cx + w / 2; k += 22) { g.fillStyle = '#f2ead6'; g.beginPath(); g.arc(k, y - h - 6, 3, 0, TAU); g.fill(); }
    const ry = y - h - 12, rw = w * 1.35, rh = h * .9; g.fillStyle = '#3a3d45'; g.beginPath();
    g.moveTo(cx - rw * .55, ry - rh * .38); g.quadraticCurveTo(cx - rw * .4, ry + 4, cx - rw * .2, ry); g.lineTo(cx + rw * .2, ry); g.quadraticCurveTo(cx + rw * .4, ry + 4, cx + rw * .55, ry - rh * .38);
    g.quadraticCurveTo(cx + rw * .38, ry - rh * .4, cx + rw * .28, ry - rh); g.lineTo(cx - rw * .28, ry - rh); g.quadraticCurveTo(cx - rw * .38, ry - rh * .4, cx - rw * .55, ry - rh * .38); g.fill();
    g.fillStyle = '#e4ded0'; g.fillRect(cx - rw * .29, ry - rh * 1.06, rw * .58, rh * .08);
  };
  pav(base - 300, 600, 110); pav(base - 300 - 110 - 12 - 99 + 30, 440, 80);
  return c;
}
/** 근정전: a two-tier hall on a double stone terrace. */
function palaceHallArt() {
  const [c, g] = canvas(1024, 768); const cx = 512, base = 768;
  g.fillStyle = '#c9c3b6'; g.fillRect(cx - 470, base - 60, 940, 60); g.fillRect(cx - 400, base - 110, 800, 50);
  g.strokeStyle = 'rgba(50,46,44,.5)'; g.lineWidth = 2; g.strokeRect(cx - 470, base - 60, 940, 60); g.strokeRect(cx - 400, base - 110, 800, 50);
  for (let x = cx - 460; x < cx + 470; x += 18) { g.beginPath(); g.moveTo(x, base - 66); g.lineTo(x, base - 60); g.stroke(); }
  g.fillStyle = '#b8b2a5'; g.beginPath(); g.moveTo(cx - 60, base); g.lineTo(cx - 40, base - 110); g.lineTo(cx + 40, base - 110); g.lineTo(cx + 60, base); g.fill();
  const tier = (y: number, w: number, h: number, rw: number, rh: number) => {
    g.fillStyle = '#a8322b'; for (let i = -4; i <= 4; i++) g.fillRect(cx + i * w / 9 - 8, y - h, 16, h);
    g.fillStyle = '#e8ddc6'; for (let i = -4; i < 4; i++) g.fillRect(cx + i * w / 9 + 8, y - h + 14, w / 9 - 16, h - 14);
    g.strokeStyle = 'rgba(80,40,30,.6)'; for (let i = -4; i < 4; i++) for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(cx + i * w / 9 + 8 + k * (w / 9 - 16) / 4, y - h + 14); g.lineTo(cx + i * w / 9 + 8 + k * (w / 9 - 16) / 4, y); g.stroke(); }
    g.fillStyle = '#2e7a63'; g.fillRect(cx - w / 2, y - h - 16, w, 16); g.fillStyle = '#c94a3c'; for (let k = cx - w / 2 + 6; k < cx + w / 2; k += 14) { g.beginPath(); g.arc(k, y - h - 8, 3.5, 0, TAU); g.fill(); }
    const ry = y - h - 16; g.fillStyle = '#34363e'; g.beginPath();
    g.moveTo(cx - rw / 2, ry - rh * .3); g.quadraticCurveTo(cx - rw * .38, ry + 8, cx - rw * .2, ry); g.lineTo(cx + rw * .2, ry); g.quadraticCurveTo(cx + rw * .38, ry + 8, cx + rw / 2, ry - rh * .3);
    g.quadraticCurveTo(cx + rw * .36, ry - rh * .36, cx + rw * .28, ry - rh); g.lineTo(cx - rw * .28, ry - rh); g.quadraticCurveTo(cx - rw * .36, ry - rh * .36, cx - rw / 2, ry - rh * .3); g.fill();
    g.strokeStyle = 'rgba(235,227,209,.18)'; g.lineWidth = 2; for (let x = -rw * .45; x < rw * .45; x += 12) { g.beginPath(); g.moveTo(cx + x * .62, ry - rh * .95); g.lineTo(cx + x, ry - 4); g.stroke(); }
    g.fillStyle = '#e4ded0'; g.fillRect(cx - rw * .29, ry - rh * 1.05, rw * .58, rh * .07);
  };
  tier(base - 110, 640, 150, 900, 120); tier(base - 110 - 150 - 16 - 120 + 40, 480, 90, 700, 110);
  return c;
}
/** 행각: a long red-pillared corridor that walls the court. */
function corridorArt() {
  const [c, g] = canvas(1024, 192);
  g.fillStyle = '#e8ddc6'; g.fillRect(0, 70, 1024, 122); g.fillStyle = '#a8322b'; for (let x = 0; x <= 1024; x += 64) g.fillRect(x - 6, 70, 12, 122);
  g.fillStyle = '#2e7a63'; g.fillRect(0, 60, 1024, 12);
  g.fillStyle = '#34363e'; g.beginPath(); g.moveTo(0, 62); for (let x = 0; x <= 1024; x += 64) g.quadraticCurveTo(x + 32, 50, x + 64, 62); g.lineTo(1024, 14); g.lineTo(0, 14); g.fill();
  g.fillStyle = '#e4ded0'; g.fillRect(0, 8, 1024, 8);
  return c;
}
/** 품계석: rank stones in two rows across the court. */
function rankStoneArt() { const [c, g] = canvas(128, 192); g.fillStyle = '#b5ae9f'; g.beginPath(); g.moveTo(34, 192); g.lineTo(38, 40); g.quadraticCurveTo(64, 10, 90, 40); g.lineTo(94, 192); g.fill(); g.fillStyle = 'rgba(50,46,44,.6)'; g.fillRect(56, 60, 16, 90); return c; }
/** sea band with wave strokes */
function seaArt(seed: number) {
  const [c, g] = canvas(2048, 256); srand(seed);
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(120,140,148,.95)'); gr.addColorStop(1, 'rgba(84,104,116,1)'); g.fillStyle = gr; g.fillRect(0, 0, 2048, 256);
  g.strokeStyle = 'rgba(240,236,224,.45)'; g.lineWidth = 2; for (let i = 0; i < 70; i++) { const x = rnd() * 2048, y = 20 + rnd() * 220, l = 30 + rnd() * 90; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 5, x + l, y); g.stroke(); }
  return c;
}
/** 황포돛배 on the water */
function sailArt(seed: number) {
  const [c, g] = canvas(384, 384); srand(seed);
  g.fillStyle = '#3e2c20'; g.beginPath(); g.moveTo(30, 300); g.lineTo(354, 290); g.quadraticCurveTo(320, 350, 190, 352); g.quadraticCurveTo(70, 350, 30, 300); g.fill();
  g.strokeStyle = '#2a2420'; g.lineWidth = 5; g.beginPath(); g.moveTo(190, 300); g.lineTo(190, 40); g.stroke();
  g.fillStyle = 'rgba(196,160,104,.95)'; g.beginPath(); g.moveTo(196, 48); g.quadraticCurveTo(310 + rnd() * 30, 140, 290, 280); g.lineTo(196, 284); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(60,46,36,.5)'; g.lineWidth = 2; for (let y = 70; y < 280; y += 26) { g.beginPath(); g.moveTo(196, y); g.lineTo(296, y + 8); g.stroke(); }
  return c;
}
/** mooring piles */
function pilesArt() { const [c, g] = canvas(256, 256); g.fillStyle = '#4a3528'; for (const x of [40, 110, 190]) g.fillRect(x, 40 + (x % 3) * 12, 22, 216); g.strokeStyle = '#2a2420'; g.lineWidth = 3; g.beginPath(); g.moveTo(40, 90); g.quadraticCurveTo(120, 130, 212, 96); g.stroke(); return c; }
/** 명부 pillar: black-lacquered with a red talisman and a burning lantern */
function hellPillarArt(seed: number) {
  const [c, g] = canvas(192, 768); srand(seed);
  g.fillStyle = '#231a20'; g.fillRect(66, 60, 60, 708); g.fillStyle = '#3a2a30'; g.fillRect(66, 60, 14, 708);
  g.fillStyle = '#7d2420'; g.fillRect(60, 40, 72, 30);
  g.fillStyle = '#e6d9a8'; g.fillRect(80, 220, 32, 120); g.strokeStyle = '#a3261f'; g.lineWidth = 3; g.beginPath(); for (let y = 232; y < 330; y += 16) { g.moveTo(86, y); g.lineTo(106, y + 8); } g.stroke();
  const gr = g.createRadialGradient(96, 470, 4, 96, 470, 70); gr.addColorStop(0, 'rgba(255,140,70,.9)'); gr.addColorStop(1, 'rgba(255,90,40,0)'); g.fillStyle = gr; g.fillRect(20, 400, 152, 140);
  g.fillStyle = '#b3262b'; g.beginPath(); g.ellipse(96, 470, 26, 34, 0, 0, TAU); g.fill();
  return c;
}
/** 삼도천: a glowing river band */
function riverArt() {
  const [c, g] = canvas(2048, 192);
  const gr = g.createLinearGradient(0, 0, 0, 192); gr.addColorStop(0, 'rgba(60,20,26,.9)'); gr.addColorStop(.5, 'rgba(190,70,40,.75)'); gr.addColorStop(1, 'rgba(60,20,26,.9)'); g.fillStyle = gr; g.fillRect(0, 0, 2048, 192);
  g.strokeStyle = 'rgba(255,190,120,.35)'; g.lineWidth = 2; for (let i = 0; i < 60; i++) { const x = (i * 97) % 2048, y = 30 + (i * 53) % 130; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 40, y - 6, x + 90, y); g.stroke(); }
  return c;
}
/** 시왕전: the dark hall of the ten kings */
function judgeHallArt() {
  const c = palaceHallArt(), g = c.getContext('2d')!;
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(40,10,16,.62)'; g.fillRect(0, 0, 1024, 768);
  g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(255,120,60,.8)'; for (const x of [300, 420, 604, 724]) { g.beginPath(); g.ellipse(x, 560, 12, 16, 0, 0, TAU); g.fill(); }
  return c;
}
/** 장승: a pair of carved guardian posts. */
function jangseungArt() {
  const [c, g] = canvas(256, 512);
  const post = (x: number, red: boolean) => {
    g.fillStyle = '#6b4a33'; g.fillRect(x - 26, 120, 52, 392);
    g.fillStyle = '#2a2420'; g.beginPath(); g.ellipse(x, 104, 34, 20, 0, 0, TAU); g.fill(); g.fillRect(x - 20, 60, 40, 44);   // 관모
    g.fillStyle = red ? '#b23a2e' : '#e8e0cf'; g.beginPath(); g.ellipse(x, 168, 28, 44, 0, 0, TAU); g.fill();
    g.fillStyle = '#f4efe3'; for (const ex of [-11, 11]) { g.beginPath(); g.arc(x + ex, 152, 9, 0, TAU); g.fill(); }
    g.fillStyle = '#1b1820'; for (const ex of [-11, 11]) { g.beginPath(); g.arc(x + ex, 153, 4.5, 0, TAU); g.fill(); }
    g.strokeStyle = '#1b1820'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 16, 186); g.quadraticCurveTo(x, 196, x + 16, 186); g.stroke();
    g.fillStyle = '#f4efe3'; for (const tx of [-8, 8]) { g.beginPath(); g.moveTo(x + tx - 3, 188); g.lineTo(x + tx, 200); g.lineTo(x + tx + 3, 188); g.fill(); }
    g.fillStyle = '#1b1820'; g.font = 'bold 22px serif'; g.textAlign = 'center';
    (red ? ['天', '下', '大', '將', '軍'] : ['地', '下', '女', '將', '軍']).forEach((ch, i) => g.fillText(ch, x, 250 + i * 46));
  };
  post(70, true); post(186, false);
  return c;
}
/** 솟대: a tall pole with carved wooden birds. */
function sotdaeArt() {
  const [c, g] = canvas(128, 768);
  g.strokeStyle = '#4b3527'; g.lineWidth = 7; g.beginPath(); g.moveTo(64, 768); g.quadraticCurveTo(58, 400, 66, 90); g.stroke();
  const bird = (x: number, y: number, s: number) => { g.fillStyle = '#3a2a20'; g.beginPath(); g.ellipse(x, y, 26 * s, 9 * s, -.05, 0, TAU); g.fill(); g.beginPath(); g.arc(x + 22 * s, y - 8 * s, 7 * s, 0, TAU); g.fill(); g.beginPath(); g.moveTo(x + 28 * s, y - 9 * s); g.lineTo(x + 40 * s, y - 6 * s); g.lineTo(x + 28 * s, y - 5 * s); g.fill(); g.beginPath(); g.moveTo(x - 24 * s, y); g.lineTo(x - 36 * s, y - 8 * s); g.lineTo(x - 30 * s, y + 4 * s); g.fill(); };
  g.strokeStyle = '#4b3527'; g.lineWidth = 3; g.beginPath(); g.moveTo(66, 92); g.lineTo(66, 80); g.stroke(); bird(66, 76, 1.2);
  return c;
}
/** 장독대: onggi jars on a stone platform. */
function jangdokArt(seed: number) {
  const [c, g] = canvas(384, 192); srand(seed);
  g.fillStyle = '#8f8a80'; g.fillRect(10, 168, 364, 24);
  const jars: [number, number][] = []; for (let i = 0; i < 6; i++) jars.push([40 + i * 60 + (rnd() - .5) * 14, .65 + rnd() * .45]);
  jars.sort((a, b) => a[1] - b[1]);
  for (const [x, s] of jars) {
    const h = 110 * s, w = 46 * s, y = 170;
    const gr = g.createLinearGradient(x - w, 0, x + w, 0); gr.addColorStop(0, '#2a1d17'); gr.addColorStop(.35, '#5b3b2a'); gr.addColorStop(1, '#22170f');
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - w * .55, y); g.bezierCurveTo(x - w * 1.15, y - h * .4, x - w * .9, y - h * .9, x - w * .5, y - h); g.lineTo(x + w * .5, y - h); g.bezierCurveTo(x + w * .9, y - h * .9, x + w * 1.15, y - h * .4, x + w * .55, y); g.closePath(); g.fill();
    g.fillStyle = '#3a2a20'; g.beginPath(); g.ellipse(x, y - h - 2, w * .62, 7 * s, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(240,220,190,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - w * .55, y - h * .55); g.quadraticCurveTo(x - w * .7, y - h * .3, x - w * .5, y - h * .12); g.stroke();
  }
  return c;
}

export function buildWorld(scene: THREE.Scene) {
  const fog = new THREE.Fog(PAPER, 9, 85); scene.fog = fog;
  const follow: Card[] = [];
  // sky tint (night, dusk, rain) sits behind everything except the sun / moon
  const skyMat = new THREE.MeshBasicMaterial({ color: PAPER, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(900, 400), skyMat); sky.position.set(0, 60, -145); sky.renderOrder = -199; scene.add(sky); follow.push({ mesh: sky, follow: 1 });
  const sunTex = tex(sunArt()), moonTex = tex(moonArt());
  const sun = card(scene, sunArt(), 17, 17, 0, 12, -150, { fog: false, order: -200 }); follow.push({ mesh: sun, follow: .93, off: 34 });
  // 일월: in fair weather a pale moon hangs opposite the sun
  const moon = card(scene, moonArt(), 14, 14, 0, 13, -150, { fog: false, order: -200 }); follow.push({ mesh: moon, follow: .93, off: -40 });
  const sunMat = sun.material as THREE.MeshBasicMaterial;
  // ground
  const gt = tex(groundArt(), true); gt.repeat.set(30, 8);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 140), new THREE.MeshBasicMaterial({ map: gt })); gt.repeat.set(68, 8);
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -.01, -50); ground.renderOrder = -150; scene.add(ground);
  const groundMat = ground.material as THREE.MeshBasicMaterial;

  let set: THREE.Group | null = null;
  const fg: { img: HTMLCanvasElement; w: number; h: number; x: number; z: number }[] = [];
  const fgCard = (img: HTMLCanvasElement, w: number, h: number, x: number, z: number) => { fg.push({ img, w, h, x, z }); };
  /** Build the set along [a, b] (the title yard by default, or a whole road). */
  function setTheme(theme: string, len = 0) {
    const a = len ? -30 : -70, b = len ? len + 30 : 70, mid = (a + b) / 2, span = b - a;
    if (set) { scene.remove(set); set.traverse(o => { const m = o as THREE.Mesh; if (m.material) { const mm = m.material as THREE.MeshBasicMaterial; mm.map?.dispose(); mm.dispose(); m.geometry.dispose(); } }); }
    set = new THREE.Group(); scene.add(set); fg.length = 0;
    for (let i = follow.length - 1; i >= 0; i--) if (follow[i].mesh.userData.set) follow.splice(i, 1);
    const S = set as unknown as THREE.Scene, F = (m: THREE.Mesh, f: number) => { m.userData.set = true; follow.push({ mesh: m, follow: f }); };
    srand(theme === 'bamboo' ? 31 : theme === 'palace' ? 23 : theme === 'harbor' ? 47 : theme === 'underworld' ? 61 : 17);
    if (theme === 'hanyang' || theme === 'palace') {
      F(card(S, peaksArt(5, 5, '#4f7e76', '#bccfc2', .32, true), 420, 100, 0, -34, -125, { fog: false, order: -190 }), .7);
      F(card(S, peaksArt(9, 8, '#5f8476', '#c2d1c4', .3, true), 300, 44, 0, -14, -70, { fog: false, order: -180 }), .45);
      F(card(S, hillsArt(2.2, .55), 220 + span * .85, 26, 0, -8.3, -48), .2);
    } else if (theme === 'underworld') {
      F(card(S, peaksArt(13, 7, '#2a1418', '#5a2a2c', .55, false), 420, 100, 0, -34, -125, { fog: false, order: -190 }), .7);
      F(card(S, hillsArt(9, .5), 300 + span * .55, 44, 0, -14, -80), .45);
    } else for (const [z, w, h, sd, a, f] of [[-120, 420, 70, 1.3, .55, .7], [-80, 300, 44, 4.2, .6, .45], [-48, 220, 26, 2.2, .7, .2]] as number[][]) F(card(S, hillsArt(sd + 5, a), w + span * (1 - f), h, 0, -h * .32, z), f);
    if (theme === 'hanyang') {
      for (let x = a + 16; x < b; x += 84) card(S, gateKArt(), 17, 12.75, x, 0, -36);
      const wallArt = stoneWallArt(); for (let x = a; x < b; x += 26) card(S, wallArt, 26.4, 3.1, x + 13, 0, -19.5);
      const hk = Array.from({ length: 10 }, (_, i) => hanokKArt(i * 97 + 5, i % 5 === 0)); for (let x = a + 4; x < b; x += 8 + rnd() * 6) card(S, hk[Math.floor(rnd() * hk.length)], 9, 6.75, x, 0, -17 - rnd() * 8);
      const sd2 = sotdaeArt(); for (let x = a + 10; x < b; x += 50) card(S, sd2, .9, 5.4, x, 0, -9);
      const pines = [0, 1, 2, 3].map(i => pineArt(i * 31 - 40)); let pi = 0; for (let x = a + 8; x < b; x += 22 + rnd() * 16) { card(S, pines[pi++ % 4], 6.2 + rnd() * 1.4, 6.2 + rnd() * 1.4, x, 0, -5 - rnd() * 1.6); if (rnd() < .6) card(S, pines[pi++ % 4], 9.5, 9.5, x + 12, 0, -26 - rnd() * 4); }
      const rd = [0, 1, 2, 3, 4].map(i => reedsArt(i * 53 + 7)); for (let x = a + 10; x < b - 10; x += 9 + rnd() * 8) fgCard(rd[Math.floor(rnd() * 5)], 2.6, 1.3, x, 4 + rnd() * 2.5);
      const js = jangseungArt(); for (let x = a + 3; x < b; x += 80) fgCard(js, 1.4, 2.8, x, 3.6);
      const jd = [jangdokArt(-36), jangdokArt(54)]; for (let x = a + 18; x < b; x += 30 + rnd() * 20) fgCard(jd[Math.floor(rnd() * 2)], 2.6, 1.3, x, 4.2);
      groundMat.color.set(0xffffff);
    } else if (theme === 'palace') {
      const ph = palaceHallArt(); for (let x = a + 30; x < b; x += 70) card(S, ph, 30, 22.5, x, 0, -40);
      const cor = corridorArt(); for (let x = a; x < b; x += 30) card(S, cor, 30.4, 5.6, x + 15, 0, -20);
      const rs = rankStoneArt(); for (let x = a + 4; x < b; x += 6) { card(S, rs, .55, .82, x, 0, -10); card(S, rs, .55, .82, x + 3, 0, -13.5); }
      const pines = [0, 1].map(i => pineArt(i * 31 - 40)); for (let x = a + 20; x < b; x += 46) card(S, pines[Math.floor(rnd() * 2)], 7, 7, x, 0, -6 - rnd());
      const rd = [0, 1, 2].map(i => reedsArt(i * 53 + 7)); for (let x = a + 10; x < b - 10; x += 14 + rnd() * 10) fgCard(rd[Math.floor(rnd() * 3)], 2.2, 1.1, x, 4 + rnd() * 2);
      const js = jangseungArt(); for (let x = a + 40; x < b; x += 110) fgCard(js, 1.4, 2.8, x, 3.6);
      groundMat.color.set(0xd9d4c8);
    } else if (theme === 'harbor') {
      for (let x = a - 20; x < b + 20; x += 200) { card(S, seaArt(Math.floor(x)), 202, 13, x + 100, -.5, -32); card(S, seaArt(Math.floor(x) + 9), 202, 7, x + 100, -.3, -18); }
      const sails = [0, 1, 2].map(i => sailArt(i * 17 + 5)); for (let x = a; x < b; x += 16 + rnd() * 22) card(S, sails[Math.floor(rnd() * 3)], 7 + rnd() * 3, 7 + rnd() * 3, x, 0, -24 - rnd() * 10);
      const pl2 = pilesArt(); for (let x = a + 5; x < b; x += 12 + rnd() * 10) card(S, pl2, 3, 3, x, 0, -8 - rnd() * 3);
      const hk = Array.from({ length: 5 }, (_, i) => hanokKArt(i * 71 + 3, false)); for (let x = a; x < b; x += 24 + rnd() * 18) card(S, hk[Math.floor(rnd() * 5)], 9, 6.75, x, 0, -13 - rnd() * 3);
      const jd = [jangdokArt(-36), jangdokArt(54)]; for (let x = a + 18; x < b; x += 26 + rnd() * 20) fgCard(jd[Math.floor(rnd() * 2)], 2.6, 1.3, x, 4.2);
      const rd = [0, 1, 2].map(i => reedsArt(i * 37 + 1)); for (let x = a + 10; x < b - 10; x += 9 + rnd() * 9) fgCard(rd[Math.floor(rnd() * 3)], 2.6, 1.3, x, 4 + rnd() * 2.5);
      groundMat.color.set(0xd8cfb8);
    } else if (theme === 'underworld') {
      const rv = riverArt(); for (let x = a - 20; x < b + 20; x += 200) card(S, rv, 202, 9, x + 100, -.4, -26);
      const jh = judgeHallArt(); for (let x = a + 30; x < b; x += 80) card(S, jh, 30, 22.5, x, 0, -42);
      const hp = [0, 1, 2].map(i => hellPillarArt(i * 13 + 1)); for (let x = a; x < b; x += 9 + rnd() * 8) card(S, hp[Math.floor(rnd() * 3)], 2.2, 8.8, x, 0, -10 - rnd() * 6);
      const hp2 = hellPillarArt(77); for (let x = a + 6; x < b; x += 28 + rnd() * 16) fgCard(hp2, 1.2, 4.8, x, 4 + rnd() * 1.5);
      groundMat.color.set(0x6a5052);
    } else {
      // a bamboo grove in layers, thickest in the middle distance, with a few stalks right in front of the lens
      const bb = Array.from({ length: 12 }, (_, i) => bambooArt(i * 811 + 3, 2 + (i % 3)));
      for (let z = -42; z <= -5; z += 4 + rnd() * 2.4) for (let x = a; x < b; x += (z < -30 ? 8 : 5.5) + rnd() * 7) card(S, bb[Math.floor(rnd() * bb.length)], 3.4, 13.6 + rnd() * 3, x + rnd() * 3, 0, z + rnd() * 1.5);
      const cn = cairnArt(); for (let x = a + 8; x < b; x += 40) card(S, cn, 4.4, 4.4, x, 0, -8.5);
      const rd = [0, 1, 2, 3, 4].map(i => reedsArt(i * 41 + 3)); for (let x = a + 10; x < b - 10; x += 7 + rnd() * 7) fgCard(rd[Math.floor(rnd() * 5)], 2.4, 1.1, x, 3.6 + rnd() * 2);
      groundMat.color.set(0xe8e8dc);
    }
  }
  // weather blends over ~1.5 s
  let look = LOOKS.clear; const fogCol = new THREE.Color(PAPER), tintCol = new THREE.Color(PAPER), tgtFog = new THREE.Color(PAPER), tgtTint = new THREE.Color(PAPER);
  function setWeather(w: string) {
    look = LOOKS[w] || LOOKS.clear; tgtFog.set(look.fog); tgtTint.set(look.tint);
    sunMat.map = look.sun === 'moon' ? moonTex : sunTex; sunMat.needsUpdate = true;
    sun.visible = look.sun !== 'none'; sun.scale.setScalar(look.sun === 'dusk' ? 1.6 : look.sun === 'moon' ? 1.1 : 1); sun.position.y = look.sun === 'dusk' ? 4 : 12;
    moon.visible = look.sun === 'sun' || look.sun === 'dusk';
  }
  setTheme('hanyang'); setWeather('clear');
  const shadowTex = tex(shadowArt());
  const shadow = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .9), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .02; m.renderOrder = -100; scene.add(m); return m; };
  return {
    shadow, setTheme, setWeather, fg,
    get rain() { return look.rain; },
    /** distant pieces drift with the camera so they read as very far away */
    update(camX: number, dt: number) {
      const k = 1 - Math.exp(-dt * 2);
      fogCol.lerp(tgtFog, k); fog.color.copy(fogCol); fog.near = lerp(fog.near, look.near, k); fog.far = lerp(fog.far, look.far, k);
      tintCol.lerp(tgtTint, k); skyMat.color.copy(tintCol); skyMat.opacity = lerp(skyMat.opacity, look.tintA, k);
      for (const c of follow) c.mesh.position.x = camX * (c.follow || 0) + (c.off || 0);
    },
  };
}
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
