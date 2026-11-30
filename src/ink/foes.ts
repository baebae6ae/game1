// Enemies, drawn straight onto the stage canvas in ink units (no rim pass — they read as flatter, greyer ink
// than the heroes). 탈귀: masked ghoul with a spear. 도깨비: horned brute with a spiked club. 원귀: long-haired ghost.
import { V, Chain, TAU, dir, lerp, limbPath, circle, fillShape, ribbon, shoe, smoothPoly } from './draw';
import { Pose, Sk, P, solve, at, hd, lerpPose, runPose } from './rig';

export type FoeKind = 'grunt' | 'dokkaebi' | 'wraith' | 'archer' | 'shield' | 'bomber' | 'guard' | 'drowned' | 'jailer';
export type Tone = { ink: string; near: string; far: string; eye: string };
export const TONE: Tone = { ink: '#2b2731', near: '#1d1a22', far: '#4a4552', eye: '#ff4a3a' };
export const HIT_TONE: Tone = { ink: '#7a6460', near: '#6a5450', far: '#9a8480', eye: '#ffd0a0' };

const TUCK = { tF: 1.2, kF: 1.7, tB: .25, kB: 1.4 };
const GRUNT = {
  idle: (t: number) => P({ lean: .42 + Math.sin(t * 2) * .03, neck: -.28, tF: .4, kF: .75, tB: -.3, kB: .55, aF: .7, eF: 1.0, aB: .25, eB: .9, gF: -.1 }),
  walk: (ph: number) => ({ ...runPose(ph, .45), aF: .6 + Math.sin(ph) * .1, eF: 1.0, aB: .2, eB: .9, gF: -.1, tF: .25 + .6 * Math.sin(ph), tB: .25 + .6 * Math.sin(ph + Math.PI) }),
  wind: P({ lean: .15, neck: -.12, tF: .6, kF: .8, tB: -.5, kB: .4, aF: -.7, eF: 2.2, aB: .5, eB: 1, gF: 0 }),
  atk: P({ lean: .65, neck: -.4, tF: 1.1, kF: 1.0, tB: -.8, kB: .2, aF: 1.55, eF: 0, aB: -.8, eB: .5, gF: 0 }),
  hurt: P({ lean: -.35, neck: .35, tF: .35, kF: .5, tB: -.25, kB: .35, aF: -.4, eF: .8, aB: -1.2, eB: .4, gF: .3 }),
  air: P({ lean: -.2, neck: .3, ...TUCK, aF: -1.2, eF: .6, aB: -1.6, eB: .5, gF: .4 }),
};
const DOK = {
  idle: (t: number) => P({ lean: .25 + Math.sin(t * 1.6) * .03, neck: -.1, tF: .6, kF: .75, tB: -.55, kB: .6, aF: .3, eF: 2.2, aB: .3, eB: 1.2, gF: .5 }),
  walk: (ph: number) => ({ ...runPose(ph, .3), aF: .3, eF: 2.2, aB: .2 + Math.sin(ph) * .2, eB: 1.1, gF: .5, tF: .3 + .55 * Math.sin(ph), tB: .3 + .55 * Math.sin(ph + Math.PI), kF: .5 + .6 * Math.max(0, Math.cos(ph)), kB: .5 + .6 * Math.max(0, Math.cos(ph + Math.PI)) }),
  wind: P({ lean: -.2, neck: .15, tF: .6, kF: .6, tB: -.6, kB: .6, aF: 2.6, eF: .5, aB: 2.2, eB: .6, gF: .4 }),
  atk: P({ lean: .65, neck: -.4, tF: 1.15, kF: 1.6, tB: -.6, kB: 1.2, aF: 1.0, eF: .2, aB: .8, eB: .3, gF: .2 }),
  hurt: P({ lean: -.3, neck: .3, tF: .45, kF: .6, tB: -.4, kB: .5, aF: .2, eF: 1.8, aB: -.6, eB: .6, gF: .6 }),
  air: P({ lean: -.2, neck: .3, ...TUCK, aF: -.4, eF: 1.4, aB: -1.4, eB: .5, gF: .6 }),
};

const ARCHER = {
  idle: (t: number) => P({ lean: .25 + Math.sin(t * 2) * .02, neck: -.15, tF: .4, kF: .6, tB: -.35, kB: .4, aF: 1.35, eF: .25, aB: 1.1, eB: 1.4 }),
  walk: (ph: number) => ({ ...runPose(ph, .3), aF: 1.3, eF: .3, aB: 1.0, eB: 1.4, tF: .25 + .5 * Math.sin(ph), tB: .25 + .5 * Math.sin(ph + Math.PI) }),
  wind: P({ lean: .05, neck: -.05, tF: .55, kF: .5, tB: -.5, kB: .3, aF: 1.55, eF: 0, aB: -1.4, eB: 3.0 }),
  atk: P({ lean: .1, neck: -.05, tF: .55, kF: .5, tB: -.5, kB: .3, aF: 1.55, eF: 0, aB: -1.7, eB: 2.2 }),
  hurt: GRUNT.hurt, air: GRUNT.air,
};
const SHIELD = {
  idle: (t: number) => P({ lean: .3 + Math.sin(t * 2) * .02, neck: -.2, tF: .55, kF: .75, tB: -.45, kB: .5, aF: 1.15, eF: .55, aB: .3, eB: 1.6 }),
  walk: (ph: number) => ({ ...runPose(ph, .35), aF: 1.15, eF: .55, aB: .3, eB: 1.6, tF: .3 + .55 * Math.sin(ph), tB: .3 + .55 * Math.sin(ph + Math.PI) }),
  wind: P({ lean: .05, neck: -.05, tF: .6, kF: .7, tB: -.5, kB: .5, aF: 1.0, eF: .7, aB: 2.7, eB: .4 }),
  atk: P({ lean: .55, neck: -.35, tF: 1.1, kF: 1.0, tB: -.8, kB: .2, aF: 1.3, eF: .3, aB: 1.2, eB: .1 }),
  hurt: GRUNT.hurt, air: GRUNT.air,
};

const GUARD = {
  idle: (t: number) => P({ lean: .2 + Math.sin(t * 1.8) * .02, neck: -.1, tF: .5, kF: .7, tB: -.45, kB: .5, aF: .9, eF: .9, aB: .5, eB: 1.2, gF: -1.1 }),
  walk: (ph: number) => ({ ...runPose(ph, .3), aF: .9, eF: .9, aB: .4, eB: 1.2, gF: -1.1, tF: .3 + .5 * Math.sin(ph), tB: .3 + .5 * Math.sin(ph + Math.PI) }),
  wind: P({ lean: -.15, neck: .1, tF: .6, kF: .7, tB: -.6, kB: .5, aF: 2.6, eF: .6, aB: 2.3, eB: .7, gF: .3 }),
  atk: P({ lean: .6, neck: -.35, tF: 1.15, kF: 1.1, tB: -.8, kB: .3, aF: .6, eF: .2, aB: .5, eB: .4, gF: -.4 }),
  hurt: GRUNT.hurt, air: GRUNT.air,
};
const DROWN = {
  idle: (t: number) => P({ lean: 1.05 + Math.sin(t * 2.2) * .04, neck: -.6, tF: 1.2, kF: 2.1, tB: .3, kB: 2.2, aF: 1.4, eF: .4, aB: 1.2, eB: .6 }),
  walk: (ph: number) => P({ lean: 1.15, neck: -.7, tF: 1.1 + Math.sin(ph) * .5, kF: 2, tB: .4 + Math.sin(ph + Math.PI) * .5, kB: 2, aF: 1.6 + Math.sin(ph + Math.PI) * .6, eF: .3, aB: 1.5 + Math.sin(ph) * .6, eB: .4 }),
  wind: P({ lean: .3, neck: .2, tF: .9, kF: 1.6, tB: -.2, kB: 1.4, aF: 2.6, eF: .8, aB: 2.4, eB: .8 }),
  atk: P({ lean: 1.0, neck: -.5, tF: 1.2, kF: 1.8, tB: -.1, kB: 1.6, aF: 1.5, eF: 0, aB: 1.3, eB: .1 }),
  hurt: GRUNT.hurt, air: GRUNT.air,
};

/** Mutable visual state for one enemy. */
export class InkFoe {
  pose: Pose; sk: Sk; t = Math.random() * 9; robeF: Chain; robeB: Chain; tail: Chain; hair: Chain;
  constructor(public kind: FoeKind) {
    this.pose = this.kind === 'dokkaebi' || this.kind === 'jailer' ? DOK.idle(0) : GRUNT.idle(0); this.sk = solve(this.pose);
    this.robeF = new Chain(4, 7, .2, .14, 520); this.robeB = new Chain(4, 7, -.3, .14, 520);
    this.tail = new Chain(6, 8, 0, .08, -40); this.hair = new Chain(5, 5, .3, .06, 300);
    this.tail.reset(0, -22); this.robeF.reset(4, -30); this.robeB.reset(-4, -30); this.hair.reset(-2, -50);
  }
  boost = 1;
  get scale() { return this.boost * (this.kind === 'dokkaebi' ? 1.32 : this.kind === 'jailer' ? 1.38 : this.kind === 'guard' ? 1.04 : this.kind === 'drowned' ? .92 : this.kind === 'wraith' ? 1.15 : this.kind === 'bomber' ? 1 : .96); }
  /** state: idle|walk|wind|atk|rec|hurt|air|down; k = progress within the state. */
  update(st: string, k: number, dt: number, vx: number) {
    this.t += dt;
    if (this.kind === 'wraith') { this.tail.step(0, -22, -vx * 4 + Math.sin(this.t * 3) * 300, dt); return; }
    if (this.kind === 'bomber') { this.st = st; return; }
    const L = this.kind === 'dokkaebi' || this.kind === 'jailer' ? DOK : this.kind === 'archer' ? ARCHER : this.kind === 'shield' ? SHIELD : this.kind === 'guard' ? GUARD : this.kind === 'drowned' ? DROWN : GRUNT;
    let tg: Pose, rate = 14;
    if (st === 'walk') { tg = L.walk(this.t * (this.kind === 'dokkaebi' || this.kind === 'jailer' ? 6 : 9)); rate = 20; }
    else if (st === 'wind') { tg = L.wind; rate = 10; }
    else if (st === 'atk') { tg = L.atk; rate = 60; }
    else if (st === 'rec') { tg = L.atk; rate = 6; }
    else if (st === 'hurt') { tg = L.hurt; rate = 40; }
    else if (st === 'air' || st === 'down') { tg = L.air; rate = 20; }
    else tg = L.idle(this.t);
    if (dt > 0) lerpPose(this.pose, tg, 1 - Math.exp(-rate * dt));
    this.sk = solve(this.pose);
    const k2 = this.sk, wF = at(k2, k2.hip, 5, -1), wB = at(k2, k2.hip, -6, -1), wind = -vx * 9;
    this.robeF.step(wF[0], wF[1], wind * .3, dt); this.robeB.step(wB[0], wB[1], wind * .4, dt);
    const hb = hd(k2, -3, -4); this.hair.step(hb[0], hb[1], wind * .5 - 60, dt);
  }
  /** Draw at the current transform origin (feet), facing right in body space. */
  st = '';
  draw(g: CanvasRenderingContext2D, C: Tone, wind: number) {
    if (this.kind === 'wraith') return this.drawWraith(g, C, wind);
    if (this.kind === 'bomber') return this.drawBomber(g, C);
    const k = this.sk;
    if (this.kind === 'archer' || this.kind === 'shield' || this.kind === 'guard') return this.drawSoldier(g, C);
    if (this.kind === 'drowned') return this.drawDrowned(g, C);
    if (this.kind === 'grunt') {
      // spear behind the body when wound back, otherwise in front
      g.fillStyle = C.far;
      fillShape(g, () => limbPath(g, [k.hip, k.legB.knee, k.legB.ank], [6.5, 6, 4.4, 4.6, 3.2])); fillShape(g, () => shoe(g, k.legB.ank, k.legB.toe, .9));
      fillShape(g, () => limbPath(g, [k.armB.sh, k.armB.el, k.armB.hand], [4.6, 4.2, 3.4, 3.3, 2.6]));
      g.fillStyle = C.ink;
      fillShape(g, () => smoothPoly(g, ragged([at(k, k.hip, -6), at(k, k.chest, -7, -2), at(k, k.chest, 6.5, -2), at(k, k.hip, 5)], this.robeF, this.robeB)));
      fillShape(g, () => smoothPoly(g, [at(k, k.hip, -5.5), at(k, k.hip, -6.5, 12), at(k, k.chest, -7.5, 1), at(k, k.neck, -2), at(k, k.neck, 2.2), at(k, k.chest, 6.5, -1), at(k, k.hip, 5.5, 9), at(k, k.hip, 5)])); folds(g, k, this.robeF, this.robeB);
      g.fillStyle = C.near;
      fillShape(g, () => limbPath(g, [k.hip, k.legF.knee, k.legF.ank], [7, 6.4, 4.6, 4.8, 3.4])); fillShape(g, () => shoe(g, k.legF.ank, k.legF.toe, .9));
      g.fillStyle = C.ink; fillShape(g, () => circle(g, k.head, 6.2));
      // stringy hair at the back of the head
      fillShape(g, () => ribbon(g, this.hair.p, 5, 1));
      // 탈: a white mask with a carved grin
      const m = (x: number, y: number) => hd(k, x, y);
      g.fillStyle = '#ece3cf'; fillShape(g, () => smoothPoly(g, [m(.5, -5.6), m(4.8, -4.6), m(6.6, -1), m(6.4, 3), m(4.4, 5.8), m(1.4, 5.6), m(.2, 1)]));
      g.strokeStyle = '#1d1a22'; g.lineWidth = .7; g.lineCap = 'round';
      const arc = (a: V, b: V, c: V) => { g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(b[0], b[1], c[0], c[1]); g.stroke(); };
      arc(m(2.4, -1.6), m(3.6, -2.8), m(5, -1.6)); arc(m(2.6, 2.6), m(4.2, 4.2), m(6, 2.4));
      g.fillStyle = 'rgba(200,60,50,.7)'; fillShape(g, () => circle(g, m(2.4, 1.2), .8));
      // spear
      const wa = k.armF.fa + this.pose.gF, d = dir(wa), n: V = [-d[1], d[0]], h = k.armF.hand, pt = (u: number, v = 0): V => [h[0] + d[0] * u + n[0] * v, h[1] + d[1] * u + n[1] * v];
      g.strokeStyle = C.near; g.lineWidth = 1.8; g.beginPath(); g.moveTo(...pt(-26)); g.lineTo(...pt(34)); g.stroke();
      g.fillStyle = C.near; fillShape(g, () => smoothPoly(g, [pt(32, 0), pt(37, 2.2), pt(46, 0), pt(37, -2.2)]));
      g.fillStyle = C.ink; fillShape(g, () => limbPath(g, [k.armF.sh, k.armF.el, k.armF.hand], [5, 4.4, 3.6, 3.5, 2.8]));
      this.tipX = pt(46);
      return;
    }
    // 도깨비
    g.fillStyle = C.far;
    fillShape(g, () => limbPath(g, [k.hip, k.legB.knee, k.legB.ank], [12, 11, 8, 8.5, 6])); fillShape(g, () => circle(g, k.legB.ank, 4));
    fillShape(g, () => limbPath(g, [k.armB.sh, k.armB.el, k.armB.hand], [10, 9, 7, 6.8, 5.2])); fillShape(g, () => circle(g, k.armB.hand, 4.2));
    g.fillStyle = C.near;
    fillShape(g, () => limbPath(g, [k.hip, k.legF.knee, k.legF.ank], [13, 12, 8.4, 9, 6.4])); fillShape(g, () => circle(g, k.legF.ank, 4.3));
    g.fillStyle = C.ink;
    // barrel body + belly
    fillShape(g, () => smoothPoly(g, [at(k, k.hip, -9), at(k, k.hip, -11, 12), at(k, k.chest, -12, 2), at(k, k.neck, -4), at(k, k.neck, 4), at(k, k.chest, 12, -1), at(k, k.hip, 12, 10), at(k, k.hip, 9)]));
    // tiger-skin loincloth with pale stripes
    const sk1 = [at(k, k.hip, -10, 3), at(k, k.hip, 10, 3), at(k, k.hip, 11, -9), at(k, k.hip, 3, -12), at(k, k.hip, -4, -9), at(k, k.hip, -11, -10)];
    fillShape(g, () => smoothPoly(g, sk1));
    g.strokeStyle = 'rgba(214,190,140,.55)'; g.lineWidth = 1.2;
    for (const u of [-6, 0, 6]) { const a = at(k, k.hip, u, 1), b = at(k, k.hip, u + 1.5, -6); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
    if (this.kind === 'jailer') return this.drawOx(g, C);
    // head: mane, horns, fangs
    fillShape(g, () => smoothPoly(g, [[-9, 2], [-11, -4], [-8, -9], [-3, -11], [2, -10], [6.5, -6], [7.8, 0], [6.6, 5], [2, 7.5], [-4, 7]].map(([x, y]) => hd(k, x, y))));
    g.strokeStyle = 'rgba(160,150,170,.35)'; g.lineWidth = .7; g.lineCap = 'round';
    for (let i = 0; i < 9; i++) { const a = hd(k, -9 + i * 1.6, -9 + Math.abs(i - 4) * .6), b = hd(k, -11 + i * 1.4, -4 + Math.abs(i - 4) * .8); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
    for (let i = 0; i < 4; i++) { const p0 = at(k, k.chest, -6 + i * 3.5, -6), p1 = at(k, k.chest, -7 + i * 3.5, -14); g.beginPath(); g.moveTo(p0[0], p0[1]); g.quadraticCurveTo((p0[0] + p1[0]) / 2 + 2, (p0[1] + p1[1]) / 2, p1[0], p1[1]); g.stroke(); }
    const spikes: V[] = [[-11, -3], [-10, -8], [-6, -11]];
    for (const [x, y] of spikes) fillShape(g, () => { const a = hd(k, x, y), b = hd(k, x - 5, y - 2), c = hd(k, x + 2, y + 2); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.closePath(); });
    g.fillStyle = '#d8cdb8';
    for (const [bx, s] of [[-2, -1], [3, 1]] as [number, number][]) fillShape(g, () => { const a = hd(k, bx - 1.4, -9), b = hd(k, bx + 1.4, -9.4), c = hd(k, bx + s * 4, -17), m = hd(k, bx + s * 3.6, -12.4); g.moveTo(a[0], a[1]); g.quadraticCurveTo(m[0], m[1], c[0], c[1]); g.lineTo(b[0], b[1]); g.closePath(); });
    fillShape(g, () => { const a = hd(k, 5.6, 4), b = hd(k, 6.6, 4.2), c = hd(k, 6.2, 6.6); g.moveTo(a[0], a[1]); g.lineTo(c[0], c[1]); g.lineTo(b[0], b[1]); g.closePath(); });
    // club
    const wa = k.armF.fa + this.pose.gF, d = dir(wa), n: V = [-d[1], d[0]], h = k.armF.hand, pt = (u: number, v = 0): V => [h[0] + d[0] * u + n[0] * v, h[1] + d[1] * u + n[1] * v];
    g.fillStyle = C.near; fillShape(g, () => smoothPoly(g, [pt(-6, -2.2), pt(-6, 2.2), pt(30, 3.6), pt(52, 6.8), pt(60, 5), pt(60, -5), pt(52, -6.8), pt(30, -3.6)]));
    for (let u = 34; u <= 56; u += 7) for (const v of [-1, 1]) fillShape(g, () => { const a = pt(u - 2, v * 5.6), b = pt(u + 2, v * 5.6), c = pt(u, v * 9.6); g.moveTo(a[0], a[1]); g.lineTo(c[0], c[1]); g.lineTo(b[0], b[1]); g.closePath(); });
    fillShape(g, () => limbPath(g, [k.armF.sh, k.armF.el, k.armF.hand], [11, 9.6, 7.4, 7.2, 5.4])); fillShape(g, () => circle(g, k.armF.hand, 4.6));
    this.tipX = pt(60);
  }
  tipX: V = [0, 0];
  /** 활귀 and 방패귀 share the ghoul body; the archer wears a 삿갓 and draws a bow, the shield-bearer hides behind planks. */
  private drawSoldier(g: CanvasRenderingContext2D, C: Tone) {
    const k = this.sk, arch = this.kind === 'archer', guard = this.kind === 'guard';
    g.fillStyle = C.far;
    fillShape(g, () => limbPath(g, [k.hip, k.legB.knee, k.legB.ank], [6.5, 6, 4.4, 4.6, 3.2])); fillShape(g, () => shoe(g, k.legB.ank, k.legB.toe, .9));
    if (!arch && !guard) {
      // club in the back hand
      const d = dir(k.armB.fa + .3), n: V = [-d[1], d[0]], h = k.armB.hand, pt = (u: number, v = 0): V => [h[0] + d[0] * u + n[0] * v, h[1] + d[1] * u + n[1] * v];
      fillShape(g, () => smoothPoly(g, [pt(-3, -1.5), pt(-3, 1.5), pt(18, 3.2), pt(24, 2.6), pt(24, -2.6), pt(18, -3.2)]));
    }
    fillShape(g, () => limbPath(g, [k.armB.sh, k.armB.el, k.armB.hand], [4.6, 4.2, 3.4, 3.3, 2.6]));
    g.fillStyle = C.ink;
    fillShape(g, () => smoothPoly(g, ragged([at(k, k.hip, -6), at(k, k.chest, -7, -2), at(k, k.chest, 6.5, -2), at(k, k.hip, 5)], this.robeF, this.robeB)));
    fillShape(g, () => smoothPoly(g, [at(k, k.hip, -5.5), at(k, k.hip, -6.5, 12), at(k, k.chest, -7.5, 1), at(k, k.neck, -2), at(k, k.neck, 2.2), at(k, k.chest, 6.5, -1), at(k, k.hip, 5.5, 9), at(k, k.hip, 5)])); folds(g, k, this.robeF, this.robeB);
    g.fillStyle = C.near;
    fillShape(g, () => limbPath(g, [k.hip, k.legF.knee, k.legF.ank], [7, 6.4, 4.6, 4.8, 3.4])); fillShape(g, () => shoe(g, k.legF.ank, k.legF.toe, .9));
    g.fillStyle = C.ink; fillShape(g, () => circle(g, k.head, 6.2));
    const m = (x: number, y: number) => hd(k, x, y);
    g.fillStyle = '#ece3cf'; fillShape(g, () => smoothPoly(g, [m(.5, -5.6), m(4.8, -4.6), m(6.6, -1), m(6.4, 3), m(4.4, 5.8), m(1.4, 5.6), m(.2, 1)]));
    g.strokeStyle = '#1d1a22'; g.lineWidth = .7; g.lineCap = 'round';
    g.beginPath(); const a1 = m(2.4, -1.4), b1 = m(5, -1.4); g.moveTo(a1[0], a1[1]); g.lineTo(b1[0], b1[1]); g.stroke();
    if (arch) {
      // 삿갓
      g.fillStyle = C.near; fillShape(g, () => { const a = m(-13, -3.5), b = m(14, -3.5), t = m(.5, -12); g.moveTo(a[0], a[1]); g.quadraticCurveTo(t[0], t[1] - 2, b[0], b[1]); g.closePath(); });
      // bow: an arc through the front fist, string to the drawing hand
      const d = dir(k.armF.fa), n: V = [-d[1], d[0]], h = k.armF.hand;
      const top: V = [h[0] - n[0] * 22, h[1] - n[1] * 22], bot: V = [h[0] + n[0] * 22, h[1] + n[1] * 22], bend: V = [h[0] + d[0] * 9, h[1] + d[1] * 9];
      g.strokeStyle = C.near; g.lineWidth = 2; g.beginPath(); g.moveTo(top[0], top[1]); g.quadraticCurveTo(bend[0] * 2 - (top[0] + bot[0]) / 2, bend[1] * 2 - (top[1] + bot[1]) / 2, bot[0], bot[1]); g.stroke();
      const pull = this.pose.eB > 2.5 ? k.armB.hand : h;
      g.strokeStyle = 'rgba(236,227,207,.8)'; g.lineWidth = .5; g.beginPath(); g.moveTo(top[0], top[1]); g.lineTo(pull[0], pull[1]); g.lineTo(bot[0], bot[1]); g.stroke();
      if (this.pose.eB > 2.5) { g.strokeStyle = C.near; g.lineWidth = 1; g.beginPath(); g.moveTo(pull[0], pull[1]); g.lineTo(h[0] + d[0] * 10, h[1] + d[1] * 10); g.stroke(); }
      this.tipX = [h[0] + d[0] * 10, h[1] + d[1] * 10];
      g.fillStyle = C.ink; fillShape(g, () => limbPath(g, [k.armF.sh, k.armF.el, k.armF.hand], [5, 4.4, 3.6, 3.5, 2.8]));
    } else if (guard) {
      // 두정갑: a studded armour coat, a 투구 with a red plume, and a 월도 glaive held in both hands
      g.fillStyle = '#4a2a2a'; fillShape(g, () => smoothPoly(g, [at(k, k.hip, -6.5, 10), at(k, k.chest, -7.5, 0), at(k, k.neck, -1.5), at(k, k.neck, 2), at(k, k.chest, 7, -1), at(k, k.hip, 6, 10)]));
      g.fillStyle = 'rgba(214,190,120,.85)'; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const q = at(k, k.chest, -4 + j * 4, -2 + i * 4); g.beginPath(); g.arc(q[0], q[1], .7, 0, TAU); g.fill(); }
      g.fillStyle = C.near; fillShape(g, () => { const a = m(-7, -2), b = m(8, -2), t = m(.5, -10); g.moveTo(a[0], a[1]); g.quadraticCurveTo(a[0], t[1], t[0], t[1]); g.quadraticCurveTo(b[0], t[1], b[0], b[1]); g.closePath(); });
      g.strokeStyle = C.near; g.lineWidth = 1.4; g.beginPath(); const s0 = m(.5, -10), s1 = m(.5, -14); g.moveTo(s0[0], s0[1]); g.lineTo(s1[0], s1[1]); g.stroke();
      g.fillStyle = '#b3262b'; fillShape(g, () => { const a = m(.5, -14); g.moveTo(a[0], a[1]); g.quadraticCurveTo(a[0] - 8, a[1] - 2, a[0] - 12, a[1] + 6); g.quadraticCurveTo(a[0] - 5, a[1] + 2, a[0], a[1]); });
      const wa = k.armF.fa + this.pose.gF, d = dir(wa), n: V = [-d[1], d[0]], h = k.armF.hand, pt = (u: number, v = 0): V => [h[0] + d[0] * u + n[0] * v, h[1] + d[1] * u + n[1] * v];
      g.strokeStyle = C.near; g.lineWidth = 2; g.beginPath(); g.moveTo(...pt(-22)); g.lineTo(...pt(34)); g.stroke();
      g.fillStyle = '#c9c4b8'; fillShape(g, () => smoothPoly(g, [pt(32, -1.5), pt(38, -5), pt(50, -6), pt(56, -2), pt(48, 1.5), pt(34, 2)]));
      g.fillStyle = '#b3262b'; fillShape(g, () => circle(g, pt(32), 1.8));
      g.fillStyle = C.ink; fillShape(g, () => limbPath(g, [k.armF.sh, k.armF.el, k.armF.hand], [5.4, 4.8, 3.8, 3.7, 3]));
      this.tipX = pt(56);
    } else {
      g.fillStyle = C.ink; fillShape(g, () => limbPath(g, [k.armF.sh, k.armF.el, k.armF.hand], [5, 4.4, 3.6, 3.5, 2.8]));
      // plank shield held up in front
      const h = k.armF.hand, c: V = [h[0] + 4, h[1] - 6];
      g.fillStyle = '#3d3029'; fillShape(g, () => smoothPoly(g, [[c[0] - 4, c[1] - 26], [c[0] + 6, c[1] - 24], [c[0] + 7, c[1] + 22], [c[0] - 3, c[1] + 24]]));
      g.strokeStyle = 'rgba(214,196,160,.55)'; g.lineWidth = .8;
      for (const u of [-1.5, 1.8]) { g.beginPath(); g.moveTo(c[0] + u, c[1] - 24); g.lineTo(c[0] + u + .5, c[1] + 23); g.stroke(); }
      g.strokeStyle = 'rgba(179,38,43,.8)'; g.lineWidth = 1.4; g.beginPath(); g.arc(c[0] + 1.5, c[1] - 2, 4.5, 0, TAU); g.stroke();
    }
  }
  /** 우두 옥졸: the ox-headed jailer of hell, swinging an iron weight on a chain. */
  private drawOx(g: CanvasRenderingContext2D, C: Tone) {
    const k = this.sk, t = this.t;
    g.fillStyle = '#3a2226'; fillShape(g, () => smoothPoly(g, [at(k, k.hip, -10, 4), at(k, k.chest, -11, 0), at(k, k.chest, 11, 0), at(k, k.hip, 10, 4), at(k, k.hip, 0, 14)]));
    g.fillStyle = C.ink; const H = (x: number, y: number) => hd(k, x, y);
    fillShape(g, () => smoothPoly(g, [H(-8, -3), H(-6, -9), H(2, -10), H(9, -6), H(13, -1), H(13, 5), H(8, 8), H(0, 7), H(-7, 4)]));
    g.fillStyle = '#4a4552'; fillShape(g, () => smoothPoly(g, [H(9, -2), H(14, -1), H(14.5, 5), H(10, 7)]));
    g.fillStyle = '#d8cdb8';
    for (const s2 of [-1, 1]) fillShape(g, () => { const a = H(-2 + s2 * 2, -9), b = H(2 + s2 * 2, -9.5), c = H(-12 + s2 * 2, -17), m = H(-12 + s2 * 2, -10); g.moveTo(a[0], a[1]); g.quadraticCurveTo(m[0], m[1], c[0], c[1]); g.quadraticCurveTo(m[0] + 4, m[1] + 1, b[0], b[1]); g.closePath(); });
    g.strokeStyle = '#c9a04a'; g.lineWidth = 1.1; g.beginPath(); const r = H(13.5, 4); g.arc(r[0], r[1] + 1.5, 2, 0, TAU); g.stroke();
    // chain from the front fist to a spiked iron ball
    const h = k.armF.hand, d = dir(k.armF.fa + this.pose.gF), sw = Math.sin(t * 4) * .6, L = 26;
    const end: V = [h[0] + Math.cos(Math.atan2(d[1], d[0]) + sw) * L, h[1] + Math.sin(Math.atan2(d[1], d[0]) + sw) * L + 8];
    g.strokeStyle = '#4a4552'; g.lineWidth = 1.4; g.setLineDash([2, 1.5]); g.beginPath(); g.moveTo(h[0], h[1]); g.quadraticCurveTo((h[0] + end[0]) / 2, (h[1] + end[1]) / 2 + 8, end[0], end[1]); g.stroke(); g.setLineDash([]);
    g.fillStyle = C.near; fillShape(g, () => circle(g, end, 6)); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; fillShape(g, () => { g.moveTo(end[0] + Math.cos(a) * 5, end[1] + Math.sin(a) * 5); g.lineTo(end[0] + Math.cos(a + .2) * 9, end[1] + Math.sin(a + .2) * 9); g.lineTo(end[0] + Math.cos(a + .4) * 5, end[1] + Math.sin(a + .4) * 5); g.closePath(); }); }
    g.fillStyle = C.ink; fillShape(g, () => limbPath(g, [k.armF.sh, k.armF.el, k.armF.hand], [11, 9.6, 7.4, 7.2, 5.4])); fillShape(g, () => circle(g, k.armF.hand, 4.6));
    this.tipX = end;
  }
  /** 물귀신: crawls low under a mass of wet hair; the hair lashes out as a whip. */
  private drawDrowned(g: CanvasRenderingContext2D, C: Tone) {
    const k = this.sk, t = this.t, lash = this.pose.aF < 1.7 && this.pose.lean < 1.05 && this.pose.eF < .2;
    g.fillStyle = C.far; fillShape(g, () => limbPath(g, [k.hip, k.legB.knee, k.legB.ank], [6, 5.4, 4, 4, 3]));
    g.fillStyle = '#cfd0c8'; fillShape(g, () => limbPath(g, [k.armB.sh, k.armB.el, k.armB.hand], [3.6, 3.2, 2.6, 2.5, 2]));
    g.fillStyle = 'rgba(214,214,206,.92)'; fillShape(g, () => smoothPoly(g, [at(k, k.hip, -6, 6), at(k, k.chest, -7, 0), at(k, k.neck, -2), at(k, k.neck, 2), at(k, k.chest, 6.5, 0), at(k, k.hip, 5.5, 6), at(k, k.hip, 0, 9)]));
    g.strokeStyle = 'rgba(90,100,110,.5)'; g.lineWidth = .8; for (let i = 0; i < 3; i++) { const a = at(k, k.chest, -4 + i * 3.5, -2), b = at(k, k.hip, -4 + i * 3.6, 6); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
    g.fillStyle = '#cfd0c8'; fillShape(g, () => limbPath(g, [k.hip, k.legF.knee, k.legF.ank], [6.4, 5.8, 4.2, 4.2, 3.2]));
    // the hair: a heavy black curtain from the crown down past the face
    const hb = hd(k, 0, -6), hf = hd(k, 7, 4);
    g.fillStyle = C.near; fillShape(g, () => circle(g, k.head, 6));
    fillShape(g, () => smoothPoly(g, [hd(k, -6, -2), hd(k, -2, -7), hd(k, 5, -6), hd(k, 9, 2), [hf[0] + 2, hf[1] + 16 + Math.sin(t * 3) * 2], [hf[0] - 3, hf[1] + 20], hd(k, 1, 8), [hb[0] - 9, hb[1] + 20 + Math.sin(t * 2.6) * 2], hd(k, -7, 4)]));
    g.strokeStyle = 'rgba(120,140,150,.45)'; g.lineWidth = .7; for (let i = 0; i < 4; i++) { const a = hd(k, -1 + i * 2.4, -5), b = hd(k, 1 + i * 2.6, 12); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1] + 6); g.stroke(); }
    if (lash) { g.strokeStyle = C.near; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { g.lineWidth = 3 - i * .8; g.beginPath(); g.moveTo(...hd(k, 8, 0)); g.bezierCurveTo(hf[0] + 30, hf[1] - 14 + i * 4, hf[0] + 60, hf[1] + 4 - i * 6, hf[0] + 92, hf[1] + 2 + i * 5); g.stroke(); } this.tipX = [hf[0] + 92, hf[1]]; }
    g.fillStyle = '#cfd0c8'; fillShape(g, () => limbPath(g, [k.armF.sh, k.armF.el, k.armF.hand], [3.8, 3.4, 2.8, 2.6, 2.1]));
    g.fillStyle = 'rgba(150,180,196,.7)'; for (let i = 0; i < 2; i++) { const y = ((t * 30 + i * 13) % 18); g.beginPath(); g.arc(hf[0] - 2 + i * 4, hf[1] + 18 + y, 1, 0, TAU); g.fill(); }
  }
  /** 폭귀: a round little ghost with a spirit-flame fuse; it swells before it bursts. */
  private drawBomber(g: CanvasRenderingContext2D, C: Tone) {
    const t = this.t, lit = this.st === 'wind', sw = lit ? 1 + Math.sin(t * 30) * .08 + .12 : 1 + Math.sin(t * 5) * .03, hop = this.st === 'walk' ? Math.abs(Math.sin(t * 14)) * 4 : 0;
    g.save(); g.translate(0, -hop);
    g.fillStyle = C.near; fillShape(g, () => { g.ellipse(-5, -2, 3, 2.2, 0, 0, TAU); }); fillShape(g, () => { g.ellipse(5, -2, 3, 2.2, 0, 0, TAU); });
    g.fillStyle = C.ink; fillShape(g, () => { g.ellipse(0, -18, 14 * sw, 15 * sw, 0, 0, TAU); });
    if (lit) { g.strokeStyle = `rgba(255,120,60,${.5 + Math.sin(t * 30) * .4})`; g.lineWidth = 1; for (const [a, b] of [[-6, -26], [5, -12], [-2, -8]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(a + 4, b + 5); g.lineTo(a + 2, b + 9); g.stroke(); } }
    g.fillStyle = '#ece3cf'; g.beginPath(); g.moveTo(2, -13); for (let i = 0; i <= 6; i++) g.lineTo(2 + i * 1.6, -13 + (i % 2 ? 2 : 0)); g.lineTo(11, -10); g.lineTo(3, -10); g.closePath(); g.fill();
    g.save(); g.shadowColor = '#ff4a3a'; g.shadowBlur = 5; g.fillStyle = lit ? '#ffd0a0' : '#ff4a3a'; g.beginPath(); g.ellipse(5, -21, 1.4, .9, 0, 0, TAU); g.ellipse(10, -21, 1.1, .8, 0, 0, TAU); g.fill(); g.restore();
    // fuse flame
    const fl = 1 + Math.sin(t * 22) * .15 + (lit ? .5 : 0);
    const gr = g.createRadialGradient(0, -36, 0, 0, -36, 7 * fl); gr.addColorStop(0, '#fff6d0'); gr.addColorStop(.4, 'rgba(255,140,60,.9)'); gr.addColorStop(1, 'rgba(214,58,40,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, -36 - 9 * fl); g.quadraticCurveTo(5 * fl, -34, 0, -31); g.quadraticCurveTo(-5 * fl, -34, 0, -36 - 9 * fl); g.fill();
    g.restore();
  }
  /** Glowing eyes, drawn after the silhouette. */
  eyes(g: CanvasRenderingContext2D, C: Tone, ck: number, hot: number) {
    if (this.kind === 'wraith' || this.kind === 'bomber') return;
    const big = this.kind === 'dokkaebi' || this.kind === 'jailer';
    const k = this.sk; g.save(); g.shadowColor = C.eye; g.shadowBlur = (4 + hot * 6) * ck; g.fillStyle = big ? '#ffd24a' : C.eye;
    const e = this.kind === 'jailer' ? hd(k, 7, -4) : this.kind === 'drowned' ? hd(k, 6.5, 1) : big ? hd(k, 4.6, -2.4) : hd(k, 4, -2.2); g.beginPath(); g.ellipse(e[0], e[1], big ? 1.5 : 1, .6, k.ha, 0, TAU); g.fill(); g.restore();
  }
  private drawWraith(g: CanvasRenderingContext2D, C: Tone, st: number) {
    // st: 0 idle, 1 winding up, 2 swooping, 3 hurt
    const tp = this.tail.p, tail = tp[tp.length - 1], t = this.t;
    g.save(); g.rotate(st === 1 ? -.35 : st === 2 ? .45 : st === 3 ? -.4 : Math.sin(t * 1.7) * .05);
    const gr = g.createLinearGradient(0, -60, 0, 0); gr.addColorStop(0, C === TONE ? 'rgba(40,36,48,.88)' : 'rgba(122,100,96,.9)'); gr.addColorStop(1, 'rgba(40,36,48,0)');
    g.fillStyle = gr; g.beginPath();
    g.moveTo(-8, -48); g.quadraticCurveTo(-14, -26, tail[0] - 6, tail[1]); g.quadraticCurveTo(tail[0], tail[1] + 10, tail[0] + 6, tail[1] - 2); g.quadraticCurveTo(12, -24, 9, -48); g.closePath(); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.lineCap = 'round';
    const reach = st === 2 ? 10 : st === 1 ? -6 : Math.sin(t * 2.4) * 3, ry = st === 1 ? -14 : 0;
    g.beginPath(); g.moveTo(4, -46); g.quadraticCurveTo(14, -40 + ry, 22 + reach, -34 + ry * 1.4); g.stroke();
    g.beginPath(); g.moveTo(-2, -45); g.quadraticCurveTo(8, -36 + ry, 16 + reach, -30 + ry * 1.4); g.stroke();
    g.fillStyle = C.near; g.beginPath(); g.arc(2, -56, 6.5, 0, TAU); g.fill();
    // long hair streaming back
    const sw = st === 2 ? -6 : Math.sin(t * 2) * 1.5;
    g.beginPath(); g.moveTo(-5, -60); g.quadraticCurveTo(-9 + sw, -40, -6 + sw * 1.6, -22); g.lineTo(0, -30); g.quadraticCurveTo(4, -44, 8, -52); g.quadraticCurveTo(10, -38, 12 + sw * .4, -30); g.quadraticCurveTo(13, -48, 8, -61); g.closePath(); g.fill();
    g.shadowColor = '#ff2a2a'; g.shadowBlur = 5; g.fillStyle = st === 1 ? '#ffb0a0' : '#ff4a3a';
    g.beginPath(); g.ellipse(5.5, -56.5, st === 1 ? 1.5 : 1.1, .55, 0, 0, TAU); g.fill();
    g.restore();
  }
}
/** Light dry-brush folds down a ragged robe. */
function folds(g: CanvasRenderingContext2D, k: Sk, F: Chain, B: Chain) {
  g.strokeStyle = 'rgba(150,140,160,.32)'; g.lineWidth = .8; g.lineCap = 'round';
  const hf = F.p[F.n - 1], hb = B.p[B.n - 1]; if (!hf || !hb) return;
  for (let i = 1; i <= 3; i++) { const u = i / 4, top = at(k, k.chest, lerp(-6, 5, u), -2), bot: V = [lerp(hb[0], hf[0], u), lerp(hb[1], hf[1], u) - 2]; g.beginPath(); g.moveTo(top[0], top[1]); g.quadraticCurveTo((top[0] + bot[0]) / 2 + 2, (top[1] + bot[1]) / 2, bot[0], bot[1]); g.stroke(); }
}
function ragged(top: V[], F: Chain, B: Chain): V[] {
  // tattered hem: alternate long and short points
  const f = F.p.slice(1).map((q, i): V => [q[0] + (i % 2 ? -1.5 : 1.5), q[1] + (i % 2 ? -2 : 1)]);
  const b = B.p.slice(1).reverse().map((q, i): V => [q[0] + (i % 2 ? 1.5 : -1.5), q[1] + (i % 2 ? -2 : 1)]);
  return [top[0], top[1], top[2], top[3], ...f, ...b];
}
export { lerp };
