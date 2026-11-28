// The three heroes as ink silhouettes. Each is drawn in body space (facing right, feet at 0,0), then a
// moonlit rim and an ink-wash fade are composited on top, then the coloured details (eyes, gold, red cloth).
import { V, Chain, INK, NEAR, FAR, SEAL, TAU, dir, lerp, limbPath, circle, fillShape, ribbon, shoe, smoothPoly } from './draw';
import { Pose, Phase, Sk, Arm, Dims, DIMS, P, POSES, ATKP, solve, at, hd, runPose, withGrip, lerpPose } from './rig';

export type HeroId = 'gangrim' | 'taeho' | 'seolhwa';
type Spring = { x: number; y: number; vx: number; vy: number };
type HeroDef = {
  scale: number; dims: Dims; eye: string; glow: string;
  idle(t: number): Pose; run(ph: number): Pose; poses: Record<string, Pose>; atk: Record<string, Phase>;
  chains(): Record<string, Chain>; sleeves: boolean;
  step(h: InkHero, dt: number, wind: number, lift: number): void;
  draw(h: InkHero, g: CanvasRenderingContext2D): void;
  over(h: InkHero, g: CanvasRenderingContext2D): void;
};

const MALE: V[] = [[-5.6, -1.5], [-5, -5.5], [-1, -7.2], [3.6, -6.2], [5.4, -3.6], [5.5, -1.4], [7.2, .7], [5.6, 1.7], [6.1, 2.7], [5.4, 3.5], [5.7, 4.7], [3.2, 6.4], [-.4, 6.6], [-3.6, 4.6], [-5.8, 1.6]];
const BEARD: V[] = [[-5.6, -1.5], [-5, -5.5], [-1, -7.2], [3.6, -6.2], [5.4, -3.6], [5.5, -1.4], [7.2, .7], [5.6, 1.7], [6.1, 2.7], [5.6, 3.6], [6.4, 5.2], [5.6, 7.6], [3.4, 9.6], [1.2, 8], [-.4, 6.6], [-3.6, 4.6], [-5.8, 1.6]];
const FEMALE: V[] = [[-6.4, -1.5], [-6, -5.9], [-1.5, -7.7], [3.4, -6.7], [5.4, -4.2], [5.6, -1.2], [6.5, .6], [5.4, 1.5], [5.7, 2.5], [5.1, 3.4], [5, 4.3], [2.8, 5.8], [-.4, 6.2], [-4.8, 5], [-6.8, 1.6]];

// ------------------------------------------------------------ shared body parts (body space)
function legs(g: CanvasRenderingContext2D, k: Sk, wB: number[], wF: number[]) {
  g.fillStyle = FAR;
  fillShape(g, () => limbPath(g, [k.hip, k.legB.knee, k.legB.ank], wB)); fillShape(g, () => circle(g, k.legB.knee, wB[2] / 2)); fillShape(g, () => shoe(g, k.legB.ank, k.legB.toe));
  g.fillStyle = NEAR;
  fillShape(g, () => limbPath(g, [k.hip, k.legF.knee, k.legF.ank], wF)); fillShape(g, () => circle(g, k.legF.knee, wF[2] / 2)); fillShape(g, () => shoe(g, k.legF.ank, k.legF.toe));
}
function arm(g: CanvasRenderingContext2D, a: Arm, ws: number[], col: string, slv?: Spring, big = 1) {
  g.fillStyle = col;
  fillShape(g, () => limbPath(g, [a.sh, a.el, a.hand], ws)); fillShape(g, () => circle(g, a.el, ws[2] / 2)); fillShape(g, () => circle(g, a.hand, ws[4] * .7));
  if (!slv) return;
  // wide hanging sleeve toward a lagging cloth point
  const s: V = [slv.x, slv.y], m: V = [(a.sh[0] + a.el[0]) / 2, (a.sh[1] + a.el[1]) / 2];
  const w: V = [a.el[0] * .2 + a.hand[0] * .8, a.el[1] * .2 + a.hand[1] * .8];
  fillShape(g, () => smoothPoly(g, [m, a.el, w, [w[0] * .55 + s[0] * .45 + 1.2 * big, w[1] * .55 + s[1] * .45 + 1.5 * big], s, [s[0] * .6 + a.el[0] * .4 - 2.5 * big, s[1] * .6 + a.el[1] * .4 + 1.5 * big], [m[0] - 1, m[1] + 3]]));
}
function torso(g: CanvasRenderingContext2D, k: Sk, w: [number, number, number, number]) {
  fillShape(g, () => smoothPoly(g, [at(k, k.hip, -w[0]), at(k, k.hip, -w[1], 12), at(k, k.chest, -w[2], 1), at(k, k.neck, -w[3]), at(k, k.neck, w[3] + .4), at(k, k.chest, w[2] - .2, -1), at(k, k.hip, w[1] - 1, 9), at(k, k.hip, w[0] - .5)]));
}
const headShape = (g: CanvasRenderingContext2D, k: Sk, prof: V[]) => fillShape(g, () => smoothPoly(g, prof.map(([x, y]) => hd(k, x, y))));
function panels(k: Sk, a: V, b: V, top: [V, V], F: Chain, B: Chain): V[] {
  const hf = F.p[F.n - 1], hb = B.p[B.n - 1];
  return [b, top[0], top[1], a, ...F.p.slice(1), [(hf[0] + hb[0]) / 2, Math.max(hf[1], hb[1]) - 1.5], ...B.p.slice(1).reverse()];
}
/** Keep a cloth panel in front of (side 1) or behind (side -1) the thighs. */
function drape(k: Sk, c: Chain, side: number, gap = 4) {
  const thighX = (leg: { knee: V }, y: number) => { const a = k.hip, b = leg.knee; if ((y - a[1]) * (y - b[1]) > 0 || a[1] === b[1]) return null; return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); };
  for (let i = 1; i < c.n; i++) {
    const q = c.p[i], xs = [thighX(k.legF, q[1]), thighX(k.legB, q[1])].filter(v => v !== null) as number[];
    if (!xs.length) continue;
    if (side > 0 && q[0] < Math.max(...xs) + gap) q[0] = Math.max(...xs) + gap;
    if (side < 0 && q[0] > Math.min(...xs) - gap) q[0] = Math.min(...xs) - gap;
  }
  for (const q of c.p) if (q[1] > -1) q[1] = -1;
}
function dagger(g: CanvasRenderingContext2D, hand: V, ang: number, len: number, col: string): V {
  const [dx, dy] = dir(ang), nx = -dy, ny = dx, tip: V = [hand[0] + dx * len, hand[1] + dy * len];
  g.beginPath(); g.moveTo(hand[0] + nx * 1.1, hand[1] + ny * 1.1); g.quadraticCurveTo(hand[0] + dx * len * .6 + nx * 1.6, hand[1] + dy * len * .6 + ny * 1.6, tip[0], tip[1]);
  g.lineTo(hand[0] - nx * .7, hand[1] - ny * .7); g.closePath(); g.fillStyle = col; g.fill();
  return tip;
}
function eyeGlow(g: CanvasRenderingContext2D, k: Sk, p: V, col: string, glow: string, ck: number, w = 1.6) {
  g.save(); g.shadowColor = glow; g.shadowBlur = 6 * ck; g.fillStyle = col;
  g.translate(p[0], p[1]); g.rotate(k.ha); g.beginPath(); g.moveTo(-w, -.2); g.quadraticCurveTo(0, -.9, w * .95, -.1); g.quadraticCurveTo(0, .5, -w, -.2); g.fill(); g.restore();
}
const edge = (g: CanvasRenderingContext2D, a: V, b: V, col: string, w = .45) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); };

// ------------------------------------------------------------ 강림 — 저승차사: 갓, 도포, twin reverse-grip daggers
const GANGRIM: HeroDef = {
  scale: 1, dims: DIMS, eye: '#e8fbff', glow: '#8fe6ff', sleeves: true,
  idle: t => { const b = Math.sin(t * 2.2); return P({ lean: .2 + b * .02, kF: .72 + b * .05, kB: .37 + b * .04, aF: .5 + b * .04, eF: 1.3 - b * .05 }); },
  run: ph => runPose(ph, .62),
  poses: POSES, atk: ATKP,
  chains: () => ({ robeF: new Chain(6, 7.2, .22, .12, 520), robeB: new Chain(6, 7.2, -.32, .12, 520), sashA: new Chain(6, 4.2, -.9, .05, 300), sashB: new Chain(5, 4, -.7, .05, 300), beads: new Chain(6, 2.2, .1, .04, 600) }),
  step(h, dt, wind, lift) {
    const k = h.sk, c = h.ch, wF = at(k, k.hip, 5.5, -1), wB = at(k, k.hip, -6.5, -1);
    c.robeF.step(wF[0], wF[1], wind * .3, dt, lift); c.robeB.step(wB[0], wB[1], wind * .45, dt, lift); drape(k, c.robeF, 1); drape(k, c.robeB, -1);
    c.sashA.step(wB[0] + 1, wB[1] - 1, wind * 1.4 - 60, dt); c.sashB.step(wB[0] + 1, wB[1], wind * 1.2 - 40, dt);
    const b = hd(k, 1.5, 5.5); c.beads.step(b[0], b[1], wind * .25, dt);
  },
  draw(h, g) {
    const k = h.sk, c = h.ch;
    g.fillStyle = SEAL; fillShape(g, () => ribbon(g, c.sashA.p, 3.2, 1.2)); fillShape(g, () => ribbon(g, c.sashB.p, 2.8, 1));
    legs(g, k, [9.5, 8.6, 6.6, 7.2, 4.6], [10, 9, 6.8, 7.4, 4.8]);
    arm(g, k.armB, [6.4, 5.6, 4.4, 4.3, 3.2], FAR, h.slvB);
    h.tipB = dagger(g, k.armB.hand, k.armB.fa + Math.PI + .35 + h.pose.gB, 13, FAR);
    g.fillStyle = INK;
    const wF = at(k, k.hip, 5.5, -1), wB = at(k, k.hip, -6.5, -1);
    fillShape(g, () => smoothPoly(g, panels(k, wF, wB, [at(k, k.chest, -7.5, -3), at(k, k.chest, 7, -3)], c.robeF, c.robeB)));
    torso(g, k, [6.5, 7.5, 8, 2.2]);
    headShape(g, k, MALE);
    // 갓 crown
    const cb = hd(k, 0, -4.4), up: V = [Math.sin(k.ha), -Math.cos(k.ha)], r: V = [Math.cos(k.ha), Math.sin(k.ha)];
    fillShape(g, () => { g.moveTo(cb[0] - r[0] * 4.4, cb[1] - r[1] * 4.4); g.lineTo(cb[0] + r[0] * 4.4, cb[1] + r[1] * 4.4); g.lineTo(cb[0] + r[0] * 3.7 + up[0] * 8.4, cb[1] + r[1] * 3.7 + up[1] * 8.4); g.quadraticCurveTo(cb[0] + up[0] * 10, cb[1] + up[1] * 10, cb[0] - r[0] * 3.7 + up[0] * 8.4, cb[1] - r[1] * 3.7 + up[1] * 8.4); g.closePath(); });
    g.strokeStyle = SEAL; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(wB[0] + k.n[0], wB[1] + k.n[1] - .5); g.lineTo(wF[0] - k.n[0] * .5, wF[1] - .5); g.stroke();
    arm(g, k.armF, [6.4, 5.6, 4.4, 4.3, 3.2], NEAR, h.slvF);
    h.tip = dagger(g, k.armF.hand, k.armF.fa + Math.PI + .35 + h.pose.gF, 14, NEAR);
  },
  over(h, g) {
    const k = h.sk;
    const bc = hd(k, 0, -4.1);
    g.save(); g.translate(bc[0], bc[1]); g.rotate(k.ha);
    g.fillStyle = 'rgba(14,12,18,.62)'; g.beginPath(); g.ellipse(1, 0, 17.5, 2.4, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(14,12,18,.95)'; g.lineWidth = .7; g.stroke();
    g.strokeStyle = 'rgba(169,180,200,.45)'; g.lineWidth = .5; g.beginPath(); g.ellipse(1, -.4, 16.5, 1.7, 0, Math.PI * 1.05, Math.PI * 1.6); g.stroke();
    g.restore();
    h.ch.beads.p.forEach((q, i) => { if (!i) return; g.fillStyle = i % 2 ? '#a8763a' : '#6e1a20'; g.beginPath(); g.arc(q[0], q[1], i % 2 ? .75 : .6, 0, TAU); g.fill(); });
    h.eye = hd(k, 3.3, -1.8); eyeGlow(g, k, h.eye, '#e8fbff', '#8fe6ff', h.ck);
    const c0 = at(k, k.neck, -1.6, -.4), c1 = at(k, k.neck, 1.8, -1.2), c2 = at(k, k.neck, 3.4, -4.2);
    g.strokeStyle = 'rgba(233,225,207,.75)'; g.lineWidth = .7; g.beginPath(); g.moveTo(c0[0], c0[1]); g.quadraticCurveTo(c1[0], c1[1], c2[0], c2[1]); g.stroke();
    edge(g, k.armB.hand, h.tipB, 'rgba(200,240,255,.9)'); edge(g, k.armF.hand, h.tip, 'rgba(200,240,255,.9)');
  },
};

// ------------------------------------------------------------ 태호 — 백호장군: 투구, 두정갑, red cape, 월도
const LONG: Record<string, [number, number, number]> = {
  g1: [-1.6, 0, .5], g2: [-.3, 0, .2], g3: [0, 0, 0], g4: [.3, .3, .3], up: [.5, 0, 0],
  a1: [-1.6, 0, .5], a2: [-.3, 0, .2], a3: [0, 0, 0], a4: [.3, .3, .3],
};
const TAEHO: HeroDef = {
  scale: 1.14, dims: DIMS, eye: '#fff2c8', glow: '#ffc24a', sleeves: false,
  idle: t => { const b = Math.sin(t * 1.8); return P({ lean: .1 + b * .015, neck: 0, tF: .55, kF: .62 + b * .04, tB: -.5, kB: .5 + b * .03, aF: .6, eF: 1.2, aB: .35, eB: 1.35, gF: 1.0 }); },
  run: ph => ({ ...runPose(ph, .42), aF: .4, eF: 1.0, gF: .9 }),
  poses: { ...POSES, jump: { ...POSES.jump, gF: .6 }, fall: { ...POSES.fall, gF: .8 }, slam: { ...POSES.slam, gF: -.9 }, charge: { ...POSES.charge, gF: -1.4 } },
  atk: withGrip(ATKP, LONG),
  chains: () => ({ coatF: new Chain(4, 7.4, .16, .22, 520), coatB: new Chain(4, 7.4, -.24, .22, 520), cape: new Chain(7, 8, -.3, .05, 420), plume: new Chain(5, 3.6, -2.3, .1, -150) }),
  step(h, dt, wind, lift) {
    const k = h.sk, c = h.ch, wF = at(k, k.hip, 6.5, -1), wB = at(k, k.hip, -7.5, -1);
    c.coatF.step(wF[0], wF[1], wind * .2, dt, lift); c.coatB.step(wB[0], wB[1], wind * .3, dt, lift); drape(k, c.coatF, 1, 5); drape(k, c.coatB, -1, 5);
    const cp = at(k, k.chest, -7.5, 1); c.cape.step(cp[0], cp[1], wind * 1.1 - 90, dt, lift * .5);
    const pl = hd(k, 0, -15.5); c.plume.step(pl[0], pl[1], wind * .8 - 40, dt);
  },
  draw(h, g) {
    const k = h.sk, c = h.ch;
    g.fillStyle = '#7d1b20'; fillShape(g, () => ribbon(g, c.cape.p, 9, 14));
    legs(g, k, [11, 10, 7.6, 8.2, 5.6], [11.5, 10.5, 7.8, 8.4, 5.8]);
    arm(g, k.armB, [8, 7.2, 5.8, 5.8, 4.6], FAR);
    g.fillStyle = FAR; fillShape(g, () => { g.ellipse(...lerpV(k.armB.sh, k.armB.el, .25), 6.6, 5, Math.atan2(k.armB.el[1] - k.armB.sh[1], k.armB.el[0] - k.armB.sh[0]), 0, TAU); });
    g.fillStyle = INK;
    const wF = at(k, k.hip, 6.5, -1), wB = at(k, k.hip, -7.5, -1);
    fillShape(g, () => smoothPoly(g, panels(k, wF, wB, [at(k, k.chest, -9, -2), at(k, k.chest, 9, -2)], c.coatF, c.coatB)));
    torso(g, k, [8, 9.5, 10.5, 3]);
    headShape(g, k, BEARD);
    // 투구: dome, brim, neck guard, spike
    fillShape(g, () => smoothPoly(g, [[-8.4, -3.2], [-7.4, -8.4], [-3, -11.2], [3, -11.2], [7.4, -8.4], [8.6, -3.4], [3, -2.6], [-3, -2.6]].map(([x, y]) => hd(k, x, y))));
    fillShape(g, () => smoothPoly(g, [[-6.5, -5], [-10.4, 2.8], [-8, 5.4], [-4.6, 3], [-3.8, -3]].map(([x, y]) => hd(k, x, y))));
    fillShape(g, () => { const a = hd(k, -1, -10.8), b = hd(k, 1, -10.8), t = hd(k, 0, -16.2); g.moveTo(a[0], a[1]); g.lineTo(t[0], t[1]); g.lineTo(b[0], b[1]); g.closePath(); });
    g.fillStyle = SEAL; fillShape(g, () => ribbon(g, c.plume.p, 3.4, 1.2));
    arm(g, k.armF, [8.4, 7.4, 6, 6, 4.8], NEAR);
    g.fillStyle = NEAR; fillShape(g, () => { g.ellipse(...lerpV(k.armF.sh, k.armF.el, .25), 7, 5.4, Math.atan2(k.armF.el[1] - k.armF.sh[1], k.armF.el[0] - k.armF.sh[0]), 0, TAU); });
    // 월도: long shaft through the fist, broad curved blade
    const wa = k.armF.fa + h.pose.gF, d = dir(wa), n: V = [-d[1], d[0]], hn = k.armF.hand;
    const pt = (u: number, v = 0): V => [hn[0] + d[0] * u + n[0] * v, hn[1] + d[1] * u + n[1] * v];
    g.strokeStyle = NEAR; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(...pt(-24)); g.lineTo(...pt(46)); g.stroke();
    g.fillStyle = NEAR; fillShape(g, () => smoothPoly(g, [pt(42, -2), pt(44, 2.6), pt(56, 6.6), pt(70, 5), pt(78, 0), pt(66, -1.6), pt(52, -2.4)]));
    h.tip = pt(78); h.wBase = pt(44); h.wa = wa;
  },
  over(h, g) {
    const k = h.sk, c = h.ch;
    // gold studs on the armour skirt and a gold belt
    g.fillStyle = '#d9a640';
    for (const ch of [c.coatF, c.coatB]) for (let i = 1; i < ch.n; i++) { const q = ch.p[i], p0 = ch.p[i - 1]; for (const t of [.35, .8]) { g.beginPath(); g.arc(lerp(p0[0], q[0], t) + (ch === c.coatF ? -2.2 : 2.2), lerp(p0[1], q[1], t), .55, 0, TAU); g.fill(); } }
    const wF = at(k, k.hip, 6.5, -1), wB = at(k, k.hip, -7.5, -1);
    g.strokeStyle = '#d9a640'; g.lineWidth = 1.8; g.lineCap = 'round'; g.beginPath(); g.moveTo(wB[0] + k.n[0], wB[1] - .5); g.lineTo(wF[0], wF[1] - .5); g.stroke();
    const t0 = hd(k, -8.4, -3.4), t1 = hd(k, 8.6, -3.4); g.lineWidth = .9; g.beginPath(); g.moveTo(t0[0], t0[1]); g.lineTo(t1[0], t1[1]); g.stroke();
    h.eye = hd(k, 3.5, -1.4); eyeGlow(g, k, h.eye, '#fff2c8', '#ffc24a', h.ck, 1.7);
    // blade edge + red tassel
    const d = dir(h.wa), n: V = [-d[1], d[0]], hn = k.armF.hand, pt = (u: number, v = 0): V => [hn[0] + d[0] * u + n[0] * v, hn[1] + d[1] * u + n[1] * v];
    g.strokeStyle = 'rgba(255,214,140,.95)'; g.lineWidth = .7; g.beginPath(); g.moveTo(...pt(45, 2.8)); g.quadraticCurveTo(...pt(58, 7.6), ...pt(78, .2)); g.stroke();
    g.fillStyle = SEAL; fillShape(g, () => { g.ellipse(...pt(42, -1), 1.6, 3.2, h.wa, 0, TAU); });
  },
};
const lerpV = (a: V, b: V, t: number): [number, number] => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

// ------------------------------------------------------------ 설화 — 구미호 무녀: fox ears, ponytail + 댕기, 치마, fox tail, 환도
const SWORD: Record<string, [number, number, number]> = {
  g1: [-1.6, 0, .5], g2: [-.3, 0, .2], g3: [0, 0, 0], g4: [.3, .3, .3], up: [.5, 0, 0],
  a1: [-1.6, 0, .5], a2: [-.3, 0, .2], a3: [0, 0, 0], a4: [.3, .3, .3],
};
const SEOL_DIMS: Dims = { thigh: 22, shin: 22, spine: 20.5, neck: 5, headUp: 6.4, up: 14, fore: 13 };
const SEOLHWA: HeroDef = {
  scale: .97, dims: SEOL_DIMS, eye: '#f4ecff', glow: '#b88cff', sleeves: true,
  idle: t => { const b = Math.sin(t * 2); return P({ lean: .12 + b * .02, neck: .02, tF: .35, kF: .45 + b * .04, tB: -.3, kB: .3 + b * .03, aF: .45, eF: 1.3, aB: -.25, eB: .7, gF: -.6 }); },
  run: ph => runPose(ph, .58),
  poses: { ...POSES, slam: { ...POSES.slam, gF: -.9 }, charge: { ...POSES.charge, gF: -1.5 }, fall: { ...POSES.fall, gF: -.4 } },
  atk: withGrip(ATKP, SWORD),
  chains: () => ({ skirtF: new Chain(7, 7.2, .3, .1, 520), skirtB: new Chain(7, 7.2, -.44, .1, 520), pony: new Chain(8, 5, -.55, .05, 380), dg: new Chain(4, 3.4, -.4, .04, 300), tail: new Chain(8, 6.4, -1.2, .07, 120) }),
  step(h, dt, wind, lift) {
    const k = h.sk, c = h.ch, cF = at(k, k.chest, 5.5, -6), cB = at(k, k.chest, -6.5, -6);
    c.skirtF.step(cF[0], cF[1], wind * .3, dt, lift); c.skirtB.step(cB[0], cB[1], wind * .45, dt, lift); drape(k, c.skirtF, 1, 4.5); drape(k, c.skirtB, -1, 4.5);
    const pt = hd(k, -4.2, -6.2); c.pony.step(pt[0], pt[1], wind * .9 - 40, dt);
    const tie = c.pony.p[1]; c.dg.step(tie[0], tie[1], wind * 1.1 - 50, dt);
    const tb = at(k, k.hip, -6, 2); c.tail.step(tb[0], tb[1], wind * .8 - 30 + Math.sin(h.t * 3) * 260, dt);
  },
  draw(h, g) {
    const k = h.sk, c = h.ch;
    g.fillStyle = INK; fillShape(g, () => ribbon(g, c.tail.p, 4, 9));
    fillShape(g, () => ribbon(g, c.pony.p, 6.4, 1.6));
    g.fillStyle = SEAL; fillShape(g, () => ribbon(g, c.dg.p, 2.6, 1.1));
    legs(g, k, [8, 7.4, 5.4, 5.8, 3.8], [8.4, 7.6, 5.6, 6, 4]);
    arm(g, k.armB, [5.6, 5, 4, 3.9, 3], FAR, h.slvB, 1.15);
    g.fillStyle = INK;
    const cF = at(k, k.chest, 5.5, -6), cB = at(k, k.chest, -6.5, -6);
    fillShape(g, () => smoothPoly(g, panels(k, cF, cB, [at(k, k.chest, -6.5, -2), at(k, k.chest, 6, -2)], c.skirtF, c.skirtB)));
    torso(g, k, [5.5, 6.5, 7, 2.1]);
    headShape(g, k, FEMALE);
    // fox ears
    const tri = (pts: V[]) => fillShape(g, () => { const q = pts.map(([x, y]) => hd(k, x, y)); g.moveTo(q[0][0], q[0][1]); q.slice(1).forEach(p => g.lineTo(p[0], p[1])); g.closePath(); });
    tri([[-5.6, -5.4], [-2, -7.4], [-4.6, -12.6]]); tri([[-.6, -7.2], [3.4, -6.6], [1.4, -13]]);
    // side lock framing the face
    fillShape(g, () => ribbon(g, [hd(k, .4, -4.5), hd(k, -.4, .8), hd(k, -.2, 5.6)], 3.4, 1.1));
    arm(g, k.armF, [5.8, 5.2, 4.1, 4, 3.1], NEAR, h.slvF, 1.15);
    // 환도: slightly curved single-edged sword
    const wa = k.armF.fa + h.pose.gF, d = dir(wa), n: V = [-d[1], d[0]], hn = k.armF.hand;
    const pt = (u: number, v = 0): V => [hn[0] + d[0] * u + n[0] * v, hn[1] + d[1] * u + n[1] * v];
    g.fillStyle = NEAR; fillShape(g, () => smoothPoly(g, [pt(-5, -.9), pt(-5, .9), pt(2, 1.3), pt(18, 1.8), pt(33, -.6), pt(18, -.6), pt(2, -1.1)]));
    fillShape(g, () => { g.ellipse(...pt(2.2), 1, 2.6, wa, 0, TAU); });
    h.tip = pt(33); h.wa = wa;
  },
  over(h, g) {
    const k = h.sk, c = h.ch;
    // violet fox-fire at the tail tip
    g.fillStyle = 'rgba(205,180,255,.85)'; fillShape(g, () => ribbon(g, c.tail.p.slice(-3), 6, 8.2));
    g.fillStyle = 'rgba(246,240,255,.9)'; fillShape(g, () => ribbon(g, c.tail.p.slice(-2), 3, 4.4));
    // inner ears
    g.strokeStyle = 'rgba(205,180,255,.7)'; g.lineWidth = .6;
    for (const e of [[[-4.6, -6.2], [-4.4, -10.6]], [[1, -7.4], [1.4, -11.4]]] as [V, V][]) { const a = hd(k, ...e[0]), b = hd(k, ...e[1]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
    // 고름 bow
    const b0 = at(k, k.chest, 4.6, -3.2); g.fillStyle = SEAL;
    fillShape(g, () => { g.ellipse(b0[0], b0[1], 1.4, .8, .5, 0, TAU); }); fillShape(g, () => ribbon(g, [b0, [b0[0] + .8, b0[1] + 4], [b0[0] + .2, b0[1] + 7.5]], 1.2, .5));
    h.eye = hd(k, 3.2, -1.6); eyeGlow(g, k, h.eye, '#f4ecff', '#b88cff', h.ck, 1.5);
    const d = dir(h.wa), n: V = [-d[1], d[0]], hn = k.armF.hand, pt = (u: number, v = 0): V => [hn[0] + d[0] * u + n[0] * v, hn[1] + d[1] * u + n[1] * v];
    g.strokeStyle = 'rgba(230,214,255,.95)'; g.lineWidth = .5; g.beginPath(); g.moveTo(...pt(3, 1.2)); g.quadraticCurveTo(...pt(18, 1.9), ...pt(33, -.5)); g.stroke();
    g.fillStyle = '#d9a640'; fillShape(g, () => { g.ellipse(...pt(2.2), .7, 2.2, h.wa, 0, TAU); });
  },
};

export const HERO_DEFS: Record<HeroId, HeroDef> = { gangrim: GANGRIM, taeho: TAEHO, seolhwa: SEOLHWA };

// ------------------------------------------------------------ the actor: pose easing, cloth, rendering
export const BOX = { x: 140, top: 250, bot: 40 };
export class InkHero {
  cv = document.createElement('canvas'); g: CanvasRenderingContext2D;
  private rc = document.createElement('canvas'); private rg: CanvasRenderingContext2D;
  def: HeroDef; pose: Pose; sk: Sk; ch: Record<string, Chain>; ck = 1;
  slvF: Spring = { x: 0, y: -40, vx: 0, vy: 0 }; slvB: Spring = { x: 0, y: -40, vx: 0, vy: 0 };
  face = 1; t = 0; eye: V = [0, -90]; tip: V = [0, 0]; tipB: V = [0, 0]; wBase: V = [0, 0]; wa = 0;
  constructor(public id: HeroId) {
    this.g = this.cv.getContext('2d')!; this.rg = this.rc.getContext('2d')!;
    this.def = HERO_DEFS[id]; this.pose = this.def.idle(0); this.sk = solve(this.pose, this.def.dims); this.ch = this.def.chains();
    this.def.step(this, 1 / 60, 0, 0);
  }
  /** px per ink unit on screen (device pixels). */
  setScale(ck: number) {
    if (Math.abs(ck - this.ck) < .001 && this.cv.width) return; this.ck = ck;
    this.cv.width = this.rc.width = Math.ceil(BOX.x * 2 * ck); this.cv.height = this.rc.height = Math.ceil((BOX.top + BOX.bot) * ck);
  }
  /** Ease toward a target pose, solve the skeleton, step the cloth. vx/vy in ink units per second (world, y down). */
  update(target: Pose, rate: number, dt: number, vx = 0, vy = 0) {
    this.t += dt;
    if (dt > 0) lerpPose(this.pose, target, 1 - Math.exp(-rate * dt));
    this.sk = solve(this.pose, this.def.dims);
    if (dt <= 0) return;
    const wind = -vx * this.face * 9, lift = -vy * .9;
    this.def.step(this, dt, wind, lift);
    if (this.def.sleeves) for (const [q, a] of [[this.slvF, this.sk.armF], [this.slvB, this.sk.armB]] as [Spring, Arm][]) {
      const tx = (a.el[0] * .45 + a.hand[0] * .55) - 1, ty = (a.el[1] * .45 + a.hand[1] * .55) + 12;
      q.vx += ((tx - q.x) * 260 + wind * .05) * dt; q.vy += (ty - q.y) * 260 * dt; q.vx *= Math.exp(-9 * dt); q.vy *= Math.exp(-9 * dt);
      q.x += q.vx * dt; q.y += q.vy * dt;
      const d = Math.hypot(q.x - tx, q.y - ty); if (d > 11) { q.x = tx + (q.x - tx) / d * 11; q.y = ty + (q.y - ty) / d * 11; }
    }
  }
  /** Snap straight to a pose (for stills). */
  snap(p: Pose) { this.pose = { ...p }; this.sk = solve(this.pose, this.def.dims); for (let i = 0; i < 40; i++) this.update(p, 60, 1 / 60); }
  render(tint?: string) {
    const g = this.g, ck = this.ck, s = this.def.scale, W = this.cv.width, H = this.cv.height;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H);
    g.setTransform(ck, 0, 0, ck, BOX.x * ck, BOX.top * ck); g.save(); g.scale(this.face * s, s);
    this.def.draw(this, g);
    g.restore();
    // ink thinning toward the hem, then a moonlit rim from the upper left
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop';
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(74,69,82,0)'); gr.addColorStop(.66, 'rgba(74,69,82,0)'); gr.addColorStop(.9, 'rgba(74,69,82,.5)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const rg = this.rg; rg.setTransform(1, 0, 0, 1, 0, 0); rg.globalCompositeOperation = 'source-over'; rg.clearRect(0, 0, W, H);
    rg.drawImage(this.cv, 0, 0); rg.globalCompositeOperation = 'source-in'; rg.fillStyle = '#a7a6b4'; rg.fillRect(0, 0, W, H);
    rg.globalCompositeOperation = 'destination-out'; rg.drawImage(this.cv, 1.5 * ck, 1.2 * ck);
    g.globalAlpha = .5; g.drawImage(this.rc, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.setTransform(ck, 0, 0, ck, BOX.x * ck, BOX.top * ck); g.save(); g.scale(this.face * s, s);
    this.def.over(this, g);
    g.restore();
    if (tint) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = tint; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
    return this.cv;
  }
  /** A body-space point to world ink units relative to the feet. */
  rel(p: V): V { const s = this.def.scale; return [p[0] * s * this.face, p[1] * s]; }
  poseFor(name: string): Pose { return (this.def.poses as any)[name] || POSES.fall; }
}
export { POSES };
