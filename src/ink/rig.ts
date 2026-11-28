// Skeleton + pose library. A pose is a handful of joint angles; the solver turns it into points.
import { V, dir } from './draw';

export type Pose = { lean: number; neck: number; tF: number; kF: number; tB: number; kB: number; aF: number; eF: number; aB: number; eB: number; gF: number; gB: number };
export type Arm = { sh: V; el: V; hand: V; fa: number };
export type Leg = { knee: V; ank: V; toe: V };
export type Sk = { hip: V; chest: V; neck: V; head: V; ha: number; legF: Leg; legB: Leg; armF: Arm; armB: Arm; n: V; up: V };
export type Dims = { thigh: number; shin: number; spine: number; neck: number; headUp: number; up: number; fore: number };
export const DIMS: Dims = { thigh: 23, shin: 23, spine: 22, neck: 5, headUp: 6.5, up: 15, fore: 14 };

export const BASE: Pose = { lean: .18, neck: -.05, tF: .45, kF: .7, tB: -.35, kB: .35, aF: .5, eF: 1.3, aB: -.2, eB: 1.0, gF: 0, gB: 0 };
export const P = (o: Partial<Pose>): Pose => Object.assign({}, BASE, o);
export const lerpPose = (a: Pose, b: Pose, k: number) => { for (const key in b) (a as any)[key] += ((b as any)[key] - (a as any)[key]) * k; };

export function solve(p: Pose, D: Dims = DIMS): Sk {
  const hip: V = [0, 0], ls = Math.sin(p.lean), lc = Math.cos(p.lean);
  const chest: V = [ls * D.spine, -lc * D.spine];
  const ha = p.lean + p.neck;
  const neck: V = [chest[0] + Math.sin(p.lean + p.neck * .5) * D.neck, chest[1] - Math.cos(p.lean + p.neck * .5) * D.neck];
  const head: V = [neck[0] + Math.sin(ha) * D.headUp, neck[1] - Math.cos(ha) * D.headUp];
  const leg = (a: number, k: number): Leg => {
    const [x1, y1] = dir(a), [x2, y2] = dir(a - k); const knee: V = [x1 * D.thigh, y1 * D.thigh]; const ank: V = [knee[0] + x2 * D.shin, knee[1] + y2 * D.shin];
    const [fx, fy] = dir(a - k + Math.PI / 2 - .1); return { knee, ank, toe: [ank[0] + fx * 7.5, ank[1] + fy * 7.5] };
  };
  const sh: V = [chest[0] - ls * 2.5, chest[1] + lc * 2.5];
  const arm = (a: number, e: number, off: number): Arm => { const s: V = [sh[0] + off, sh[1]]; const [x1, y1] = dir(a), [x2, y2] = dir(a + e); const el: V = [s[0] + x1 * D.up, s[1] + y1 * D.up]; return { sh: s, el, hand: [el[0] + x2 * D.fore, el[1] + y2 * D.fore], fa: a + e }; };
  const k: Sk = { hip, chest, neck, head, ha, legF: leg(p.tF, p.kF), legB: leg(p.tB, p.kB), armF: arm(p.aF, p.eF, .6), armB: arm(p.aB, p.eB, -1.4), n: [lc, ls], up: [ls, -lc] };
  // stand on the lowest foot
  const low = Math.max(k.legF.ank[1], k.legB.ank[1], k.legF.toe[1], k.legB.toe[1]) + 1.6;
  const mv = (q: V) => { q[1] -= low; };
  [k.hip, k.chest, k.neck, k.head, k.legF.knee, k.legF.ank, k.legF.toe, k.legB.knee, k.legB.ank, k.legB.toe, k.armF.sh, k.armF.el, k.armF.hand, k.armB.sh, k.armB.el, k.armB.hand].forEach(mv);
  return k;
}
/** Offset from a body point: a along the forward normal, b along the spine. */
export const at = (k: Sk, p: V, a: number, b = 0): V => [p[0] + k.n[0] * a + k.up[0] * b, p[1] + k.n[1] * a + k.up[1] * b];
/** A point in head space (x forward, y down), rotated with the head. */
export const hd = (k: Sk, x: number, y: number): V => { const c = Math.cos(k.ha), s = Math.sin(k.ha); return [k.head[0] + c * x - s * y, k.head[1] + s * x + c * y]; };

// ------------------------------------------------------------ shared pose library (facing right)
const TUCK = { tF: 1.2, kF: 1.7, tB: .25, kB: 1.4 };
export type Phase = { w: Pose; s: Pose; f: Pose };
export const POSES = {
  jump: P({ lean: .25, neck: -.1, ...TUCK, aF: -.9, eF: .6, aB: -1.4, eB: .4 }),
  fall: P({ lean: .1, neck: 0, tF: .6, kF: .5, tB: -.25, kB: .3, aF: .9, eF: .8, aB: -.6, eB: .5 }),
  dash: P({ lean: .9, neck: -.5, tF: 1.0, kF: 1.4, tB: -.9, kB: .3, aF: -1.5, eF: .2, aB: -1.3, eB: .3 }),
  hurt: P({ lean: -.35, neck: .35, tF: .35, kF: .5, tB: -.25, kB: .35, aF: -.6, eF: .8, aB: -1.3, eB: .4 }),
  hurt2: P({ lean: .7, neck: .45, tF: .6, kF: 1.1, tB: -.2, kB: .7, aF: .3, eF: 1.6, aB: .5, eB: 1.5 }),
  slam: P({ lean: .7, neck: -.5, ...TUCK, aF: .7, eF: .2, aB: .5, eB: .3 }),
  charge: P({ lean: .35, neck: -.2, tF: .9, kF: 1.5, tB: -.6, kB: 1.1, aF: .9, eF: 1.7, aB: .6, eB: 1.6 }),
  down: P({ lean: -.1, neck: .2, tF: .2, kF: .2, tB: -.1, kB: .1, aF: -.4, eF: .3, aB: .3, eB: .3 }),
};
const g1: Phase = {
  w: P({ lean: -.05, neck: .05, tF: .7, kF: .9, tB: -.5, kB: .4, aF: -2.0, eF: 1.3, aB: .7, eB: .9 }),
  s: P({ lean: .6, neck: -.35, tF: 1.15, kF: 1.05, tB: -.8, kB: .15, aF: 1.7, eF: .1, aB: -1.0, eB: .4 }),
  f: P({ lean: .5, neck: -.3, tF: 1.05, kF: 1.0, tB: -.75, kB: .2, aF: 1.1, eF: .5, aB: -.9, eB: .5 }),
};
const g2: Phase = {
  w: P({ lean: .45, neck: -.2, tF: .9, kF: 1.2, tB: -.6, kB: .5, aF: .15, eF: .2, aB: -1.2, eB: .4 }),
  s: P({ lean: -.2, neck: .25, tF: .5, kF: .3, tB: -.4, kB: .6, aF: 2.75, eF: .2, aB: -1.3, eB: .5 }),
  f: P({ lean: -.1, neck: .15, tF: .55, kF: .4, tB: -.45, kB: .5, aF: 2.4, eF: .5, aB: -1.1, eB: .5 }),
};
const g3: Phase = {
  w: P({ lean: .1, neck: 0, tF: .7, kF: .9, tB: -.5, kB: .4, aF: -.5, eF: 1.9, aB: .4, eB: 1.2 }),
  s: P({ lean: .55, neck: -.35, tF: 1.15, kF: 1.05, tB: -.8, kB: .15, aF: 1.6, eF: 0, aB: -1.0, eB: .4 }),
  f: P({ lean: .5, neck: -.3, tF: 1.1, kF: 1.0, tB: -.75, kB: .2, aF: 1.45, eF: .3, aB: -.9, eB: .5 }),
};
const g4: Phase = {
  w: P({ lean: -.2, neck: .2, tF: .5, kF: .4, tB: -.4, kB: .5, aF: 2.9, eF: .3, aB: 2.6, eB: .4 }),
  s: P({ lean: .75, neck: -.5, tF: 1.25, kF: 2.0, tB: -.55, kB: 1.7, aF: .8, eF: .15, aB: .6, eB: .25 }),
  f: P({ lean: .7, neck: -.45, tF: 1.25, kF: 2.0, tB: -.55, kB: 1.7, aF: .7, eF: .2, aB: .5, eB: .3 }),
};
const up: Phase = {
  w: P({ lean: .35, neck: -.2, tF: .9, kF: 1.5, tB: -.6, kB: 1.1, aF: .1, eF: .2, aB: -.6, eB: .4 }),
  s: P({ lean: -.25, neck: .3, tF: .4, kF: .2, tB: -.5, kB: .6, aF: 2.9, eF: .1, aB: -1.2, eB: .4 }),
  f: P({ lean: -.15, neck: .2, tF: .5, kF: .4, tB: -.45, kB: .5, aF: 2.6, eF: .4, aB: -1.1, eB: .5 }),
};
const tuck = (ph: Phase): Phase => ({ w: { ...ph.w, ...TUCK }, s: { ...ph.s, ...TUCK }, f: { ...ph.f, ...TUCK } });
export const ATKP: Record<string, Phase> = {
  g1, g2, g3, g4, up,
  a1: tuck(g1), a2: tuck(g2), a4: tuck(g4),
  a3: tuck({ w: P({ lean: .2, aF: -.6, eF: .3, aB: .6, eB: .3 }), s: P({ lean: .05, aF: 1.57, eF: 0, aB: -1.57, eB: 0 }), f: P({ lean: .2, aF: 1.2, eF: .4, aB: -1.3, eB: .3 }) }),
};
/** Ninja run: lean in, arms swept back. */
export function runPose(ph: number, lean = .62): Pose {
  const lg = (ps: number) => ({ t: .25 + .95 * Math.sin(ps), k: .25 + 1.35 * Math.max(0, Math.cos(ps)) });
  const a = lg(ph), b = lg(ph + Math.PI);
  return P({ lean, neck: -lean * .68, tF: a.t, kF: a.k, tB: b.t, kB: b.k, aF: -1.45 + Math.sin(ph) * .08, eF: .25, aB: -1.25 + Math.sin(ph) * .08, eB: .35 });
}
/** Overlay weapon-angle offsets onto a copy of a phase set. */
export function withGrip(src: Record<string, Phase>, grip: Record<string, [number, number, number]>) {
  const out: Record<string, Phase> = {};
  for (const k in src) { const g = grip[k] || [0, 0, 0]; out[k] = { w: { ...src[k].w, gF: g[0] }, s: { ...src[k].s, gF: g[1] }, f: { ...src[k].f, gF: g[2] } }; }
  return out;
}
