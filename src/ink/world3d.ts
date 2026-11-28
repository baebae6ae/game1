// The 2.5D stage: an ink-wash diorama. Every set piece is a painted paper cutout standing at its own depth,
// on a paper ground, with paper-coloured mist swallowing what is far away — so when the camera swings,
// the layers slide past each other like the flats of a puppet theatre.
import * as THREE from 'three';
import { TAU, srand, rnd } from './draw';

const PAPER = 0xebe3d1;
type Card = { mesh: THREE.Mesh; follow?: number };

function tex(c: HTMLCanvasElement, repeat = false) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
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
  g.translate(256, 512); g.scale(1.9, 1.9); g.strokeStyle = '#121016'; g.lineCap = 'round';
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
};
function moonArt() {
  const [c, g] = canvas(256, 256); const gr = g.createRadialGradient(128, 128, 60, 128, 128, 126); gr.addColorStop(0, 'rgba(250,246,234,1)'); gr.addColorStop(.62, 'rgba(240,234,220,.95)'); gr.addColorStop(1, 'rgba(240,234,220,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 126, 0, TAU); g.fill();
  g.fillStyle = 'rgba(160,152,140,.25)'; for (const [x, y, r] of [[100, 110, 16], [150, 140, 12], [120, 160, 9]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  return c;
}

export function buildWorld(scene: THREE.Scene) {
  const fog = new THREE.Fog(PAPER, 9, 85); scene.fog = fog;
  const follow: Card[] = [];
  // sky tint (night, dusk, rain) sits behind everything except the sun / moon
  const skyMat = new THREE.MeshBasicMaterial({ color: PAPER, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(900, 400), skyMat); sky.position.set(0, 60, -145); sky.renderOrder = -199; scene.add(sky); follow.push({ mesh: sky, follow: 1 });
  const sunTex = tex(sunArt()), moonTex = tex(moonArt());
  const sun = card(scene, sunArt(), 24, 24, 0, 9, -150, { fog: false, order: -200 }); follow.push({ mesh: sun, follow: .93 });
  const sunMat = sun.material as THREE.MeshBasicMaterial;
  // ground
  const gt = tex(groundArt(), true); gt.repeat.set(30, 8);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 140), new THREE.MeshBasicMaterial({ map: gt }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -.01, -50); ground.renderOrder = -150; scene.add(ground);
  const groundMat = ground.material as THREE.MeshBasicMaterial;

  let set: THREE.Group | null = null;
  function setTheme(theme: 'hanyang' | 'bamboo') {
    if (set) { scene.remove(set); set.traverse(o => { const m = o as THREE.Mesh; if (m.material) { const mm = m.material as THREE.MeshBasicMaterial; mm.map?.dispose(); mm.dispose(); m.geometry.dispose(); } }); }
    set = new THREE.Group(); scene.add(set);
    for (let i = follow.length - 1; i >= 0; i--) if (follow[i].mesh.userData.set) follow.splice(i, 1);
    const S = set as unknown as THREE.Scene, F = (m: THREE.Mesh, f: number) => { m.userData.set = true; follow.push({ mesh: m, follow: f }); };
    srand(theme === 'bamboo' ? 31 : 17);
    for (const [z, w, h, sd, a, f] of [[-120, 420, 70, 1.3, .55, .7], [-80, 300, 44, 4.2, .6, .45], [-48, 220, 26, 2.2, .7, .2]] as number[][]) F(card(S, hillsArt(sd + (theme === 'bamboo' ? 5 : 0), a), w, h, 0, -h * .32, z), f);
    if (theme === 'hanyang') {
      for (let x = -70; x < 70; x += 26) card(S, wallArt(), 26.4, 2.4, x + 13, 0, -19.5);
      for (let x = -66; x < 66; x += 8 + rnd() * 6) card(S, hanokArt(Math.floor(rnd() * 999), rnd() < .2), 9, 6.75, x, 0, -17 - rnd() * 8);
      for (const x of [-26, 9, 40]) card(S, gateArt(), 8, 8, x, 0, -12);
      for (const [x, z, sc] of [[-40, -6, 7], [-12, -5, 6.2], [22, -6.5, 7.5], [52, -5, 6.5], [-58, -26, 9], [-8, -30, 10], [30, -28, 9]]) card(S, pineArt(Math.floor(x + z)), sc, sc, x, 0, z);
      for (let x = -60; x < 60; x += 9 + rnd() * 8) card(S, reedsArt(Math.floor(x * 7)), 2.6, 1.3, x, 0, 4 + rnd() * 2.5, { order: 50 });
      for (const x of [-33, 14, 47]) card(S, stoneLanternArt(), 1.2, 1.8, x, 0, 3.4, { order: 49 });
      groundMat.color.set(0xffffff);
    } else {
      // a bamboo grove in layers, thickest in the middle distance, with a few stalks right in front of the lens
      for (let z = -42; z <= -5; z += 3.2 + rnd() * 2) for (let x = -70; x < 70; x += 5 + rnd() * 7) card(S, bambooArt(Math.floor(rnd() * 9999), 2 + Math.floor(rnd() * 3)), 3.4, 13.6 + rnd() * 3, x + rnd() * 3, 0, z + rnd() * 1.5);
      for (const x of [-22, 18]) card(S, cairnArt(), 4.4, 4.4, x, 0, -8.5);
      for (let x = -60; x < 60; x += 7 + rnd() * 7) card(S, reedsArt(Math.floor(x * 5)), 2.4, 1.1, x, 0, 3.6 + rnd() * 2, { order: 50 });
      groundMat.color.set(0xe8e8dc);
    }
  }
  // weather blends over ~1.5 s
  let look = LOOKS.clear; const fogCol = new THREE.Color(PAPER), tintCol = new THREE.Color(PAPER), tgtFog = new THREE.Color(PAPER), tgtTint = new THREE.Color(PAPER);
  function setWeather(w: string) {
    look = LOOKS[w] || LOOKS.clear; tgtFog.set(look.fog); tgtTint.set(look.tint);
    sunMat.map = look.sun === 'moon' ? moonTex : sunTex; sunMat.needsUpdate = true;
    sun.visible = look.sun !== 'none'; sun.scale.setScalar(look.sun === 'dusk' ? 1.5 : look.sun === 'moon' ? .85 : 1); sun.position.y = look.sun === 'dusk' ? 3 : 9;
  }
  setTheme('hanyang'); setWeather('clear');
  const shadowTex = tex(shadowArt());
  const shadow = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .9), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .02; m.renderOrder = -100; scene.add(m); return m; };
  return {
    shadow, setTheme, setWeather,
    get rain() { return look.rain; },
    /** distant pieces drift with the camera so they read as very far away */
    update(camX: number, dt: number) {
      const k = 1 - Math.exp(-dt * 2);
      fogCol.lerp(tgtFog, k); fog.color.copy(fogCol); fog.near = lerp(fog.near, look.near, k); fog.far = lerp(fog.far, look.far, k);
      tintCol.lerp(tgtTint, k); skyMat.color.copy(tintCol); skyMat.opacity = lerp(skyMat.opacity, look.tintA, k);
      for (const c of follow) c.mesh.position.x = camX * (c.follow || 0);
    },
  };
}
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
