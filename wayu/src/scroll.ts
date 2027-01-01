// 나의 산수화: the test paints a picture. It starts as bare hanji, and each of the eight answers adds one part of a
// landscape (the sky, the weather, a tree in its season, a place, an animal, the mountains, a small light, and at last
// me, sitting in it), so the same answers always make the same painting and there are 65,536 of them. The answers fit
// in four letters of a link, so a friend's painting can be drawn again on my side and the two joined into one scroll.
import { TYPES, WType, QUESTIONS, bestWith } from './types';
import type { Season } from './paint';
import type { Weather } from './sky';
import { paperArt } from './paint';
import { srand, rnd, rr, TAU, clamp, lerp } from './util';

export const PW = 800, PH = 1000;      // one painting, in its own units
const JOIN = 120;                      // how much two paintings overlap where they are joined
type G = CanvasRenderingContext2D;
type Pt = [number, number];

// ------------------------------------------------------------ answers <-> a few letters
const N = QUESTIONS.length;
export const encode = (a: number[]) => a.reduce((s, v, i) => s + v * 4 ** i, 0).toString(36);
export function decode(s: string | null | undefined): number[] | null {
  if (!s || !/^[0-9a-z]{1,4}$/.test(s)) return null;
  let n = parseInt(s, 36); if (n >= 4 ** N) return null;
  return QUESTIONS.map(() => { const v = n % 4; n = Math.floor(n / 4); return v; });
}
/** one set of answers for each type (they do lead to it), chosen to paint the landscape that type likes: for its picture
 *  in link previews, and for someone whose answers I do not have (an older link or save) */
const EXAMPLE = '01133002 31330110 21131223 03032332 22003110 31330301 10201021 20032230 21310002 03120112 31011222 22223022'.split(' ').map(x => [...x].map(Number));
export const answersOf = (t: WType) => EXAMPLE[t.id].slice();

// ------------------------------------------------------------ what each answer paints (in the order of QUESTIONS)
/** what is said under the painting as each part appears */
const SAY: string[][] = [
  ['먼 산 위로 새벽빛이 번져요', '아침 해가 떠올라요', '한낮의 하늘이 환하게 열려요', '둥근 달이 떠올라요'],
  ['비가 내리기 시작해요', '바람이 구름을 걷어 가요', '뭉게구름이 쌓여요', '안개가 내려앉아요'],
  ['버드나무에 여름이 왔어요', '꽃나무에 봄이 왔어요', '소나무에 겨울이 왔어요', '단풍나무에 가을이 왔어요'],
  ['물가에 초가집 한 채가 생겨요', '강 위로 돌다리가 놓여요', '나루에 빈 배 한 척이 매여요', '물가에 정자가 서요'],
  ['학 한 마리가 내려앉아요', '새들이 떼 지어 날아와요', '사슴이 물 마시러 와요', '오리 가족이 줄지어 지나가요'],
  ['산에서 폭포가 쏟아져요', '봉우리가 나란히 솟아요', '둥근 산이 포근히 둘러싸요', '바위산이 구름을 뚫고 솟아요'],
  ['반딧불이 하나둘 켜져요', '연잎이 물 위에 잠들어요', '석등에 불이 켜져요', '바람에 꽃잎이 흩날려요'],
  ['거문고를 안은 내가 앉아요', '벗들을 불러 찻상을 놓아요', '먼 산을 보는 내가 앉아요', '풀밭에 누운 내가 잠들어요'],
];
const SEASON: Season[] = ['summer', 'spring', 'winter', 'autumn'];
const HOUR = [5.8, 8.6, 13, 20.3], WEATHER: Weather[] = ['rain', 'clear', 'cloudy', 'mist'];
const SKY_K = ['새벽', '아침', '한낮', '달밤'], PLACE_K = ['초가집', '돌다리', '나루', '정자'], ME_K = ['거문고', '찻자리', '먼산바라기', '단잠'];
export const seasonOf = (a: number[]): Season => SEASON[a[2]] || 'spring';
/** what the last answer painted */
export function sayOf(a: number[]) {
  const i = a.length - 1; if (i < 0) return '빈 한지 한 장. 답할 때마다 하나씩 그려져요';
  if (i === 2 && a[2] === 2 && a[1] === 0) return '비가 눈으로 바뀌고 소나무에 겨울이 왔어요';
  if (i === 6 && a[6] === 3) return { spring: '바람에 꽃잎이 흩날려요', summer: '바람에 버들잎이 흩날려요', autumn: '바람에 단풍잎이 흩날려요', winter: '바람에 눈송이가 흩날려요' }[seasonOf(a)];
  return SAY[i][a[i]];
}
/** the painting's own title: 달밤 나루의 단잠 */
export const titleOf = (a: number[]) => `${SKY_K[a[0]]} ${PLACE_K[a[3]]}의 ${ME_K[a[7]]}`;
/** the same landscape on the highland, to walk into */
export function worldOf(a: number[]): { season: Season; hour: number; weather: Weather; place: string } {
  const season = seasonOf(a); let weather = WEATHER[a[1]]; if (season === 'winter' && weather === 'rain') weather = 'snow';
  return { season, hour: HOUR[a[0]], weather, place: a[3] === 0 ? '초당' : a[3] === 1 ? '나무다리' : a[3] === 2 ? '나루' : a[5] === 0 ? '폭포 정자' : a[5] === 2 ? '꽃동산 정자' : a[5] === 3 ? '북쪽 벼랑 정자' : '호숫가 정자' };
}

// ------------------------------------------------------------ the brush
const INK = '27,24,32';
/** points along a smooth curve through the given ones */
function curve(p: Pt[], step = 6): Pt[] {
  const out: Pt[] = []; for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)) as Pt); }
  }
  out.push(p[p.length - 1]); return out;
}
/** one stroke of a loaded brush: it lands thin, swells with pressure, and lifts off; the ink breaks a little when dry */
function brush(g: G, pts: Pt[], w: number, col = INK, alpha = .85, taper = 1) {
  const p = curve(pts), n = p.length; if (n < 2) return; const ph = rnd() * 9, L: Pt[] = [], R: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, u = i / (n - 1);
    const h = w / 2 * lerp(1, Math.pow(Math.sin(Math.PI * clamp(u * .92 + .06, 0, 1)), .55), taper) * (.82 + .26 * Math.sin(u * n * .11 + ph) + (rnd() - .5) * .22);
    L.push([p[i][0] + nx * h, p[i][1] + ny * h]); R.push([p[i][0] - nx * h, p[i][1] - ny * h]);
  }
  g.fillStyle = `rgba(${col},${alpha})`; g.beginPath(); g.moveTo(...L[0]); for (const q of L) g.lineTo(...q); for (const q of R.reverse()) g.lineTo(...q); g.closePath(); g.fill();
}
/** a closed shape: a flat wash that pools a little darker toward the top, then its outline in one pressed stroke */
function shape(g: G, pts: Pt[], fill: string | CanvasGradient, line = 4, alpha = .85) {
  const p = curve([...pts, pts[0]], 8); g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); g.fillStyle = fill; g.fill();
  if (line) brush(g, [...pts, pts[0]], line, INK, alpha, .35);
}
const poly = (g: G, pts: Pt[], fill: string | CanvasGradient, line = 4) => { g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); g.fillStyle = fill; g.fill(); if (line) for (let i = 0; i < pts.length; i++) brush(g, [pts[i], pts[(i + 1) % pts.length]], line, INK, .85, .3); };
/** ink let into wet paper: a soft round bloom */
function bloom(g: G, x: number, y: number, rx: number, ry: number, col: string, a: number) {
  g.save(); g.translate(x, y); g.scale(1, ry / rx); const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(.6, `rgba(${col},${a * .55})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.fill(); g.restore();
}
const dab = (g: G, x: number, y: number, rx: number, ry: number, rot: number, fill: string) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); g.fill(); };
function vgrad(g: G, y0: number, y1: number, ...st: [number, string][]) { const gr = g.createLinearGradient(0, y0, 0, y1); for (const [k, c] of st) gr.addColorStop(k, c); return gr; }

// ------------------------------------------------------------ the parts, back to front. (sx: 1, or -1 when the painting is mirrored)
type Part = { z: number; q: number; draw: (g: G, a: number[], sx: number) => void };
const LAND: Record<Season, string> = { spring: '150,168,120', summer: '104,136,100', autumn: '186,146,92', winter: '232,232,228' };
const HILLC: Record<Season, string> = { spring: '108,140,122', summer: '78,116,104', autumn: '146,116,92', winter: '176,184,188' };

/** far ridges, always there behind everything; at both edges they come to the same height, so paintings can be joined */
function ridge(g: G, y: number, amp: number, seed: number, a: number, col = INK) {
  const pts: Pt[] = []; for (let x = -10; x <= PW + 10; x += 10) { const u = x / PW, e = Math.min(1, Math.min(u, 1 - u) * 5); pts.push([x, y - (Math.sin(u * 7 + seed) * .5 + Math.sin(u * 15 + seed * 2.3) * .3 + Math.sin(u * 31 + seed) * .12 + .3) * amp * Math.max(0, e)]); }
  g.beginPath(); g.moveTo(-10, y + 150); pts.forEach(q => g.lineTo(...q)); g.lineTo(PW + 10, y + 150); g.closePath(); g.fillStyle = vgrad(g, y - amp, y + 130, [0, `rgba(${col},${a})`], [.5, `rgba(${col},${a * .45})`], [1, `rgba(${col},0)`]); g.fill();
}
/** one mountain: its outline, a wash that melts into mist at the foot, and 준법 strokes down its sides */
function mountain(g: G, pts: Pt[], foot: number, s: Season, dark = 1) {
  const top = Math.min(...pts.map(p => p[1])), c = curve(pts, 7), col = HILLC[s];
  g.save(); g.beginPath(); c.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.lineTo(c[c.length - 1][0], foot); g.lineTo(c[0][0], foot); g.closePath();
  g.save(); g.clip();
  // lift the paper first, so that a nearer mountain hides the one behind it
  g.fillStyle = vgrad(g, top, foot, [0, 'rgba(232,224,206,1)'], [.55, 'rgba(232,224,206,.92)'], [1, 'rgba(232,224,206,0)']); g.fillRect(-20, top - 20, PW + 40, foot - top + 20);
  g.fillStyle = vgrad(g, top, foot, [0, `rgba(${col},${.82 * dark})`], [.45, `rgba(${col},${.38 * dark})`], [.9, `rgba(${col},0)`]); g.fillRect(-20, top - 20, PW + 40, foot - top + 20);
  for (let i = 0; i < c.length; i += 2) {
    const [x, y] = c[i], span = foot - y; if (rnd() < .25 || span < 60) continue;
    const y0 = y + rr(4, 50), l = rr(24, Math.min(110, span * .4)), lean = rr(-10, 10); brush(g, [[x, y0], [x + lean * .6, y0 + l * .5], [x + lean, y0 + l]], rr(1.5, 6), s === 'winter' ? '70,72,84' : INK, rr(.1, .34) * dark);
  }
  if (s !== 'winter') for (let i = 0; i < 46; i++) { const q = c[Math.floor(rnd() * c.length)], y = q[1] + rr(6, 150); dab(g, q[0] + rr(-20, 20), y, rr(5, 11), rr(3, 5), rr(-.3, .3), s === 'autumn' && rnd() < .5 ? `rgba(172,72,44,${rr(.35, .7)})` : s === 'spring' && rnd() < .3 ? `rgba(224,150,166,${rr(.5, .8)})` : `rgba(30,44,38,${rr(.25, .55)})`); }
  else { g.fillStyle = vgrad(g, top, top + 130, [0, 'rgba(252,252,250,.95)'], [1, 'rgba(252,252,250,0)']); g.fillRect(-20, top - 20, PW + 40, 160); }
  g.restore(); g.restore();
  brush(g, pts, 8 * dark, INK, .8 * dark, .5);
}
const mistBand = (g: G, y: number, a: number, col = '240,234,220', n = 9) => { for (let i = 0; i < n; i++) bloom(g, rr(0, PW), y + rr(-22, 22), rr(150, 300), rr(16, 40), col, a * rr(.5, 1)); };
const ground = (s: Season) => `rgba(${LAND[s]},.9)`;
function tufts(g: G, x0: number, x1: number, y: (x: number) => number, s: Season, n: number) {
  for (let i = 0; i < n; i++) { const x = rr(x0, x1), y0 = y(x) + rr(-2, 26), h = rr(14, 34); for (let k = 0; k < 4; k++) brush(g, [[x + k * 3, y0], [x + k * 3 + rr(-3, 3), y0 - h * .6], [x + k * 3 + rr(-13, 13), y0 - h]], 3, s === 'autumn' ? '120,84,46' : s === 'winter' ? '120,116,110' : '40,62,44', .7); if ((s === 'spring' || s === 'summer') && rnd() < .45) dab(g, x + rr(-6, 10), y0 - h - 2, 4.5, 4.5, 0, s === 'spring' ? 'rgba(217,112,140,.95)' : 'rgba(236,228,206,.95)'); }
}
/** a stone with a lit top */
function rock(g: G, x: number, y: number, w: number, h: number, s: Season) {
  shape(g, [[x - w / 2, y], [x - w * .42, y - h * .6], [x - w * .1, y - h], [x + w * .3, y - h * .8], [x + w / 2, y - h * .2], [x + w * .46, y]], vgrad(g, y - h, y, [0, s === 'winter' ? '#f4f4f1' : '#d4cebf'], [1, '#8f8b85']), 5);
  for (let i = 0; i < 5; i++) { const xx = x + rr(-w * .3, w * .3); brush(g, [[xx, y - h * rr(.4, .7)], [xx + rr(-6, 6), y - h * .15]], rr(2, 4), INK, .35); }
}
const bankY = (x: number) => 872 - 46 * Math.exp(-Math.pow((x - 150) / 240, 2)) + 10 * Math.sin(x * .013);

const PARTS: Part[] = [
  // the sky, with the sun or the moon in it
  { z: 0, q: 0, draw(g, a, sx) {
    const k = a[0];
    if (k === 0) { g.fillStyle = vgrad(g, 0, 640, [0, 'rgba(128,146,170,.42)'], [.5, 'rgba(236,186,160,.5)'], [.8, 'rgba(240,206,170,.3)'], [1, 'rgba(240,206,170,0)']); g.fillRect(0, 0, PW, 640); }
    if (k === 1) { g.fillStyle = vgrad(g, 0, 560, [0, 'rgba(170,192,190,.34)'], [1, 'rgba(240,222,184,0)']); g.fillRect(0, 0, PW, 560); }
    if (k === 2) { g.fillStyle = vgrad(g, 0, 520, [0, 'rgba(140,176,184,.46)'], [1, 'rgba(190,206,200,0)']); g.fillRect(0, 0, PW, 520); }
    if (k === 3) { g.fillStyle = vgrad(g, 0, 760, [0, 'rgba(38,44,72,.9)'], [.55, 'rgba(66,74,102,.7)'], [1, 'rgba(90,96,118,0)']); g.fillRect(0, 0, PW, 760); }
    if (k === 0) { bloom(g, 560, 400, 230, 190, '236,140,96', .5); dab(g, 560, 392, 50, 50, 0, 'rgba(206,74,54,.92)'); }
    if (k === 1) { bloom(g, 590, 190, 170, 170, '230,130,90', .32); dab(g, 590, 190, 54, 54, 0, 'rgba(190,48,44,.94)'); }
    if (k === 2) { bloom(g, 580, 120, 260, 200, '255,250,232', .9); dab(g, 580, 116, 44, 44, 0, 'rgba(214,92,58,.85)'); }
    if (k === 3) { bloom(g, 575, 190, 260, 260, '246,238,214', .5); dab(g, 575, 190, 66, 66, 0, 'rgba(250,245,228,.98)'); dab(g, 556, 178, 13, 10, 0, 'rgba(200,190,168,.35)'); dab(g, 594, 208, 9, 8, 0, 'rgba(200,190,168,.3)'); for (let i = 0; i < 46; i++) { const r = rr(.8, 2.6); dab(g, rr(10, PW - 10), rr(10, 330), r, r, 0, `rgba(248,240,216,${rr(.4, .95)})`); } }
    void sx;
  } },
  { z: 1, q: 0, draw(g, a) { const n = a[0] === 3; ridge(g, 480, 76, 2.1, n ? .42 : .2, n ? '30,34,56' : '92,108,116'); ridge(g, 530, 60, 5.4, n ? .5 : .3, n ? '26,30,50' : '78,94,98'); } },
  // the weather behind the mountains
  { z: 2, q: 1, draw(g, a) {
    const k = a[1], n = a[0] === 3, c = n ? '150,156,178' : '250,247,238';
    if (k === 0) { g.fillStyle = vgrad(g, 0, 460, [0, 'rgba(70,76,90,.5)'], [1, 'rgba(110,116,124,0)']); g.fillRect(0, 0, PW, 460); for (let i = 0; i < 12; i++) bloom(g, rr(0, PW), rr(10, 130), rr(120, 230), rr(34, 64), '58,62,76', rr(.2, .4)); }
    if (k === 1) for (let i = 0; i < 5; i++) { const y = rr(70, 330), x = rr(-60, 420), l = rr(200, 420); for (let j = 0; j < 3; j++) brush(g, [[x + j * 30, y + j * 11], [x + l * .4, y - 14 + j * 11], [x + l * .8 + j * 20, y + 4 + j * 10], [x + l + j * 26, y - 10 + j * 10]], 6 - j, n ? '190,196,214' : '110,128,134', .26); }
    if (k === 2) for (const [x, y, s] of [[170, 150, 1], [430, 270, .8], [690, 330, .75]] as const) {
      for (const [dx, dy, r] of [[-70, 10, 44], [-26, -22, 56], [32, -30, 60], [84, 4, 46], [10, 14, 60]]) bloom(g, x + dx * s, y + dy * s, r * s * 1.25, r * s, c, .95);
      brush(g, [[x - 118 * s, y + 26 * s], [x - 104 * s, y - 14 * s], [x - 66 * s, y - 22 * s], [x - 40 * s, y - 62 * s], [x + 8 * s, y - 62 * s], [x + 30 * s, y - 84 * s], [x + 78 * s, y - 64 * s], [x + 92 * s, y - 32 * s], [x + 130 * s, y - 20 * s], [x + 126 * s, y + 22 * s]], 6, n ? '214,218,232' : '84,96,104', .6, .5);
    }
    if (k === 3) mistBand(g, 430, .7, n ? '150,156,178' : '244,239,226', 14);
  } },
  // the mountains
  { z: 3, q: 5, draw(g, a) {
    const s = seasonOf(a), k = a[5];
    if (k === 0) {
      mountain(g, [[330, 590], [400, 470], [470, 360], [540, 330], [610, 400], [690, 500], [760, 590]], 620, s, .7);
      mountain(g, [[70, 600], [120, 480], [170, 330], [232, 236], [280, 226], [318, 262], [330, 300], [372, 292], [402, 330], [450, 440], [510, 600]], 640, s);
      // the fall: bare paper between two dark lips of rock, threads of ink, spray at the foot
      const fall: Pt[] = [[312, 300], [346, 298], [352, 400], [346, 480], [364, 604], [296, 604], [306, 480], [302, 400]]; g.beginPath(); curve([...fall, fall[0]]).forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.fillStyle = 'rgba(250,248,240,.97)'; g.fill();
      brush(g, [[312, 298], [300, 400], [306, 480], [294, 590]], 7, INK, .75); brush(g, [[346, 296], [354, 400], [346, 480], [366, 590]], 7, INK, .75);
      for (let i = 0; i < 9; i++) { const x = 312 + i * 4.2; brush(g, [[x, rr(310, 380)], [x + rr(-3, 3), rr(420, 470)], [x + (i - 4) * 2.4, rr(530, 596)]], 1.8, '90,108,122', .5); }
      for (let i = 0; i < 7; i++) bloom(g, rr(270, 400), rr(586, 622), rr(40, 80), rr(18, 32), '250,248,242', .85);
    }
    if (k === 1) for (const [x, y, w, d] of [[170, 330, 170, .72], [640, 300, 180, .78], [405, 214, 210, 1]] as const) mountain(g, [[x - w, 610], [x - w * .62, y + (610 - y) * .56], [x - w * .3, y + 60], [x - w * .1, y + 6], [x, y], [x + w * .1, y + 6], [x + w * .3, y + 60], [x + w * .62, y + (610 - y) * .56], [x + w, 610]], 640, s, d);
    if (k === 2) for (const [x, y, w, d] of [[250, 370, 260, .7], [590, 390, 250, .78], [420, 455, 270, 1]] as const) mountain(g, [[x - w, 620], [x - w * .8, y + (620 - y) * .5], [x - w * .45, y + 34], [x, y], [x + w * .45, y + 34], [x + w * .8, y + (620 - y) * .5], [x + w, 620]], 640, s, d);
    if (k === 3) {
      for (const [x, y, w, d] of [[560, 300, 58, .66], [250, 330, 54, .7], [640, 380, 60, .85], [340, 176, 66, 1], [452, 262, 58, .95]] as const) mountain(g, [[x - w * 1.25, 620], [x - w, y + 210], [x - w * 1.02, y + 90], [x - w * .62, y + 26], [x - w * .2, y - 4], [x + w * .28, y + 8], [x + w * .74, y + 48], [x + w * .9, y + 130], [x + w * 1.05, y + 230], [x + w * 1.3, 620]], 650, s, d);
      for (const [x, y] of [[300, 400], [560, 440], [420, 500]]) { bloom(g, x, y, 190, 26, '248,244,234', .95); bloom(g, x + 60, y + 14, 150, 20, '248,244,234', .9); }
    }
    mistBand(g, 606, .75, a[0] === 3 ? '120,126,150' : '243,237,223');
  } },
  // the water, the far bank and what stands on it
  { z: 4, q: 3, draw(g, a) {
    const s = seasonOf(a), k = a[3];
    g.fillStyle = vgrad(g, 620, 900, [0, 'rgba(150,176,180,0)'], [.25, 'rgba(138,166,172,.5)'], [1, 'rgba(120,150,158,.35)']); g.fillRect(0, 620, PW, 280);
    for (let i = 0; i < 44; i++) { const y = rr(660, 850), x = rr(-20, PW), l = rr(30, 130) * (y - 560) / 240; brush(g, [[x, y], [x + l * .5, y - rr(1, 4)], [x + l, y]], rr(1.5, 3.4), '52,72,84', rr(.16, .4)); }
    const bank = (x0: number, x1: number, y: number, h: number) => { const w = x1 - x0; shape(g, [[x0, y], [x0 + w * .12, y - h * .55], [x0 + w * .35, y - h], [x0 + w * .65, y - h * .95], [x0 + w * .88, y - h * .5], [x1, y], [x0 + w * .7, y + 16], [x0 + w * .3, y + 14]], ground(s), 5); tufts(g, x0 + 30, x1 - 30, () => y - h * .45, s, Math.round(w / 40)); };
    if (k === 0) {
      bank(370, 790, 706, 54);
      const w = '#e9dfc8', x = 575, y = 664;   // earth walls, paper door, a thick round thatch, smoke from the chimney
      poly(g, [[x - 92, y], [x - 92, y - 68], [x + 92, y - 68], [x + 92, y]], w, 5); poly(g, [[x - 22, y], [x - 22, y - 50], [x + 24, y - 50], [x + 24, y]], a[0] === 3 ? '#f4c878' : '#f6efdc', 4); brush(g, [[x + 1, y], [x + 1, y - 50]], 3); brush(g, [[x - 22, y - 26], [x + 24, y - 26]], 2.5); poly(g, [[x - 70, y - 22], [x - 70, y - 48], [x - 42, y - 48], [x - 42, y - 22]], a[0] === 3 ? '#f4c878' : '#f6efdc', 3.5);
      shape(g, [[x - 134, y - 56], [x - 104, y - 100], [x - 56, y - 136], [x, y - 146], [x + 56, y - 136], [x + 104, y - 100], [x + 134, y - 56], [x + 60, y - 64], [x - 60, y - 64]], s === 'winter' ? '#f6f6f3' : '#c3a672', 7);
      for (let i = 0; i < 26; i++) { const u = rr(-1, 1); brush(g, [[x + u * 50, y - 134 + Math.abs(u) * 14], [x + u * 118, y - 66]], 2, s === 'winter' ? '150,150,150' : '96,72,40', .4); }
      for (let i = 0; i < 8; i++) bloom(g, x + 104 + i * 9 + Math.sin(i) * 12, y - 96 - i * 26, 14 + i * 5, 12 + i * 4, a[0] === 3 ? '196,200,214' : '120,120,124', .34 - i * .03);
      for (let i = 0; i < 9; i++) { const xx = 395 + i * 11; brush(g, [[xx, y + 24], [xx + rr(-2, 2), y - 12]], 4, '72,52,38', .85); } brush(g, [[388, y + 4], [490, y + 2]], 4, '72,52,38', .85);
    }
    if (k === 1) {
      bank(-60, 250, 716, 40); bank(560, 860, 706, 46);
      const arch: Pt[] = [[196, 700], [270, 652], [350, 626], [420, 618], [490, 624], [566, 648], [630, 692]];
      shape(g, [...arch, [630, 716], [560, 708], [500, 690], [420, 674], [340, 690], [280, 712], [196, 722]], '#cfc8ba', 6);
      dab(g, 420, 724, 100, 50, 0, 'rgba(96,120,130,.34)'); brush(g, [[322, 726], [350, 696], [420, 676], [492, 696], [520, 724]], 6);
      for (let i = 0; i < 13; i++) { const u = i / 12, x = lerp(215, 612, u), y = 698 - Math.sin(u * Math.PI) * 74; brush(g, [[x, y], [x + rr(-2, 2), y + 22 + Math.sin(u * Math.PI) * 10]], 3, INK, .5); }
      brush(g, arch.map(([x, y]) => [x, y - 22] as Pt), 6, INK, .85, .3); for (const i of [0, 1, 2, 3, 4, 5, 6]) brush(g, [arch[i], [arch[i][0], arch[i][1] - 30]], 7, INK, .8, .2);
      brush(g, [[640, 694], [700, 680], [740, 664], [810, 656]], 22, '236,226,202', .9); // the path that goes on
    }
    if (k === 2) {
      bank(520, 860, 704, 44);
      for (const [x, y] of [[560, 742], [612, 746], [505, 738]]) brush(g, [[x, y - 34], [x, y + 16]], 9, '64,46,36', .9, .2);
      poly(g, [[470, 700], [660, 690], [666, 706], [470, 716]], '#9a7a58', 5); for (let i = 0; i < 8; i++) brush(g, [[488 + i * 22, 699 - i], [488 + i * 22, 714 - i]], 2.5, INK, .5);
      // the empty boat, its oar laid down, tied to the jetty
      g.save(); g.translate(56, -26);
      bloom(g, 350, 772, 150, 14, '40,56,66', .4);
      shape(g, [[232, 734], [262, 766], [330, 780], [408, 776], [458, 752], [474, 722], [420, 742], [330, 750], [270, 746]], '#7c5a40', 7); brush(g, [[252, 746], [330, 760], [420, 754], [466, 730]], 3.5, '232,214,180', .6);
      brush(g, [[290, 752], [370, 712], [446, 668]], 6, '84,60,44', .95, .2); brush(g, [[470, 726], [500, 744], [508, 716]], 3, INK, .7); g.restore();
      for (let i = 0; i < 13; i++) { const x = 690 + rr(-20, 100), y = rr(716, 742), h = rr(60, 130); brush(g, [[x, y], [x + rr(-4, 8), y - h * .6], [x + rr(4, 24), y - h]], 4, s === 'winter' ? '130,122,110' : '74,92,62', .85); if (rnd() < .5) dab(g, x + 14, y - h, 5, 15, .3, 'rgba(122,82,52,.9)'); }
    }
    if (k === 3) {
      rock(g, 580, 726, 330, 84, s); rock(g, 430, 730, 90, 44, s);
      const x = 580, y = 648, wood = '#8a4a34'; poly(g, [[x - 104, y], [x + 104, y], [x + 104, y - 14], [x - 104, y - 14]], '#a08266', 5);
      for (const dx of [-88, -32, 32, 88]) brush(g, [[x + dx, y - 14], [x + dx, y - 104]], 11, '122,56,40', .95, .1);
      brush(g, [[x - 88, y - 40], [x - 32, y - 40]], 5, '122,56,40', .9, .2); brush(g, [[x + 32, y - 40], [x + 88, y - 40]], 5, '122,56,40', .9, .2); void wood;
      poly(g, [[x - 98, y - 102], [x + 98, y - 102], [x + 94, y - 116], [x - 94, y - 116]], '#4f8478', 4);
      shape(g, [[x - 152, y - 122], [x - 96, y - 122], [x, y - 114], [x + 96, y - 122], [x + 152, y - 122], [x + 92, y - 156], [x + 40, y - 190], [x, y - 214], [x - 40, y - 190], [x - 92, y - 156]], s === 'winter' ? '#eeeeec' : '#565962', 7);
      for (let i = -6; i <= 6; i++) brush(g, [[x + i * 5, y - 200 + Math.abs(i) * 3], [x + i * 19, y - 124]], 2.4, INK, .5); dab(g, x, y - 218, 8, 11, 0, `rgba(${INK},.95)`);
      if (a[0] === 3 || a[0] === 0) { bloom(g, x, y - 72, 90, 70, '255,196,110', .7); dab(g, x, y - 78, 11, 15, 0, 'rgba(206,64,44,.98)'); }
    }
    mistBand(g, 636, .4, a[0] === 3 ? '120,126,150' : '243,237,223', 5);
  } },
  // an animal
  { z: 5, q: 4, draw(g, a, sx) {
    const k = a[4];
    if (k === 0) {
      const x = a[3] === 2 ? 236 : 330, y = 800; for (const [dx, b] of [[0, 0], [16, 1]]) brush(g, [[x + dx, y - 66], [x + dx + b * 2, y - 30], [x + dx - 2, y + 8]], 4, INK, .95, .2);
      brush(g, [[x - 30, y + 8], [x + 44, y + 8]], 2.5, '52,72,84', .5);
      shape(g, [[x - 50, y - 74], [x - 20, y - 108], [x + 24, y - 108], [x + 48, y - 88], [x + 22, y - 64], [x - 20, y - 62]], '#f8f6ef', 5); shape(g, [[x - 66, y - 60], [x - 30, y - 96], [x - 10, y - 84], [x - 30, y - 64]], `rgba(${INK},.92)`, 0);
      brush(g, [[x + 40, y - 92], [x + 62, y - 124], [x + 48, y - 158], [x + 62, y - 184]], 14, INK, .92, .3); brush(g, [[x + 38, y - 94], [x + 58, y - 120], [x + 52, y - 140]], 9, '248,246,239', 1, .3);
      dab(g, x + 64, y - 186, 12, 10, 0, '#f8f6ef'); dab(g, x + 64, y - 194, 8, 5, 0, '#c0322a'); brush(g, [[x + 72, y - 186], [x + 108, y - 178]], 5, '90,84,60', .95); dab(g, x + 67, y - 187, 2, 2, 0, `rgba(${INK},1)`);
    }
    if (k === 1) for (let i = 0; i < 13; i++) {
      const u = i / 12, x = 150 + u * 400 + rr(-14, 14), y = 330 - Math.sin(u * 2.7) * 130 + rr(-18, 18), s = rr(11, 20), up = rr(.4, 1); const col = a[0] === 3 ? '232,228,216' : INK;
      brush(g, [[x - s * 1.5, y - s * up], [x - s * .6, y - s * .5 * up], [x, y]], 5, col, .92, .6); brush(g, [[x, y], [x + s * .7, y - s * .6 * up], [x + s * 1.6, y - s * .9 * up]], 5, col, .92, .6); dab(g, x + 2, y + 1, 5, 3, .2, `rgba(${col},.95)`);
    }
    if (k === 2) {
      const x = a[3] === 2 ? 206 : 236, y = 806, fur = '#b98a5e'; bloom(g, x, y + 4, 90, 12, '40,56,66', .35);
      shape(g, [[x - 96, y + 12], [x - 60, y - 14], [x + 40, y - 14], [x + 90, y + 6], [x + 30, y + 20], [x - 50, y + 20]], ground(seasonOf(a)), 5);
      for (const dx of [-38, -24, 22, 34]) brush(g, [[x + dx, y - 50], [x + dx + 1, y - 26], [x + dx - 1, y]], 9, '128,88,58', 1, .15);
      shape(g, [[x - 54, y - 78], [x - 20, y - 94], [x + 26, y - 92], [x + 46, y - 74], [x + 34, y - 46], [x - 30, y - 44], [x - 52, y - 56]], fur, 5.5);
      shape(g, [[x + 24, y - 84], [x + 46, y - 128], [x + 64, y - 128], [x + 58, y - 74]], fur, 5); shape(g, [[x + 40, y - 142], [x + 60, y - 158], [x + 84, y - 146], [x + 96, y - 130], [x + 74, y - 122], [x + 48, y - 124]], fur, 5);
      brush(g, [[x + 48, y - 146], [x + 28, y - 162]], 9, '150,106,70', 1); for (const d of [0, 14]) { brush(g, [[x + 56 + d, y - 154], [x + 48 + d * 1.6, y - 186], [x + 58 + d * 1.8, y - 208]], 5, '84,62,46', 1); brush(g, [[x + 50 + d * 1.6, y - 180], [x + 70 + d * 1.6, y - 196]], 4, '84,62,46', 1); }
      dab(g, x + 74, y - 142, 3.4, 4, 0, `rgba(${INK},1)`); dab(g, x + 94, y - 131, 4, 3, 0, `rgba(${INK},1)`); for (let i = 0; i < 9; i++) dab(g, x + rr(-40, 26), y - rr(58, 86), 4, 3.4, 0, 'rgba(246,236,214,.95)'); dab(g, x - 54, y - 74, 8, 9, 0, '#f6eedc');
    }
    if (k === 3) for (let i = 0; i < 5; i++) {
      const s = i ? .52 : 1, x = 330 - (i ? 56 + i * 40 : 0), y = 802 + (i % 2) * 5 - (i ? 0 : 4); brush(g, [[x - 60 * s, y + 12 * s], [x, y + 17 * s], [x + 60 * s, y + 11 * s]], 3, '52,72,84', .5);
      shape(g, [[x - 48 * s, y - 14 * s], [x - 26 * s, y + 8 * s], [x + 22 * s, y + 10 * s], [x + 38 * s, y - 8 * s], [x + 12 * s, y - 24 * s], [x - 26 * s, y - 20 * s]], i ? '#e9c86a' : '#a98a66', 4.5 * Math.sqrt(s)); shape(g, [[x + 16 * s, y - 20 * s], [x + 18 * s, y - 50 * s], [x + 40 * s, y - 56 * s], [x + 52 * s, y - 40 * s], [x + 38 * s, y - 14 * s]], i ? '#f0d47c' : '#3f7464', 4.5 * Math.sqrt(s));
      brush(g, [[x + 50 * s, y - 40 * s], [x + 72 * s, y - 36 * s]], 9 * s, '214,132,48', 1, .3); dab(g, x + 40 * s, y - 44 * s, 3.4 * s, 3.8 * s, 0, `rgba(${INK},1)`);
    }
    void sx;
  } },
  // the near bank and the tree that leans over it: the season
  { z: 7, q: 2, draw(g, a) {
    const s = seasonOf(a), pts: Pt[] = []; for (let x = -20; x <= PW + 20; x += 40) pts.push([x, bankY(x)]);
    g.beginPath(); g.moveTo(-20, PH + 10); curve(pts).forEach(q => g.lineTo(...q)); g.lineTo(PW + 20, PH + 10); g.closePath(); g.fillStyle = vgrad(g, 820, PH, [0, `rgba(${LAND[s]},1)`], [1, `rgba(${LAND[s]},.72)`]); g.fill(); brush(g, pts, 7, INK, .8, .1);
    for (let i = 0; i < 20; i++) { const x = rr(0, PW), y = bankY(x) + rr(20, 110); brush(g, [[x, y], [x + rr(20, 60), y - 3], [x + rr(70, 120), y + 2]], rr(2, 5), s === 'winter' ? '150,154,160' : '60,64,44', .22); }
    tufts(g, 0, PW, bankY, s, 22);
    // the trunk
    const bark = s === 'winter' ? '104,58,42' : '62,46,38', T: Pt[] = s === 'winter' ? [[96, 890], [70, 740], [120, 600], [84, 460], [132, 330], [120, 240]] : [[90, 890], [104, 760], [72, 630], [108, 500], [140, 390]];
    const limb = (p: Pt[], w: number) => { brush(g, p, w + 7, INK, .95, .5); brush(g, p, w, bark, 1, .5); };
    limb([T[0], [T[0][0] - 46, 900]], 22); limb([T[0], [T[0][0] + 50, 896]], 20); limb(T, 38);
    for (let i = 0; i < 16; i++) { const y = rr(480, 860); const x = 88 + rr(-12, 12); brush(g, [[x, y], [x + rr(4, 12), y - rr(8, 20)]], 2.6, INK, .55); }
    if (s === 'winter') {
      const pads: [number, number, number][] = [[120, 230, 120], [250, 318, 112], [20, 360, 96], [262, 452, 104], [10, 520, 84]];
      limb([[104, 400], [180, 360], [250, 330]], 14); limb([[90, 500], [180, 480], [260, 466]], 14); limb([[84, 460], [50, 410], [20, 374]], 12);
      for (const [x, y, r] of pads) {
        const o: Pt[] = []; for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; o.push([x + Math.cos(t) * r * rr(.9, 1.1), y + Math.sin(t) * r * .4 * rr(.85, 1.15)]); }
        shape(g, o, 'rgba(44,66,58,.95)', 6); for (let i = 0; i < 60; i++) { const t = rnd() * TAU, l = Math.sqrt(rnd()) * r * .9, xx = x + Math.cos(t) * l, yy = y + Math.sin(t) * l * .38; brush(g, [[xx, yy], [xx + rr(-9, 9), yy - 13]], 2, '16,26,24', .6); }
        shape(g, [[x - r * .92, y - r * .08], [x - r * .6, y - r * .36], [x, y - r * .48], [x + r * .6, y - r * .36], [x + r * .92, y - r * .06], [x + r * .4, y - r * .14], [x - r * .3, y - r * .1]], 'rgba(252,252,250,.98)', 0);
      }
    } else if (s === 'summer') {
      const tips: Pt[] = [[250, 300], [330, 372], [60, 290], [170, 262], [-6, 360]]; for (const t of tips) limb([[140, 400], [(140 + t[0]) / 2, t[1] - 10], t], 12);
      for (const [x, y] of tips) bloom(g, x, y + 50, 100, 70, '92,132,88', .45);
      for (let i = 0; i < 96; i++) { const t = tips[i % tips.length], x = t[0] + rr(-74, 74), y = t[1] + rr(-34, 34) + Math.abs(x - t[0]) * .25, l = rr(110, 300), sw = rr(4, 30); const c: Pt[] = [[x, y], [x + sw * .4, y + l * .5], [x + sw, y + l]]; brush(g, c, 2.4, '52,84,56', .8); for (let k = 1; k < l / 17; k++) { const u = k * 17 / l, xx = x + sw * u * u * .9, yy = y + l * u; dab(g, xx + (k % 2 ? 5 : -5), yy, 7.5, 2.5, k % 2 ? .95 : 2.2, `rgba(${k % 3 ? '74,114,72' : '126,158,96'},.88)`); } }
    } else {
      const col = s === 'spring' ? ['240,186,198', '250,218,222', '224,140,162'] : ['190,62,38', '222,120,44', '150,44,36'];
      const tips: Pt[] = [[70, 260], [190, 220], [300, 292], [352, 400], [-10, 350], [230, 360], [60, 420]];
      for (const t of tips) limb([[128, 440], [(128 + t[0]) / 2 + rr(-20, 20), (440 + t[1]) / 2 - 16], t], 13);
      for (const [x, y] of tips) { bloom(g, x, y, 116, 84, col[0], .6); }
      for (const [x, y] of tips) for (let i = 0; i < 74; i++) { const t = rnd() * TAU, l = Math.sqrt(rnd()) * 96, xx = x + Math.cos(t) * l, yy = y + Math.sin(t) * l * .68, c = col[Math.floor(rnd() * 3)];
        if (s === 'spring') { const r = rr(3.4, 5.6); for (let p = 0; p < 5; p++) dab(g, xx + Math.cos(p * 1.257 + t) * r, yy + Math.sin(p * 1.257 + t) * r, r * .82, r * .7, 0, `rgba(${c},.95)`); if (rnd() < .5) dab(g, xx, yy, 1.8, 1.8, 0, 'rgba(150,48,72,.9)'); }
        else { for (let p = 0; p < 5; p++) { const an = -Math.PI / 2 + (p - 2) * .6 + (t - 3) * .25; dab(g, xx + Math.cos(an) * 6, yy + Math.sin(an) * 6, 7, 2.6, an, `rgba(${c},.92)`); } } }
      for (const [x, y] of tips) for (let i = 0; i < 5; i++) { const xx = x + rr(-80, 80), yy = y + rr(-50, 50); brush(g, [[xx, yy], [xx + rr(-22, 22), yy - rr(8, 26)]], 3, INK, .6); }
    }
  } },
  // something small
  { z: 8, q: 6, draw(g, a) {
    const s = seasonOf(a), k = a[6];
    if (k === 1) for (let i = 0; i < 9; i++) { const x = 500 + rr(-60, 280), y = 776 + rr(0, 62), r = rr(26, 48); shape(g, [[x - r, y], [x - r * .5, y - r * .3], [x + r * .5, y - r * .32], [x + r, y], [x + r * .4, y + r * .28], [x - r * .5, y + r * .26]], s === 'autumn' ? '#a08a52' : s === 'winter' ? '#b9b7a8' : '#6f9a72', 4); brush(g, [[x, y], [x + r * .7, y - r * .1]], 2, INK, .4); brush(g, [[x, y], [x - r * .6, y + r * .1]], 2, INK, .4);
      if (i % 3 === 0) { brush(g, [[x + 6, y - 4], [x + 10, y - 40]], 4, '74,106,72', .95, .2); for (let p = -2; p <= 2; p++) dab(g, x + 10 + p * 6, y - 52 + Math.abs(p) * 4, 6, 16, p * .35, p % 2 ? '#eaa9b8' : '#f6d3da'); brush(g, [[x - 6, y - 46], [x + 10, y - 70], [x + 26, y - 46]], 2.4, INK, .6); } }
    if (k === 2) {
      const x = 700, y = 900; poly(g, [[x - 38, y], [x + 38, y], [x + 30, y - 18], [x - 30, y - 18]], '#a7a297', 5); poly(g, [[x - 13, y - 18], [x + 13, y - 18], [x + 11, y - 82], [x - 11, y - 82]], '#b8b3a7', 5); poly(g, [[x - 34, y - 82], [x + 34, y - 82], [x + 27, y - 96], [x - 27, y - 96]], '#a7a297', 5); poly(g, [[x - 25, y - 96], [x + 25, y - 96], [x + 25, y - 142], [x - 25, y - 142]], '#c4bfb2', 5); poly(g, [[x - 12, y - 102], [x + 12, y - 102], [x + 12, y - 136], [x - 12, y - 136]], '#ffd68a', 3);
      shape(g, [[x - 54, y - 138], [x - 20, y - 156], [x, y - 172], [x + 20, y - 156], [x + 54, y - 138], [x, y - 144]], s === 'winter' ? '#f4f4f1' : '#8f8b85', 6); dab(g, x, y - 176, 7, 9, 0, `rgba(${INK},.95)`);
    }
    if (k === 3) for (let i = 0; i < 74; i++) { const x = rr(-10, PW + 10), y = rr(120, 940), z = rr(.6, 1.35), t = rr(-1, 1);
      if (s === 'spring') { dab(g, x, y, 8 * z, 4.6 * z, t, `rgba(${rnd() < .5 ? '240,176,192' : '250,212,220'},.95)`); }
      else if (s === 'autumn') for (let p = 0; p < 5; p++) { const an = t * 3 + (p - 2) * .62; dab(g, x + Math.cos(an) * 6 * z, y + Math.sin(an) * 6 * z, 7 * z, 2.6 * z, an, `rgba(${i % 2 ? '196,66,40' : '224,128,48'},.94)`); }
      else if (s === 'summer') dab(g, x, y, 12 * z, 3.4 * z, t + .6, `rgba(${i % 2 ? '86,126,78' : '136,164,100'},.92)`);
      else { const r = rr(3, 7); dab(g, x, y, r, r, 0, 'rgba(255,255,255,.95)'); } }
  } },
  // the time of day falls over all of it
  { z: 9, q: 0, draw(g, a) { if (a[0] === 3) { g.fillStyle = 'rgba(34,40,70,.36)'; g.fillRect(0, 440, PW, PH - 440); g.fillStyle = vgrad(g, 240, 440, [0, 'rgba(34,40,70,0)'], [1, 'rgba(34,40,70,.36)']); g.fillRect(0, 240, PW, 200); } if (a[0] === 0) { g.fillStyle = vgrad(g, 300, PH, [0, 'rgba(236,160,120,0)'], [1, 'rgba(110,96,130,.16)']); g.fillRect(0, 300, PW, 700); } } },
  // what gives light shines over the dusk
  { z: 10, q: 6, draw(g, a) {
    if (a[6] === 2) { bloom(g, 700, 781, 170, 150, '255,190,96', a[0] === 3 ? .7 : .4); }
    if (a[6] === 0) for (let i = 0; i < 40; i++) { const x = rr(20, PW - 20), y = rr(470, 930), r = rr(9, 22); bloom(g, x, y, r * 1.5, r * 1.5, a[0] === 3 ? '222,240,130' : '226,206,90', .85); dab(g, x, y, r * .22, r * .22, 0, 'rgba(255,255,226,1)'); }
  } },
  { z: 11, q: 3, draw(g, a) { if (a[0] === 3 && a[3] === 0) bloom(g, 575, 636, 120, 70, '255,196,110', .55); if (a[0] === 3 && a[3] === 3) bloom(g, 580, 570, 150, 110, '255,190,100', .55); } },
  // the weather in front
  { z: 13, q: 1, draw(g, a, sx) {
    const k = a[1], s = seasonOf(a), n = a[0] === 3;
    if (k === 0 && s === 'winter' && a.length > 2) for (let i = 0; i < 230; i++) { const r = rr(2, 7.5); dab(g, rr(0, PW), rr(0, PH), r, r, 0, `rgba(255,255,255,${rr(.6, .98)})`); }
    else if (k === 0) for (let i = 0; i < 190; i++) { const x = rr(-20, PW + 40), y = rr(-40, PH), l = rr(36, 96); g.strokeStyle = `rgba(${n ? '206,214,230' : '58,68,86'},${rr(.16, .46)})`; g.lineWidth = rr(1.2, 2.8); g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x - sx * l * .16, y + l); g.stroke(); }
    if (k === 3) { mistBand(g, 640, .8, n ? '146,152,176' : '245,240,228', 12); mistBand(g, 770, .55, n ? '146,152,176' : '245,240,228', 8); }
  } },
];

// ------------------------------------------------------------ the little figure
const figs = new Map<number, HTMLImageElement>();
/** fetch a type's figure (four poses side by side); resolves whether or not it arrives */
export function figure(ty: number): Promise<HTMLImageElement | null> {
  let im = figs.get(ty); if (!im) { im = new Image(); im.src = `${import.meta.env.BASE_URL}fig/${ty}.webp`; figs.set(ty, im); }
  const i = im; return i.decode().then(() => i).catch(() => null);
}
const ME = { x: 470, y: 962, s: 300 };
function drawMe(g: G, a: number[], ty: number) {
  const put = (t: number, pose: number, x: number, y: number, s: number, flip = false) => { const im = figs.get(t); if (!im?.complete || !im.naturalWidth) return; const F = im.naturalHeight; bloom(g, x, y - s * .12, s * .32, s * .07, '30,28,36', .4); g.save(); g.translate(x, y); if (flip) g.scale(-1, 1); g.drawImage(im, pose * F, 0, F, F, -s / 2, -s, s, s); g.restore(); };
  if (a[7] === 1) { const [p, q] = bestWith(TYPES[ty]); put(p.id, 2, ME.x + 176, ME.y - 34, 220, true); put(q.id, 1, ME.x - 172, ME.y - 40, 216); }   // the friends who came
  put(ty, a[7], ME.x, ME.y + (a[7] === 3 ? 14 : 0), ME.s);
}
/** A type's portrait, for when the picture is finished and its person comes close: modelled and painted beforehand
 *  (tools/portraits), one still picture each, fetched only when it is about to be looked at. 12: nobody yet, a shape
 *  in pale ink. Resolves whether or not it arrives; without it the little figure stays. */
const faces = new Map<number, Promise<HTMLImageElement | null>>();
export function portrait(ty: number) {
  let p = faces.get(ty);
  if (!p) { p = new Promise(ok => { const im = new Image(); const end = (v: HTMLImageElement | null) => { if (!v) faces.delete(ty); ok(v); }; im.onload = () => im.decode().then(() => end(im), () => end(im)); im.onerror = () => end(null); setTimeout(() => ok(im.complete && im.naturalWidth ? im : null), 9000); im.src = `${import.meta.env.BASE_URL}portrait/${ty}.webp`; }); faces.set(ty, p); }
  return p;
}
const CLOSE = { w: 690, x: 400, y: 1012 };   // how large they sit in the painting: the width of the sheet, its middle, its foot
/** someone close, lit by the painting's own sky */
function drawClose(g: G, a: number[], im: HTMLImageElement, x = CLOSE.x, pale = 1) {
  const w = CLOSE.w, h = w * im.naturalHeight / im.naturalWidth, [c, h2] = mk(w, Math.round(h)); h2.drawImage(im, 0, 0, w, h); h2.globalCompositeOperation = 'source-atop';
  const tint = a[0] === 3 ? 'rgba(44,50,92,.10)' : a[0] === 0 ? 'rgba(226,150,110,.08)' : ''; if (tint) { h2.fillStyle = tint; h2.fillRect(0, 0, w, h); }
  g.save(); g.globalAlpha = pale; if (pale === 1) bloom(g, x, CLOSE.y - h * .115, w * .44, 56, a[0] === 3 ? '16,18,34' : '34,34,40', .42); g.drawImage(c, x - w / 2, CLOSE.y - h); g.restore(); c.width = c.height = 0;
}
/** whose figures a painting needs */
export const castOf = (a: number[], ty: number) => a[7] === 1 ? [ty, ...bestWith(TYPES[ty]).map(t => t.id)] : [ty];

// ------------------------------------------------------------ putting it together
let paperC: HTMLCanvasElement | null = null;
const paper = () => paperC ||= paperArt(512, '#eae2cf');
const mk = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };
function hanji(g: G, w: number, h: number) { g.fillStyle = g.createPattern(paper(), 'repeat')!; g.fillRect(0, 0, w, h); }
/** the painting's seal and title, written down the side the sun is not on */
function inscribe(g: G, a: number[], t: WType, x: number, dark: boolean) {
  const [s1, s2] = [`${SKY_K[a[0]]} ${PLACE_K[a[3]]}의`, ME_K[a[7]]]; g.save(); g.textAlign = 'center'; g.font = '50px "Nanum Brush Script", serif';
  const col = (s: string, cx: number, y0: number) => { let y = y0; for (const ch of s) { if (ch === ' ') { y += 18; continue; } g.lineWidth = 7; g.lineJoin = 'round'; g.strokeStyle = dark ? 'rgba(52,58,86,.55)' : 'rgba(234,226,207,.75)'; g.strokeText(ch, cx, y); g.fillStyle = dark ? '#f2ead6' : '#1b1820'; g.fillText(ch, cx, y); y += 42; } return y; };
  col(s1, x, 82); const y = col(s2, x - 50, 120);
  g.restore(); stamp(g, t, x - 69, y - 26);
}
/** the type's two characters, in red */
function stamp(g: G, t: WType, x: number, y: number) {
  g.save(); g.textAlign = 'center'; g.fillStyle = '#b3262b'; g.fillRect(x, y, 38, 68); g.fillStyle = '#f2ead6'; g.font = '700 27px "Gowun Batang", serif'; [...t.seal].forEach((ch, i) => g.fillText(ch, x + 19, y + 29 + i * 30)); g.restore();
}
/** the characters a painting writes on itself, so their font slices can be fetched first */
export const scrollText = (a: number[], t: WType) => titleOf(a) + t.seal + '이 자리에 내 그림을 이어요';

const seedFor = (p: Part, a: number[]) => srand(100 + PARTS.indexOf(p) * 37 + a[p.q] * 11 + a[0] * 5);
/** Each part is painted once on a sheet of its own; the sheets are laid over each other, and a new part spreads into
 *  the paper like wet ink. */
export class Scroll {
  a: number[] = []; ty = -1;
  private sheets = new Map<Part, { c: HTMLCanvasElement; key: string; t0: number }>();
  private me: { c: HTMLCanvasElement; t0: number } | null = null;
  private raf = 0; private tmp = mk(PW, PH); private view: HTMLCanvasElement | null = null;
  /** attach to a canvas on the page */
  on(c: HTMLCanvasElement) { this.view = c; c.width = PW; c.height = PH; this.kick(); return this; }
  /** show these answers; parts that changed spread in (or are simply there, with still) */
  set(a: number[], ty = -1, still = false) {
    this.a = a.slice(); this.ty = ty; const now = still ? -1e9 : performance.now();
    for (const p of PARTS) {
      if (p.q >= a.length) { this.sheets.delete(p); continue; }
      // what a sheet depends on: its own answer, the sky's and the season's (rain turns to snow when winter comes)
      const key = [a[p.q], a[0], p.q === 0 ? '' : p.q === 1 ? a[1] === 0 && a[2] === 2 : a[2]].join(), old = this.sheets.get(p);
      if (old?.key === key) continue;
      const [c, g] = mk(PW, PH); seedFor(p, a); g.save(); p.draw(g, a, 1); g.restore();
      if (old) old.c.width = old.c.height = 0;
      this.sheets.set(p, { c, key, t0: now });
    }
    this.me = null;
    if (a.length === N && ty >= 0) { const [c, g] = mk(PW, PH); drawMe(g, a, ty); this.me = { c, t0: now + (still ? 0 : 150) }; }
    this.kick();
  }
  /** all parts laid down; returns whether any is still spreading */
  paint(g: G, now = performance.now()) {
    let busy = false; hanji(g, PW, PH);
    const list = [...PARTS.filter(p => this.sheets.has(p)).map(p => ({ z: p.z, q: p.q, ...this.sheets.get(p)! })), ...(this.me ? [{ z: 12, q: 7, ...this.me }] : [])].sort((x, y) => x.z - y.z);
    for (const s of list) {
      const k = clamp((now - s.t0) / 1500, 0, 1); if (k >= 1) { g.drawImage(s.c, 0, 0); continue; } busy = true; if (k <= 0) continue;
      const [tc, tg] = this.tmp; tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, PW, PH); srand(7 + s.q * 13);
      for (let i = 0; i < 15; i++) { const x = rr(0, PW), y = rr(0, PH), d = rnd() * .35, r = 620 * Math.pow(clamp((k - d) / (1 - d), 0, 1), 1.3) + 1; bloom(tg, x, y, r, r * rr(.75, 1), '0,0,0', 1); }
      if (k > .6) { tg.fillStyle = `rgba(0,0,0,${(k - .6) / .4})`; tg.fillRect(0, 0, PW, PH); }
      tg.globalCompositeOperation = 'source-in'; tg.drawImage(s.c, 0, 0); g.drawImage(tc, 0, 0);
    }
    return busy;
  }
  /** give the memory back */
  drop() { cancelAnimationFrame(this.raf); this.view = null; for (const s of this.sheets.values()) s.c.width = s.c.height = 0; this.sheets.clear(); this.me = null; this.a = []; }
  private kick() { cancelAnimationFrame(this.raf); const step = () => { const c = this.view; if (!c) return; if (this.paint(c.getContext('2d')!)) this.raf = requestAnimationFrame(step); }; step(); }
}

/** a finished painting laid down in one go, on a single sheet (the same as a Scroll that has settled) */
function lay(g: G, a: number[], ty: number, mirror = false, near: HTMLImageElement | null = null) {
  g.save(); if (mirror) { g.translate(PW, 0); g.scale(-1, 1); }
  let me = false; const veil = (p: Part) => !!near && p.q === 1 && a[1] === 3;   // mist drifts behind someone who is close, not across them
  for (const p of near ? [...PARTS.filter(p => p.z <= 12 || veil(p)), ...PARTS.filter(p => p.z > 12 && !veil(p))] : PARTS) { if (p.z > 12 && !veil(p) && !me) { me = true; if (near) { g.save(); if (mirror) { g.translate(PW, 0); g.scale(-1, 1); } drawClose(g, a, near, mirror ? PW - CLOSE.x + 40 : CLOSE.x - 40); g.restore(); } else drawMe(g, a, ty); } seedFor(p, a); g.save(); p.draw(g, a, mirror ? -1 : 1); g.restore(); }
  if (near && !me) { if (mirror) { g.translate(PW, 0); g.scale(-1, 1); } drawClose(g, a, near, mirror ? PW - CLOSE.x + 40 : CLOSE.x - 40); }
  g.restore();
}
const edges = (g: G, w: number, h: number) => { const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .45, w / 2, h / 2, Math.hypot(w, h) * .56); gr.addColorStop(0, 'rgba(96,74,48,0)'); gr.addColorStop(1, 'rgba(96,74,48,.2)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); };
async function ready(list: { a: number[]; t: WType }[]) {   // the fonts, and whoever sits in it: their portrait, or (should that not arrive) the small figures
  const text = list.map(x => scrollText(x.a, x.t)).join('');
  await Promise.all(list.map(x => portrait(x.t.id).then(p => p || Promise.all(castOf(x.a, x.t.id).map(figure)) as any)).concat(['50px "Nanum Brush Script"', '700 27px "Gowun Batang"'].map(f => document.fonts.load(f, text).then(() => null, () => null)) as any));
}
/** a finished painting, signed */
export async function single(a: number[], t: WType) {
  const [near] = await Promise.all([portrait(t.id), ready([{ a, t }])]); const [c, g] = mk(PW, PH); hanji(g, PW, PH); lay(g, a, t.id, false, near); edges(g, PW, PH); inscribe(g, a, t, PW - 44, a[0] === 3); return c;
}
/** two paintings joined into one: theirs on the left, mine facing it on the right, one water and one line of hills.
 *  Without mine, the right half is bare paper, waiting. */
export async function joined(a: number[], t: WType, mine: { a: number[]; t: WType } | null) {
  const [near, nearMe] = await Promise.all([portrait(t.id), portrait(mine ? mine.t.id : 12), ready([{ a, t }, ...(mine ? [mine] : [])])]);
  const W = PW * 2 - JOIN, [c, g] = mk(W, PH); hanji(g, W, PH);
  const half = (b: number[], ty: number, x: number, left: boolean, soft: number, who: HTMLImageElement | null) => { const [hc, hg] = mk(PW, PH); hanji(hg, PW, PH); lay(hg, b, ty, !left, who);   // each on its own paper, so the one laid over hides the other
    if (soft) { hg.globalCompositeOperation = 'destination-in'; const gr = left ? hg.createLinearGradient(PW - soft, 0, PW, 0) : hg.createLinearGradient(soft, 0, 0, 0); gr.addColorStop(0, '#000'); gr.addColorStop(1, 'rgba(0,0,0,0)'); hg.fillStyle = gr; hg.fillRect(0, 0, PW, PH); } g.drawImage(hc, x, 0); hc.width = hc.height = 0; };
  half(a, t.id, 0, true, mine ? 0 : 230, near);
  if (mine) half(mine.a, mine.t.id, PW - JOIN, false, JOIN, nearMe);
  edges(g, W, PH);
  stamp(g, t, 34, PH - 104); if (mine) stamp(g, mine.t, W - 72, PH - 104);
  else { if (nearMe) drawClose(g, a, nearMe, W - 390, .999); g.textAlign = 'center'; g.fillStyle = 'rgba(27,24,32,.42)'; g.font = '92px "Nanum Brush Script", serif'; const y = nearMe ? 170 : 470; g.fillText('이 자리에', W * .77, y); g.fillText('내 그림을 이어요', W * .77, y + 96); }
  return c;
}
