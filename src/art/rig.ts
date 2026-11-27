import { CX, GROUND } from './painter';

/** Joint angles in radians. Limb angles are measured from straight down, positive = toward the facing side. */
export type Pose = {
  hx: number; hy: number; lean: number; ht: number;
  aFu: number; aFl: number; aBu: number; aBl: number;
  lFu: number; lFl: number; lBu: number; lBl: number;
  wpn: number; wpn2: number; skirt: number; stream: number;
};
export type Rig = { thigh: number; shin: number; torso: number; neck: number; upper: number; fore: number; shB: number; ankle: number };
export type Pt2 = { x: number; y: number };
export type Frames = Record<'torso' | 'head' | 'upF' | 'foF' | 'upB' | 'foB' | 'thF' | 'snF' | 'ftF' | 'thB' | 'snB' | 'ftB' | 'wpn' | 'wpn2', DOMMatrix>;
export type Solved = { F: Frames; J: Record<string, Pt2>; A: Record<string, Pt2> };

const K = 2; // pose offsets are authored in "pose units"; 1 unit = 2 art px
const DEG = 180 / Math.PI;

export const P = (o: Partial<Pose>): Pose => Object.assign({ hx: 0, hy: 0, lean: .1, ht: 0, aFu: .5, aFl: 1.3, aBu: -.2, aBl: .4, lFu: .3, lFl: 0, lBu: -.25, lBl: -.3, wpn: -1.9, wpn2: -1.9, skirt: 0, stream: 0 }, o);
export function mix(a: Pose, b: Pose, k: number): Pose { const r: any = {}; for (const key in a) r[key] = (a as any)[key] + ((b as any)[key] - (a as any)[key]) * k; return r; }

/** Anchors for physics chains, in bone-local coordinates. */
export type AnchorDef = Record<string, [keyof Frames, number, number]>;

export function solve(R: Rig, p: Pose, anchors: AnchorDef, o: { ground?: boolean; air?: boolean } = {}): Solved {
  const up = (q: Pt2, a: number, l: number) => ({ x: q.x + Math.sin(a) * l, y: q.y - Math.cos(a) * l });
  const dn = (q: Pt2, a: number, l: number) => ({ x: q.x + Math.sin(a) * l, y: q.y + Math.cos(a) * l });
  const hipY = GROUND - R.ankle - R.thigh - R.shin;
  const hip = { x: CX + p.hx * K, y: hipY + p.hy * K };
  const neck = up(hip, p.lean, R.torso);
  const sh = { x: hip.x + (neck.x - hip.x) * .87 + 1, y: hip.y + (neck.y - hip.y) * .87 + 1.5 };
  const shB = { x: sh.x - R.shB, y: sh.y + .5 };
  const elF = dn(sh, p.aFu, R.upper), wrF = dn(elF, p.aFl, R.fore);
  const elB = dn(shB, p.aBu, R.upper), wrB = dn(elB, p.aBl, R.fore);
  const hipF = { x: hip.x + 1.5, y: hip.y }, hipB = { x: hip.x - 2, y: hip.y - .5 };
  const knF = dn(hipF, p.lFu, R.thigh), anF = dn(knF, p.lFl, R.shin);
  const knB = dn(hipB, p.lBu, R.thigh), anB = dn(knB, p.lBl, R.shin);
  const J: Record<string, Pt2> = { hip, neck, sh, shB, elF, wrF, elB, wrB, hipF, hipB, knF, anF, knB, anB };
  if (o.ground) { const dy = GROUND - R.ankle - Math.max(anF.y, anB.y); for (const k in J) J[k] = { x: J[k].x, y: J[k].y + dy }; }
  const M = (q: Pt2, rad: number) => new DOMMatrix().translate(q.x, q.y).rotate(rad * DEG);
  const fist = (w: Pt2, a: number) => ({ x: w.x + Math.sin(a) * 1.6, y: w.y + Math.cos(a) * 1.6 });
  const footA = (l: number) => (o.air ? .45 - l * .35 : 0);
  const F: Frames = {
    torso: M(J.hip, p.lean), head: M(J.neck, p.lean + p.ht),
    upF: M(J.sh, -p.aFu), foF: M(J.elF, -p.aFl), upB: M(J.shB, -p.aBu), foB: M(J.elB, -p.aBl),
    thF: M(J.hipF, -p.lFu), snF: M(J.knF, -p.lFl), ftF: M(J.anF, footA(p.lFl)),
    thB: M(J.hipB, -p.lBu), snB: M(J.knB, -p.lBl), ftB: M(J.anB, footA(p.lBl)),
    wpn: M(fist(J.wrF, p.aFl), -p.wpn), wpn2: M(fist(J.wrB, p.aBl), -p.wpn2),
  };
  const A: Record<string, Pt2> = {};
  for (const k in anchors) { const [f, x, y] = anchors[k]; const q = F[f].transformPoint(new DOMPoint(x, y)); A[k] = { x: q.x, y: q.y }; }
  return { F, J, A };
}

// ---------------------------------------------------------------- pose library
export const POSE = {
  jump: P({ lean: .2, lFu: 1.15, lFl: .1, lBu: .15, lBl: -1.3, aFu: -.5, aFl: .3, aBu: -.9, aBl: -.4, wpn: -1.8, stream: 1, skirt: 1 }),
  fall: P({ lean: .1, lFu: .5, lFl: .15, lBu: -.25, lBl: -.7, aFu: .9, aFl: 1.5, aBu: -1.4, aBl: -.9, wpn: -1.9, stream: -1, skirt: -2 }),
  blink: P({ lean: .85, hx: 2, aFu: 1.45, aFl: 1.6, wpn: -1.65, lFu: .6, lFl: -.5, lBu: -1.0, lBl: -1.6, aBu: -1.3, aBl: -1.5, wpn2: -1.7, stream: 5, skirt: 5 }),
  hurt: P({ lean: -.45, hx: -2, aFu: -.6, aFl: .4, aBu: -1.0, aBl: -.4, wpn: -1.0, lFu: .4, lBu: -.6, lBl: -.8, stream: -2, skirt: -3 }),
  charge: P({ lean: .3, hy: 3, aFu: -.2, aFl: -.9, wpn: -1.5, lFu: 1.0, lFl: .2, lBu: -1.0, lBl: -1.1, aBu: .8, aBl: 1.5, wpn2: -1.6 }),
  slam: P({ lean: .3, aFu: .3, aFl: .15, wpn: .05, lFu: 1.2, lFl: .1, lBu: .6, lBl: -.8, aBu: -1.2, aBl: -.8, wpn2: .1, stream: -3, skirt: -3 }),
};
export function runLegs(ph: number, amp: number, bend: number) {
  const s = Math.sin(ph), c = Math.cos(ph), lF = .15 + s * amp, lB = .15 - s * amp;
  return { hy: -Math.abs(s) * 1.2, lFu: lF, lFl: lF - (.25 + Math.max(0, c) * bend), lBu: lB, lBl: lB - (.25 + Math.max(0, -c) * bend) };
}
export function walkPose(ph: number, o: Partial<Pose> = {}) {
  const s = Math.sin(ph), c = Math.cos(ph), lF = .1 + s * .55, lB = .1 - s * .55;
  return P(Object.assign({ lean: .1, hy: -Math.abs(s) * .6, lFu: lF, lFl: lF - (.15 + Math.max(0, c) * .8), lBu: lB, lBl: lB - (.15 + Math.max(0, -c) * .8), aFu: .8, aFl: 1.5, aBu: .4, aBl: 1.3, wpn: 1.45 }, o));
}
const AIRLEG = { lFu: 1.0, lFl: -.3, lBu: .2, lBl: -1.2 };
type Pair = { w: Pose; s: Pose };
export const AP: Record<string, Pair> = {
  g1: { w: P({ lean: -.05, hx: -1, aFu: -1.3, aFl: -.9, wpn: -2.6, lFu: .5, lBu: -.5, lBl: -.6, wpn2: -2 }), s: P({ lean: .45, hx: 3, hy: 2, aFu: 1.6, aFl: 1.75, wpn: 1.4, lFu: .9, lFl: .2, lBu: -.8, lBl: -.9, aBu: -1, aBl: -.7, wpn2: -1.6, skirt: 3 }) },
  g2: { w: P({ lean: .5, hy: 3, aFu: .4, aFl: .2, wpn: .3, lFu: .9, lBu: -.7, aBu: -1, aBl: -.6 }), s: P({ lean: -.15, hx: 1, aFu: 2.7, aFl: 2.9, wpn: 3.0, lFu: .4, lBu: -.4, lBl: -.6, aBu: -.8, aBl: -.3, wpn2: -1.2 }) },
  g3: { w: P({ lean: .2, aFu: -.6, aFl: 1.0, wpn: 1.6, aBu: .6, aBl: 1.4, wpn2: 1.6 }), s: P({ lean: .55, hx: 3, hy: 2, aFu: 1.55, aFl: 1.6, wpn: 1.6, lFu: 1.0, lFl: .3, lBu: -.9, lBl: -1.0, aBu: 1.3, aBl: 1.5, wpn2: 1.55, skirt: 3 }) },
  g4: { w: P({ lean: -.2, hy: -1, aFu: 2.9, aFl: 3.2, wpn: -2.4, lFu: .3, lBu: -.3, aBu: 2.5, aBl: 2.8, wpn2: -2.6 }), s: P({ lean: .7, hx: 4, hy: 5, aFu: 1.1, aFl: .9, wpn: .5, lFu: 1.3, lFl: .4, lBu: -1.1, lBl: -1.3, aBu: -1, aBl: -.6, wpn2: .6, skirt: 4, stream: 3 }) },
  up: { w: P({ lean: .6, hy: 5, aFu: .2, aFl: .1, wpn: 0, lFu: 1.2, lFl: .2, lBu: -.9, lBl: -1.4 }), s: P({ lean: -.1, hy: -2, aFu: 3.0, aFl: 3.1, wpn: 3.14, lFu: .2, lFl: -.1, lBu: -.4, lBl: -.9, aBu: -.6, aBl: -.2, wpn2: 2.8 }) },
};
AP.a1 = { w: P({ ...AP.g1.w, ...AIRLEG }), s: P({ ...AP.g1.s, ...AIRLEG, hy: 0 }) };
AP.a2 = { w: P({ ...AP.g2.w, ...AIRLEG, hy: 0 }), s: P({ ...AP.g2.s, ...AIRLEG }) };
AP.a4 = { w: P({ ...AP.g4.w, ...AIRLEG }), s: P({ ...AP.g4.s, ...AIRLEG, hy: 0 }) };
AP.a3 = { w: P({ ...AP.g3.w, ...AIRLEG }), s: P({ ...POSE.blink, wpn: 1.6, aFl: 1.6, wpn2: 1.5 }) };

export const EPOSE = {
  idle: (t: number) => P({ lean: .05, hy: Math.sin(t * 2.4) * .5, aFu: .8, aFl: 1.5, aBu: .4, aBl: 1.3, wpn: 1.45, lFu: .3, lFl: 0, lBu: -.25, lBl: -.2 }),
  walk: (ph: number) => walkPose(ph),
  wind: P({ lean: -.25, hx: -2, aFu: -.2, aFl: 1.2, aBu: -.4, aBl: 1.0, wpn: 1.5, lFu: .5, lBu: -.6, lBl: -.5 }),
  thrust: P({ lean: .5, hx: 3, aFu: 1.5, aFl: 1.57, aBu: 1.2, aBl: 1.5, wpn: 1.57, lFu: 1.0, lFl: .3, lBu: -.9, lBl: -.9, skirt: 3 }),
  hurt: P({ lean: -.5, hx: -2, aFu: .2, aFl: .9, wpn: 2.2, aBu: -.8, aBl: -.2, lFu: .3, lBu: -.5, lBl: -.7, skirt: -3 }),
  air: P({ lean: -.6, aFu: -.4, aFl: .3, wpn: 2.6, aBu: -1.2, aBl: -.6, lFu: .9, lFl: .4, lBu: .4, lBl: -.4, skirt: -4 }),
};
export const BPOSE = {
  idle: (t: number) => P({ lean: .08, hy: Math.sin(t * 2) * .5, aFu: .3, aFl: 2.4, wpn: 2.8, aBu: -.1, aBl: .4, lFu: .4, lFl: 0, lBu: -.35, lBl: -.2 }),
  walk: (ph: number) => walkPose(ph, { lean: .12, aFu: .3, aFl: 2.4, wpn: 2.8, aBu: -.1 - Math.sin(ph) * .2, aBl: .4 }),
  wind: P({ lean: -.3, hx: -2, aFu: 2.8, aFl: 3.0, wpn: -2.6, aBu: 2.4, aBl: 2.8, lFu: .4, lBu: -.5 }),
  thrust: P({ lean: .6, hx: 3, hy: 3, aFu: 1.2, aFl: 1.0, wpn: .9, aBu: 1.0, aBl: .8, lFu: 1.1, lFl: .3, lBu: -.9, lBl: -1.0 }),
};
