import { P, Pose, runLegs } from './rig';

/** Per-character idle / run so each one carries its weapon its own way. */
export const CPOSE: Record<string, { idle: (t: number) => Pose; run: (ph: number) => Pose }> = {
  gangrim: {
    idle: t => P({ hy: Math.sin(t * 3.2) * .6, lean: .14, aFu: .55, aFl: 1.35, wpn: -1.95, aBu: -.45, aBl: .2, wpn2: -2.1, lFu: .4, lFl: .05, lBu: -.4, lBl: -.25 }),
    run: ph => P({ lean: .6, aFu: -1.15, aFl: -1.35, aBu: -1.2, aBl: -1.45, wpn: -1.6, wpn2: -1.6, stream: 3, skirt: 4, ...runLegs(ph, 1.05, 1.4) }),
  },
  seolhwa: {
    idle: t => P({ hy: Math.sin(t * 2.8) * .6, lean: .08, aFu: .75, aFl: 1.95, wpn: 2.25, aBu: .35, aBl: 1.7, wpn2: 0, lFu: .35, lFl: .05, lBu: -.35, lBl: -.2, skirt: Math.sin(t * 2) * .8 }),
    run: ph => P({ lean: .42, aFu: -.7, aFl: -.4, wpn: -2.1, aBu: .5 - Math.sin(ph) * .5, aBl: 1.2, stream: 2, skirt: 3, ...runLegs(ph, .95, 1.3) }),
  },
  taeho: {
    idle: t => P({ hy: Math.sin(t * 2.2) * .6, lean: .05, aFu: .35, aFl: 1.55, wpn: 2.65, aBu: .15, aBl: 1.15, lFu: .48, lFl: .05, lBu: -.48, lBl: -.2 }),
    run: ph => P({ lean: .3, aFu: .1, aFl: 2.7, wpn: -2.3, aBu: -.3 + Math.sin(ph) * .4, aBl: .2, stream: 1, skirt: 2, ...runLegs(ph, .75, 1.0), hy: -Math.abs(Math.sin(ph)) * 1.6 }),
  },
};
